import type {
  ProcessingStatus,
  TimelineSegmentPayload,
  TranscribeJobPayload,
  TranscriptionSegment,
} from '@videoedition/contracts';

export type TimelineSegment = TimelineSegmentPayload;

/** A validated export or extract-audio request. */
export interface MediaJobInput {
  uploadId: string;
  timeline: TimelineSegment[];
  /** Already applied to `timeline`; kept to check it against the real duration. */
  trim: { start: number; end: number } | null;
}

export type JobType = 'export' | 'extract-audio' | 'transcribe';

export interface Job {
  id: string;
  type: JobType;
  status: ProcessingStatus;
  progress: number;
  resultUrl?: string;
  /** URLs de cada segmento de audio exportado (extract-audio con múltiples segmentos) */
  resultUrls?: string[];
  /** Transcripciones por segmento (transcribe) */
  transcriptionSegments?: TranscriptionSegment[];
  error?: string;
  payload: MediaJobInput | TranscribeJobPayload;
  createdAt: Date;
}
