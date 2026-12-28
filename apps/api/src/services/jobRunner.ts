// Creates jobs and runs them in the background, recording progress in the job store.
import type { FastifyBaseLogger } from 'fastify';
import type { TranscribeJobPayload } from '@videoedition/contracts';
import { v4 as uuidv4 } from 'uuid';

import { config } from '../config';
import { MediaError } from '../domain/errors';
import type { Job, JobType, MediaJobInput } from '../types';
import { getUploadPath } from '../storage/local';
import { exportVideo, extractAudioSegments } from './ffmpeg';
import { JobQueue } from './jobQueue';
import { jobStore } from './jobStore';
import { inspectUpload } from './media';
import { transcribeAudioSegments } from './transcription';

type Updates = Partial<Job>;
type Work = (onProgress: (progress: number) => void) => Promise<Updates>;

const resultUrl = (filename: string): string => `${config.publicUrl}/results/${filename}`;

const queue = new JobQueue(config.maxConcurrentJobs, config.maxQueuedJobs);

/** Returns null when the queue is full. */
function start(type: JobType, payload: Job['payload'], log: FastifyBaseLogger, work: Work): Job | null {
  if (queue.isFull) return null;

  const job: Job = {
    id: uuidv4(),
    type,
    status: 'queued',
    progress: 0,
    payload,
    createdAt: new Date(),
  };
  jobStore.set(job);
  queue.add(() => run(job.id, type, log, work));
  return job;
}

async function run(jobId: string, type: JobType, log: FastifyBaseLogger, work: Work): Promise<void> {
  jobStore.update(jobId, { status: 'processing', progress: 5 });
  log.info({ jobId, type }, 'Iniciando procesamiento de job');

  try {
    const updates = await work((progress) => jobStore.update(jobId, { progress }));
    jobStore.update(jobId, { ...updates, status: 'completed', progress: 100 });
    log.info({ jobId }, 'Job completado');
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    log.error({ jobId, detail }, 'Job fallido');
    // FFmpeg and system errors can name server paths; only deliberate messages reach the client.
    const message = err instanceof MediaError ? err.message : 'Error al procesar el archivo';
    jobStore.update(jobId, { status: 'failed', error: message });
  }
}

/** Validates the uploaded file and checks the trim range against its real duration. */
async function checkSource({ uploadId, trim }: MediaJobInput): Promise<void> {
  const duration = await inspectUpload(getUploadPath(uploadId), uploadId);
  if (trim && duration !== null && trim.start >= duration) {
    throw new MediaError('El campo trimRange esta fuera de la duracion del video');
  }
}

export function startExportJob(input: MediaJobInput, log: FastifyBaseLogger): Job | null {
  return start('export', input, log, async (onProgress) => {
    await checkSource(input);
    return { resultUrl: resultUrl(await exportVideo(input.uploadId, input.timeline, onProgress)) };
  });
}

export function startExtractAudioJob(input: MediaJobInput, log: FastifyBaseLogger): Job | null {
  return start('extract-audio', input, log, async (onProgress) => {
    await checkSource(input);
    const results = await extractAudioSegments(input.uploadId, input.timeline, onProgress);
    const resultUrls = results.map((result) => resultUrl(result.filename));
    // resultUrl apunta al primer segmento para clientes que no soporten resultUrls
    return { resultUrl: resultUrls[0], resultUrls };
  });
}

export function startTranscribeJob(input: TranscribeJobPayload, log: FastifyBaseLogger): Job | null {
  return start('transcribe', input, log, async (onProgress) => ({
    transcriptionSegments: await transcribeAudioSegments(input.segments, onProgress),
  }));
}
