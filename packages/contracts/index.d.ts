// HTTP contract shared by the web app and the API.
// Types only: import them with `import type` so nothing is emitted at runtime.

export type ProcessingStatus = 'queued' | 'processing' | 'completed' | 'failed';

export type SegmentDisposition = 'keep' | 'remove';

export interface TimelineSegmentPayload {
  id: string;
  start: number;
  end: number;
  disposition: SegmentDisposition;
}

/** Body of POST /jobs/export and POST /jobs/extract-audio. */
export interface JobPayload {
  source: {
    fileName: string;
    mimeType: string;
    size: number;
    uploadId?: string;
  };
  timeline: TimelineSegmentPayload[];
  /** Applied by the API only when both ends are set; segments are clipped to it. */
  trimRange?: {
    start: number | null;
    end: number | null;
  };
  meta: {
    duration: number;
    keepSegmentCount: number;
    removeSegmentCount: number;
    hasTrimRange?: boolean;
    trimDuration?: number | null;
  };
}

export interface AudioSegmentRef {
  filename: string;
  start: number;
  end: number;
}

/** Body of POST /jobs/transcribe. */
export interface TranscribeJobPayload {
  segments: AudioSegmentRef[];
}

export interface TranscriptionSegment extends AudioSegmentRef {
  text: string;
}

export interface StartJobResponse {
  jobId: string;
  status: ProcessingStatus;
  message?: string;
}

export interface JobStatusResponse {
  jobId: string;
  status: ProcessingStatus;
  progress?: number;
  resultUrl?: string;
  /** One URL per exported audio segment (extract-audio). */
  resultUrls?: string[];
  /** Present on completed transcribe jobs. */
  transcriptionSegments?: TranscriptionSegment[];
  error?: string;
  message?: string;
}

export interface SegmentZipCapture {
  name: string;
  /** PNG data URL or bare base64. */
  data: string;
}

export interface SegmentZipItem {
  folderName: string;
  audioFilename?: string;
  segmentStart?: number;
  segmentEnd?: number;
  captures?: SegmentZipCapture[];
}
