import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { StatusBadge } from '../../../shared/components/StatusBadge';
import { createId } from '../../../shared/lib/id';
import { CustomExtractionPanel } from '../components/CustomExtractionPanel';
import { FeedbackBanners } from '../components/FeedbackBanners';
import { HeaderBar } from '../components/HeaderBar';
import { ResultBanners } from '../components/ResultBanners';
import { SidebarPanel } from '../components/SidebarPanel';
import { TimelinePanel } from '../components/TimelinePanel';
import { TrimControls } from '../components/TrimControls';
import { UploadDialog } from '../components/UploadDialog';
import { VideoPlayer } from '../components/VideoPlayer';
import { useCustomExtraction } from '../hooks/useCustomExtraction';
import { useEditorJobs } from '../hooks/useEditorJobs';
import { useExtractedAudioPlayback } from '../hooks/useExtractedAudioPlayback';
import { useHistoryShortcuts } from '../hooks/useHistoryShortcuts';
import { useVideoUpload } from '../hooks/useVideoUpload';
import { useEditorStore } from '../store/useEditorStore';

export function EditorPage() {
  const [mediaElement, setMediaElement] = useState<HTMLVideoElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);

  const video = useEditorStore((state) => state.video);
  const tracks = useEditorStore((state) => state.tracks);
  const segments = useEditorStore((state) => state.segments);
  const selectedSegmentId = useEditorStore((state) => state.selectedSegmentId);
  const selectedTrackIds = useEditorStore((state) => state.selectedTrackIds);
  const playheadTime = useEditorStore((state) => state.playheadTime);
  const trimStart = useEditorStore((state) => state.trimStart);
  const trimEnd = useEditorStore((state) => state.trimEnd);
  const past = useEditorStore((state) => state.past);
  const future = useEditorStore((state) => state.future);
  const uploadState = useEditorStore((state) => state.uploadState);
  const uploadMessage = useEditorStore((state) => state.uploadMessage);
  const audioExtracted = useEditorStore((state) => state.audioExtracted);

  const setVideo = useEditorStore((state) => state.setVideo);
  const setVideoDuration = useEditorStore((state) => state.setVideoDuration);
  const setVideoUploadId = useEditorStore((state) => state.setVideoUploadId);
  const setUploadState = useEditorStore((state) => state.setUploadState);
  const setPlayheadTime = useEditorStore((state) => state.setPlayheadTime);
  const addCutAtPlayhead = useEditorStore((state) => state.addCutAtPlayhead);
  const selectSegment = useEditorStore((state) => state.selectSegment);
  const setSelectedSegmentDisposition = useEditorStore((state) => state.setSelectedSegmentDisposition);
  const toggleSegmentDisposition = useEditorStore((state) => state.toggleSegmentDisposition);
  const setTrimStartAtPlayhead = useEditorStore((state) => state.setTrimStartAtPlayhead);
  const setTrimEndAtPlayhead = useEditorStore((state) => state.setTrimEndAtPlayhead);
  const clearTrimRange = useEditorStore((state) => state.clearTrimRange);
  const resetProject = useEditorStore((state) => state.resetProject);
  const toggleTrackMute = useEditorStore((state) => state.toggleTrackMute);
  const selectTrack = useEditorStore((state) => state.selectTrack);
  const addCaptureToSegment = useEditorStore((state) => state.addCaptureToSegment);
  const removeCaptureFromSegment = useEditorStore((state) => state.removeCaptureFromSegment);

  const duration = video?.duration ?? 0;
  const historyPast = useMemo(() => past.map((record) => record.history), [past]);
  const historyFuture = useMemo(() => future.map((record) => record.history), [future]);

  const handleTimeUpdate = useCallback((time: number) => setPlayheadTime(time), [setPlayheadTime]);
  const handleDurationChange = useCallback((value: number) => setVideoDuration(value), [setVideoDuration]);

  const { uppy, isDashboardOpen, setDashboardOpen, isTusEnabled, uploadProgress, uploadError } = useVideoUpload({
    onVideoSelected: (file: File) => {
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
      const objectUrl = URL.createObjectURL(file);
      objectUrlRef.current = objectUrl;

      setVideo({
        id: createId('video'),
        fileName: file.name,
        mimeType: file.type || 'video/mp4',
        size: file.size,
        localUrl: objectUrl,
        duration: 0,
      });

      jobs.setError(null);
      jobs.setMessage('Video cargado. El timeline se esta generando automaticamente.');

      setTimeout(() => setDashboardOpen(false), 300);
    },
    onUploadIdReceived: setVideoUploadId,
    onUploadStateChange: setUploadState,
  });

  const jobs = useEditorJobs(isTusEnabled);
  const extraction = useCustomExtraction(jobs.setError);
  useExtractedAudioPlayback(mediaElement, tracks);
  useHistoryShortcuts(extraction.undo, extraction.redo);

  useEffect(() => {
    return () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
    };
  }, []);

  function handleCapture(): void {
    if (!mediaElement || !selectedSegmentId) return;

    const canvas = document.createElement('canvas');
    canvas.width = mediaElement.videoWidth || 640;
    canvas.height = mediaElement.videoHeight || 360;
    const context = canvas.getContext('2d');
    if (!context) return;

    context.drawImage(mediaElement, 0, 0, canvas.width, canvas.height);
    addCaptureToSegment(selectedSegmentId, canvas.toDataURL('image/png'), playheadTime);
  }

  return (
    <div className="min-h-screen bg-app pb-8 pt-5 text-slate-900 dark:text-slate-100">
      <div className="mx-auto max-w-[1600px] px-4 lg:px-8">
        <HeaderBar
          video={video}
          segmentCount={segments.length}
          uploadState={uploadState}
          uploadMessage={uploadMessage}
          uploadProgress={uploadProgress}
          uploadError={uploadError}
          isTusEnabled={isTusEnabled}
          activeJob={jobs.job}
          exporting={jobs.isExporting}
          onOpenUploader={() => setDashboardOpen(true)}
          onExport={jobs.runExport}
          onResetProject={resetProject}
        />

        {isDashboardOpen ? (
          <UploadDialog uppy={uppy} isTusEnabled={isTusEnabled} onClose={() => setDashboardOpen(false)} />
        ) : null}

        <FeedbackBanners error={jobs.error} message={jobs.message} />
        <ResultBanners jobs={jobs} segments={segments} />

        <main className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
          <div className="space-y-5">
            <VideoPlayer
              video={video}
              requestedTime={playheadTime}
              onMediaReady={setMediaElement}
              onTimeUpdate={handleTimeUpdate}
              onDurationChange={handleDurationChange}
            />

            <TimelinePanel
              tracks={tracks}
              segments={segments}
              selectedSegmentId={selectedSegmentId}
              selectedTrackIds={selectedTrackIds}
              duration={duration}
              playheadTime={playheadTime}
              trimStart={trimStart}
              trimEnd={trimEnd}
              onSeek={setPlayheadTime}
              onCutAtPlayhead={addCutAtPlayhead}
              onSelectSegment={selectSegment}
              onToggleTrackMute={toggleTrackMute}
              onSelectTrack={selectTrack}
              customExtractionActive={extraction.active}
              validCustomRanges={extraction.visibleRanges}
              onCustomRangeCreate={extraction.createFromDrag}
              extractingAudio={jobs.isExtracting}
              audioExtracted={audioExtracted}
              onExtractAudio={jobs.runExtractAudio}
              onCustomExtraction={extraction.toggle}
              onCapture={handleCapture}
            />

            {/* Inline custom extraction panel — aparece debajo del timeline */}
            {extraction.active ? (
              <CustomExtractionPanel
                videoDuration={duration}
                ranges={extraction.ranges}
                disabled={jobs.isExtracting}
                onAddRange={extraction.add}
                onUpdateRange={extraction.update}
                onRemoveRange={extraction.remove}
                onExtract={jobs.runCustomExtraction}
                onClose={extraction.close}
              />
            ) : null}
          </div>

          <div className="space-y-5">
            <SidebarPanel
              segments={segments}
              selectedSegmentId={selectedSegmentId}
              onSelectSegment={selectSegment}
              onSeek={setPlayheadTime}
              onSetSelectedDisposition={setSelectedSegmentDisposition}
              onToggleSegmentDisposition={toggleSegmentDisposition}
              onRemoveCaptureFromSegment={removeCaptureFromSegment}
              onUndo={extraction.undo}
              onRedo={extraction.redo}
              canUndo={historyPast.length > 0}
              canRedo={historyFuture.length > 0}
              historyPast={historyPast}
              historyFuture={historyFuture}
            />

            <TrimControls
              trimStart={trimStart}
              trimEnd={trimEnd}
              playheadTime={playheadTime}
              duration={duration}
              onSetTrimStart={setTrimStartAtPlayhead}
              onSetTrimEnd={setTrimEndAtPlayhead}
              onClearTrimRange={clearTrimRange}
            />
          </div>
        </main>

        <footer className="mt-6 rounded-2xl border border-white/60 bg-white/70 p-4 text-xs text-slate-500 dark:border-slate-700/50 dark:bg-slate-800/70 dark:text-slate-400">
          <p>
            Editor de video no destructivo: visualiza cortes, gestiona segmentos y prepara operaciones para procesamiento.
          </p>
          <p className="mt-1">
            Job activo: {jobs.activeJob ? `${jobs.activeJob.action} (${jobs.activeJob.jobId})` : 'ninguno'}
            {' · '}
            Estado query: {jobs.isFetchingJob ? 'consultando' : 'estable'}
            {' · '}
            Media: {mediaElement ? 'conectado' : 'desconectado'}
            {' · '}
            Pistas: {tracks.length}
            {audioExtracted ? ' · Audio extraido' : ''}
          </p>
          {!isTusEnabled ? <StatusBadge className="mt-2">Tus pendiente de configurar en entorno</StatusBadge> : null}
        </footer>
      </div>
    </div>
  );
}
