import type { JobPayload } from '@videoedition/contracts';

import type { TimelineSegment, VideoAsset } from './types';

/** The contract payload, with the fields the web app always sends. */
export type EditorJobPayload = JobPayload & {
  trimRange: NonNullable<JobPayload['trimRange']>;
  meta: Required<JobPayload['meta']>;
};

export function buildEditorJobPayload(
  video: VideoAsset,
  segments: TimelineSegment[],
  trimStart: number | null,
  trimEnd: number | null
): EditorJobPayload {
  const roundedTimeline = segments.map((segment) => ({
    id: segment.id,
    start: Number(segment.start.toFixed(3)),
    end: Number(segment.end.toFixed(3)),
    disposition: segment.disposition,
  }));

  const hasTrimRange = trimStart !== null && trimEnd !== null;
  const trimDuration = hasTrimRange ? trimEnd - trimStart : null;

  return {
    source: {
      fileName: video.fileName,
      mimeType: video.mimeType,
      size: video.size,
      uploadId: video.uploadId,
    },
    timeline: roundedTimeline,
    trimRange: {
      start: trimStart !== null ? Number(trimStart.toFixed(3)) : null,
      end: trimEnd !== null ? Number(trimEnd.toFixed(3)) : null,
    },
    meta: {
      duration: Number(video.duration.toFixed(3)),
      keepSegmentCount: roundedTimeline.filter((segment) => segment.disposition === 'keep').length,
      removeSegmentCount: roundedTimeline.filter((segment) => segment.disposition === 'remove').length,
      hasTrimRange,
      trimDuration: trimDuration !== null ? Number(trimDuration.toFixed(3)) : null,
    },
  };
}

/** Payload for ranges picked by hand: only those ranges, no trim. */
export function buildCustomExtractionPayload(
  video: VideoAsset,
  ranges: Array<{ start: number; end: number }>,
): EditorJobPayload {
  const timeline = ranges.map((range, i) => ({
    id: `custom-${i}`,
    start: Number(range.start.toFixed(3)),
    end: Number(range.end.toFixed(3)),
    disposition: 'keep' as const,
  }));

  return {
    source: {
      fileName: video.fileName,
      mimeType: video.mimeType,
      size: video.size,
      uploadId: video.uploadId,
    },
    timeline,
    trimRange: { start: null, end: null },
    meta: {
      duration: Number(video.duration.toFixed(3)),
      keepSegmentCount: timeline.length,
      removeSegmentCount: 0,
      hasTrimRange: false,
      trimDuration: null,
    },
  };
}
