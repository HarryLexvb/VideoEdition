// The trim range limits an export to part of the video. Mirrored by the web model.
import type { TimelineSegment } from '../types';

export interface TrimRange {
  start: number;
  end: number;
}

/** Clips every segment to the range and drops the ones left empty. */
export function applyTrim(segments: TimelineSegment[], trim: TrimRange | null): TimelineSegment[] {
  if (!trim) return segments;
  return segments
    .map((segment) => ({
      ...segment,
      start: Math.max(segment.start, trim.start),
      end: Math.min(segment.end, trim.end),
    }))
    .filter((segment) => segment.end - segment.start > 0.001);
}
