import { useState } from 'react';

import { downloadBlob } from '../../../shared/lib/downloadBlob';
import { useProcessingJob, useStartExportJob, useStartExtractAudioJob, useStartTranscribeJob } from '../api/hooks';
import { fetchSegmentsZip } from '../api/segmentsZip';
import type { TranscriptionSegment } from '../api/types';
import { buildCustomExtractionPayload, buildEditorJobPayload, type EditorJobPayload } from '../model/projectPayload';
import {
  buildSegmentZipEntries,
  buildTranscriptionRequest,
  filenameFromUrl,
  formatTranscription,
  resultUrlsOf,
} from '../model/results';
import { toTrimRange, type TrimRange } from '../model/trim';
import { exportBlocker } from '../model/videoReadiness';
import { useEditorStore } from '../store/useEditorStore';

export interface ActiveJob {
  action: 'export' | 'extract-audio';
  jobId: string;
  /** Range sent with the job; results are matched against it even if the editor changes. */
  trim: TrimRange | null;
}

/** Backend operations of the editor: export, audio extraction, transcription and downloads. */
export function useEditorJobs(isTusEnabled: boolean) {
  const video = useEditorStore((state) => state.video);
  const segments = useEditorStore((state) => state.segments);
  const trimStart = useEditorStore((state) => state.trimStart);
  const trimEnd = useEditorStore((state) => state.trimEnd);
  const uploadState = useEditorStore((state) => state.uploadState);
  const audioExtracted = useEditorStore((state) => state.audioExtracted);
  const extractAudioLocally = useEditorStore((state) => state.extractAudioLocally);

  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [activeJob, setActiveJob] = useState<ActiveJob | null>(null);
  const [transcriptionJobId, setTranscriptionJobId] = useState<string | null>(null);
  const [transcription, setTranscription] = useState<TranscriptionSegment[] | null>(null);
  const [isDownloadingZip, setDownloadingZip] = useState(false);
  const [handledJob, setHandledJob] = useState<string | null>(null);
  const [handledTranscription, setHandledTranscription] = useState<string | null>(null);

  const exportMutation = useStartExportJob();
  const extractMutation = useStartExtractAudioJob();
  const transcribeMutation = useStartTranscribeJob();
  const jobQuery = useProcessingJob(activeJob?.jobId ?? null);
  const transcriptionQuery = useProcessingJob(transcriptionJobId);

  const job = jobQuery.data ?? null;
  const resultUrls = resultUrlsOf(job);

  // React to each job status once, during render (no extra effect pass).
  const jobKey = job ? `${job.jobId}:${job.status}` : null;
  if (job && jobKey !== handledJob) {
    const status = job;
    setHandledJob(jobKey);
    if (status.status === 'completed') {
      setMessage('Proceso completado en backend. Puedes abrir el resultado cuando este disponible.');
      setError(null);
    }
    if (status.status === 'failed') {
      setError(status.error ?? 'El backend reporto un fallo durante el procesamiento.');
    }
  }

  const transcriptionStatus = transcriptionQuery.data;
  const transcriptionKey = transcriptionStatus ? `${transcriptionStatus.jobId}:${transcriptionStatus.status}` : null;
  if (transcriptionStatus && transcriptionKey !== handledTranscription) {
    const status = transcriptionStatus;
    setHandledTranscription(transcriptionKey);
    if (status.status === 'completed') {
      setTranscription(status.transcriptionSegments ?? null);
      setMessage('Transcripción completada. Se incluirá automáticamente en el próximo ZIP que descargues.');
      setError(null);
    }
    if (status.status === 'failed') {
      setError(status.error ?? 'Error en la transcripción con Whisper.');
    }
  }

  /** A new audio extraction invalidates the previous transcription. */
  function trackExtraction(jobId: string, notice: string, trim: TrimRange | null): void {
    setActiveJob({ action: 'extract-audio', jobId, trim });
    setTranscriptionJobId(null);
    setTranscription(null);
    setMessage(notice);
  }

  function runExport(): void {
    const blocker = exportBlocker(video, isTusEnabled, uploadState);
    if (blocker || !video) {
      setError(blocker);
      return;
    }

    setError(null);
    setMessage('Enviando exportacion al backend...');
    const trim = toTrimRange(trimStart, trimEnd);
    exportMutation.mutate(buildEditorJobPayload(video, segments, trimStart, trimEnd), {
      onSuccess: (response) => {
        setActiveJob({ action: 'export', jobId: response.jobId, trim });
        setMessage('Exportacion enviada. Seguimiento activo por polling.');
      },
      onError: (failure) => setError(failure.message),
    });
  }

  /** Always extracts locally; also asks the backend when it has the uploaded file. */
  function runExtractAudio(): void {
    if (!video) return setError('Carga un video primero para extraer su audio.');
    if (video.duration <= 0) return setError('Esperando metadata del video. Intenta nuevamente en unos segundos.');
    if (audioExtracted) return setError('El audio ya fue extraido. Resetea el proyecto para volver al estado original.');
    if (!extractAudioLocally()) return setError('No se pudo extraer el audio. Asegurate de tener un video cargado.');

    setError(null);
    setMessage(
      'Audio extraido localmente. El timeline ahora muestra la pista de video (miniaturas) y la pista de audio (forma de onda) por separado. El video esta silenciado y el audio suena desde la pista de audio.',
    );

    if (!import.meta.env.VITE_API_BASE_URL || !video.uploadId) return;

    const trim = toTrimRange(trimStart, trimEnd);
    extractMutation.mutate(buildEditorJobPayload(video, segments, trimStart, trimEnd), {
      onSuccess: (response) =>
        trackExtraction(
          response.jobId,
          'Audio extraido localmente + tarea backend iniciada. Seguimiento activo por polling.',
          trim,
        ),
      // Local extraction already succeeded, so a backend failure is only a notice.
      onError: () => setMessage('Audio extraido localmente. Backend no disponible para procesamiento servidor.'),
    });
  }

  /** `ranges` arrive already validated by the custom extraction panel. */
  function runCustomExtraction(ranges: Array<{ start: number; end: number }>): void {
    if (!video) return setError('Carga un video primero.');
    if (video.duration <= 0) return setError('Esperando metadata del video. Intenta nuevamente en unos segundos.');
    if (!import.meta.env.VITE_API_BASE_URL) {
      return setError('La extraccion personalizada requiere que VITE_API_BASE_URL este configurado en el entorno.');
    }
    if (!video.uploadId) {
      return setError(
        'La extraccion personalizada requiere que el video este subido al servidor (Tus). Configura VITE_TUS_ENDPOINT y vuelve a cargar el video.',
      );
    }

    const payload: EditorJobPayload = buildCustomExtractionPayload(video, ranges);
    setError(null);
    setMessage(`Enviando extraccion personalizada: ${ranges.length} rango(s) al backend...`);
    extractMutation.mutate(payload, {
      onSuccess: (response) =>
        trackExtraction(
          response.jobId,
          `Extraccion personalizada enviada (${ranges.length} segmento(s)). Seguimiento activo por polling.`,
          null,
        ),
      onError: (failure) => setError(failure.message),
    });
  }

  function runTranscription(): void {
    if (resultUrls.length === 0) return setError('No hay segmentos de audio disponibles para transcribir.');

    const request = buildTranscriptionRequest(resultUrls, segments, activeJob?.trim ?? null);
    if (request.segments.length === 0) {
      return setError('No se pudieron identificar los archivos de audio para transcribir.');
    }

    setError(null);
    setTranscription(null);
    transcribeMutation.mutate(request, {
      onSuccess: (response) => {
        setTranscriptionJobId(response.jobId);
        setMessage(`Transcripción iniciada (${request.segments.length} segmento(s)). Procesando con Whisper...`);
      },
      onError: (failure) => setError(failure.message),
    });
  }

  async function downloadZip(): Promise<void> {
    const hasCaptures = segments.some((s) => s.disposition === 'keep' && s.captures.length > 0);
    if (resultUrls.length === 0 && !hasCaptures) {
      return setError('No hay archivos ni capturas disponibles para descargar.');
    }

    setDownloadingZip(true);
    setError(null);
    try {
      const blob = await fetchSegmentsZip(
        buildSegmentZipEntries(resultUrls, segments, activeJob?.trim ?? null),
        formatTranscription(transcription ?? []),
        resultUrls.map(filenameFromUrl).filter(Boolean),
      );
      downloadBlob(blob, 'segmentos.zip');
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Error al descargar ZIP');
    } finally {
      setDownloadingZip(false);
    }
  }

  return {
    message,
    error,
    setMessage,
    setError,
    activeJob,
    job,
    resultUrls,
    isFetchingJob: jobQuery.isFetching,
    isExporting: exportMutation.isPending,
    isExtracting: extractMutation.isPending,
    hasTranscription: Boolean(transcription),
    isTranscribing:
      transcribeMutation.isPending ||
      transcriptionQuery.data?.status === 'queued' ||
      transcriptionQuery.data?.status === 'processing',
    isDownloadingZip,
    runExport,
    runExtractAudio,
    runCustomExtraction,
    runTranscription,
    downloadZip,
  };
}

export type EditorJobs = ReturnType<typeof useEditorJobs>;
