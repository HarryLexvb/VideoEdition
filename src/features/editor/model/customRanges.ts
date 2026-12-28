// Rules for the manually defined ranges of "custom extraction". Pure functions.
import { createId } from '../../../shared/lib/id';
import { clampTime } from './segments';
import type { TimelineSegment } from './types';

/** A range as typed in the form; values stay strings until validated. */
export interface CustomRange {
  id: string;
  start: string;
  end: string;
}

export interface NumericRange {
  start: number;
  end: number;
}

const round = (value: number): number => Number(value.toFixed(3));

export function emptyRange(): CustomRange {
  return { id: createId('range'), start: '', end: '' };
}

/** Ranges that can be drawn on the timeline: complete and ordered, overlaps allowed. */
export function drawableRanges(ranges: CustomRange[]): Array<NumericRange & { id: string }> {
  return ranges
    .map((r) => ({ id: r.id, start: parseFloat(r.start), end: parseFloat(r.end) }))
    .filter((r) => !isNaN(r.start) && !isNaN(r.end) && r.end > r.start && r.start >= 0)
    .sort((a, b) => a.start - b.start);
}

/** Ranges inside the video, ordered; a range overlapping an earlier one is dropped. */
export function parseNonOverlappingRanges(ranges: CustomRange[], duration: number): NumericRange[] {
  if (duration <= 0) return [];

  const result: NumericRange[] = [];
  for (const range of drawableRanges(ranges)) {
    if (range.end > duration) continue;
    const previous = result[result.length - 1];
    if (previous && range.start < previous.end - 0.001) continue;
    result.push({ start: round(range.start), end: round(range.end) });
  }
  return result;
}

export type AddRangeResult =
  | { ok: true; ranges: CustomRange[]; added: NumericRange }
  | { ok: false; error: string };

/** Adds a range marked on the timeline, rejecting duplicates and overlaps. */
export function addRange(ranges: CustomRange[], duration: number, range: NumericRange): AddRangeResult {
  const added = { start: round(range.start), end: round(range.end) };
  const existing = parseNonOverlappingRanges(ranges, duration);

  if (existing.some((r) => Math.abs(r.start - added.start) < 0.01 && Math.abs(r.end - added.end) < 0.01)) {
    return { ok: false, error: 'Ese rango ya existe en la lista de segmentos personalizados.' };
  }
  if (existing.some((r) => added.start < r.end - 0.001 && added.end > r.start + 0.001)) {
    return { ok: false, error: 'El rango se superpone con otro segmento. Ajusta el corte para que no se traslapen.' };
  }

  const next = [
    ...ranges.filter((r) => r.start.trim() !== '' || r.end.trim() !== ''),
    { id: createId('range'), start: String(added.start), end: String(added.end) },
  ].sort((a, b) => {
    const aStart = parseFloat(a.start);
    const bStart = parseFloat(b.start);
    if (isNaN(aStart) && isNaN(bStart)) return 0;
    if (isNaN(aStart)) return 1;
    if (isNaN(bStart)) return -1;
    return aStart - bStart;
  });

  return { ok: true, ranges: next, added };
}

/**
 * Form rows matching the timeline, used after undo/redo. A timeline that still covers
 * the whole video means nothing was selected, so the form is empty.
 */
export function rangesFromSegments(segments: TimelineSegment[], duration: number): CustomRange[] {
  const sorted = [...segments].sort((a, b) => a.start - b.start);
  if (duration <= 0 || sorted.length === 0) return [emptyRange()];

  const EPSILON = 0.02;
  let cursor = 0;
  let coversWholeTimeline = Math.abs(sorted[0].start) <= EPSILON;
  for (const segment of sorted) {
    if (!coversWholeTimeline) break;
    if (segment.start - cursor > EPSILON) coversWholeTimeline = false;
    else cursor = Math.max(cursor, segment.end);
  }
  if (duration - cursor > EPSILON) coversWholeTimeline = false;
  if (coversWholeTimeline) return [emptyRange()];

  const rows = sorted
    .filter((segment) => segment.end - segment.start > 0.01)
    .map((segment) => ({
      id: createId('range'),
      start: round(segment.start).toString(),
      end: round(segment.end).toString(),
    }));
  return rows.length > 0 ? rows : [emptyRange()];
}

/** Clamps, orders and removes duplicate ranges before they become timeline segments. */
export function normalizeRanges(ranges: NumericRange[], duration: number): NumericRange[] {
  if (duration <= 0) return [];

  const sorted = ranges
    .map((r) => ({ start: clampTime(Number(r.start), duration), end: clampTime(Number(r.end), duration) }))
    .filter((r) => Number.isFinite(r.start) && Number.isFinite(r.end) && r.end - r.start > 0.01)
    .sort((a, b) => a.start - b.start);

  const result: NumericRange[] = [];
  for (const range of sorted) {
    const previous = result[result.length - 1];
    if (previous && Math.abs(previous.start - range.start) < 0.01 && Math.abs(previous.end - range.end) < 0.01) {
      continue;
    }
    result.push({ start: round(range.start), end: round(range.end) });
  }
  return result;
}
