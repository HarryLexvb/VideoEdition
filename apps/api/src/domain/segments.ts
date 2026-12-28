// Pure rules about timeline segments and output names. No I/O.
import type { TimelineSegment } from '../types';

export function keptSegments(segments: TimelineSegment[]): TimelineSegment[] {
  return segments.filter((segment) => segment.disposition === 'keep');
}

export function keptSegmentsByStart(segments: TimelineSegment[]): TimelineSegment[] {
  return keptSegments(segments).sort((a, b) => a.start - b.start);
}

/** < 60 s -> "segundo_NN"; >= 60 s -> "minuto_MM_SS". */
export function formatTimeLabel(seconds: number): string {
  const floored = Math.floor(seconds);
  if (floored < 60) {
    return `segundo_${floored.toString().padStart(2, '0')}`;
  }
  const minutes = Math.floor(floored / 60);
  const rest = floored % 60;
  return `minuto_${minutes.toString().padStart(2, '0')}_${rest.toString().padStart(2, '0')}`;
}

/** Example: audio_01_segundo_12_a_segundo_18.mp3 */
export function buildAudioSegmentFilename(index: number, start: number, end: number): string {
  const position = (index + 1).toString().padStart(2, '0');
  return `audio_${position}_${formatTimeLabel(start)}_a_${formatTimeLabel(end)}.mp3`;
}

function toSecondToken(seconds: number | undefined): string | null {
  if (!Number.isFinite(seconds)) return null;
  return String(Math.max(0, Math.floor(seconds as number))).padStart(2, '0');
}

/** Name of a capture inside a segment ZIP; keeps `fallbackName` when the range is unknown. */
export function buildCaptureFilename(
  segmentStart: number | undefined,
  segmentEnd: number | undefined,
  captureIndex: number,
  fallbackName: string,
): string {
  const startToken = toSecondToken(segmentStart);
  const endToken = toSecondToken(segmentEnd);

  if (!startToken || !endToken) {
    return fallbackName;
  }

  return `ss_${startToken}_${endToken}_${String(captureIndex + 1).padStart(2, '0')}.png`;
}
