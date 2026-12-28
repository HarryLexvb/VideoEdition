// The trim range limits an export to part of the video. Mirrors the API rule.
export interface TrimRange {
  start: number;
  end: number;
}

/** A range applies only when both ends are set. */
export function toTrimRange(start: number | null, end: number | null): TrimRange | null {
  if (start === null || end === null) return null;
  return { start: Number(start.toFixed(3)), end: Number(end.toFixed(3)) };
}

/** The part of a segment inside the range, or null when nothing is left. */
export function clipToTrim<T extends { start: number; end: number }>(segment: T, trim: TrimRange | null): T | null {
  if (!trim) return segment;
  const start = Math.max(segment.start, trim.start);
  const end = Math.min(segment.end, trim.end);
  return end - start > 0.001 ? { ...segment, start, end } : null;
}
