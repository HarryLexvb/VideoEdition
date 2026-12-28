// Turns untrusted request bodies into typed values.
import type { SegmentZipItem, TranscribeJobPayload } from '@videoedition/contracts';

import { isSafeFileName, isSafeUploadId } from '../domain/names';
import { applyTrim, type TrimRange } from '../domain/trim';
import type { MediaJobInput, TimelineSegment } from '../types';

export const MAX_TIMELINE_SEGMENTS = 1000;
export const MAX_BATCH_ITEMS = 500;

export type Parsed<T> = { ok: true; value: T } | { ok: false; error: string };

const fail = (error: string): { ok: false; error: string } => ({ ok: false, error });

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isTime(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

function isTimelineSegment(value: unknown): value is TimelineSegment {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    isTime(value.start) &&
    isTime(value.end) &&
    value.end > value.start &&
    (value.disposition === 'keep' || value.disposition === 'remove')
  );
}

/** Rounding slack when comparing the range with the duration reported by the browser. */
const DURATION_TOLERANCE = 0.05;

/** A range applies only when both ends are set, as in the editor. */
function parseTrimRange(body: Record<string, unknown>): Parsed<TrimRange | null> {
  const raw = body.trimRange;
  if (raw === undefined || raw === null) return { ok: true, value: null };
  const isBound = (value: unknown) => value === undefined || value === null || isTime(value);
  if (!isRecord(raw) || !isBound(raw.start) || !isBound(raw.end)) return fail('El campo trimRange no es valido');
  if (!isTime(raw.start) || !isTime(raw.end)) return { ok: true, value: null };
  if (raw.end <= raw.start) return fail('El final de trimRange debe ser mayor que el inicio');

  const duration = isRecord(body.meta) ? body.meta.duration : undefined;
  if (isTime(duration) && duration > 0 && raw.end > duration + DURATION_TOLERANCE) {
    return fail('El campo trimRange esta fuera de la duracion del video');
  }
  return { ok: true, value: { start: raw.start, end: raw.end } };
}

export function parseMediaJob(body: unknown): Parsed<MediaJobInput> {
  const source = isRecord(body) && isRecord(body.source) ? body.source : null;
  if (!source?.uploadId) return fail('El campo source.uploadId es requerido');
  if (!isSafeUploadId(source.uploadId)) return fail('El campo source.uploadId no es valido');

  const timeline = (body as Record<string, unknown>).timeline;
  if (!Array.isArray(timeline) || timeline.length === 0) {
    return fail('El campo timeline es requerido y debe contener al menos un segmento');
  }
  if (timeline.length > MAX_TIMELINE_SEGMENTS) {
    return fail(`El campo timeline admite como maximo ${MAX_TIMELINE_SEGMENTS} segmentos`);
  }
  if (!timeline.every(isTimelineSegment)) {
    return fail('El campo timeline contiene un segmento no valido');
  }

  const trim = parseTrimRange(body as Record<string, unknown>);
  if (!trim.ok) return trim;

  const clipped = applyTrim(
    timeline.map(({ id, start, end, disposition }) => ({ id, start, end, disposition })),
    trim.value,
  );
  if (trim.value && !clipped.some((segment) => segment.disposition === 'keep')) {
    return fail('El campo trimRange no contiene ningun segmento para conservar');
  }

  return { ok: true, value: { uploadId: source.uploadId, timeline: clipped, trim: trim.value } };
}

function nonEmptyList(value: unknown): unknown[] | null {
  return Array.isArray(value) && value.length > 0 && value.length <= MAX_BATCH_ITEMS ? value : null;
}

export function parseTranscribeJob(body: unknown): Parsed<TranscribeJobPayload> {
  const segments = isRecord(body) ? nonEmptyList(body.segments) : null;
  if (!segments) {
    return fail('El campo segments es requerido y debe contener al menos un elemento');
  }

  const parsed: TranscribeJobPayload['segments'] = [];
  for (const segment of segments) {
    if (!isRecord(segment) || !isSafeFileName(segment.filename) || !isTime(segment.start) || !isTime(segment.end)) {
      return fail('El campo segments contiene un elemento no valido');
    }
    parsed.push({ filename: segment.filename, start: segment.start, end: segment.end });
  }

  return { ok: true, value: { segments: parsed } };
}

export interface ZipSegmentsInput {
  segments: SegmentZipItem[];
  transcriptionText?: string;
}

function isZipItem(value: unknown): value is SegmentZipItem {
  if (!isRecord(value)) return false;
  if (value.folderName !== undefined && typeof value.folderName !== 'string') return false;
  if (value.captures === undefined) return true;
  return (
    Array.isArray(value.captures) &&
    value.captures.every((c) => isRecord(c) && typeof c.name === 'string' && typeof c.data === 'string')
  );
}

export function parseZipSegments(body: unknown): Parsed<ZipSegmentsInput> {
  const segments = isRecord(body) ? nonEmptyList(body.segments) : null;
  if (!segments) return fail('Se requiere al menos un segmento en el campo segments');
  if (!segments.every(isZipItem)) return fail('El campo segments contiene un elemento no valido');

  const text = (body as Record<string, unknown>).transcriptionText;
  return {
    ok: true,
    value: { segments, transcriptionText: typeof text === 'string' ? text : undefined },
  };
}

export function parseZipFiles(body: unknown): Parsed<string[]> {
  const filenames = isRecord(body) ? nonEmptyList(body.filenames) : null;
  if (!filenames) return fail('Se requiere al menos un archivo en el campo filenames');
  if (!filenames.every(isSafeFileName)) return fail('El campo filenames contiene un nombre no valido');
  return { ok: true, value: filenames };
}
