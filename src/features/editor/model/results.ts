// Turns backend job results and timeline segments into download and transcription requests.
import type { SegmentZipEntry } from '../api/client';
import type { JobStatusResponse, TranscribeJobPayload, TranscriptionSegment } from '../api/types';
import { clipToTrim, type TrimRange } from './trim';
import type { TimelineSegment } from './types';

export function resultUrlsOf(job: JobStatusResponse | null): string[] {
  return job?.resultUrls ?? (job?.resultUrl ? [job.resultUrl] : []);
}

export function filenameFromUrl(url: string): string {
  return url.split('/').pop() ?? '';
}

export function keptSegmentsByStart(segments: TimelineSegment[]): TimelineSegment[] {
  return segments.filter((s) => s.disposition === 'keep').sort((a, b) => a.start - b.start);
}

/** Pairs each exported audio file with the kept part it came from, by order. */
export function buildTranscriptionRequest(
  resultUrls: string[],
  segments: TimelineSegment[],
  trim: TrimRange | null = null,
): TranscribeJobPayload {
  const exported = keptSegmentsByStart(segments).flatMap((segment) => clipToTrim(segment, trim) ?? []);
  return {
    segments: resultUrls
      .map((url, i) => ({
        filename: filenameFromUrl(url),
        start: exported[i]?.start ?? 0,
        end: exported[i]?.end ?? 0,
      }))
      .filter((s) => s.filename.length > 0),
  };
}

const twoDigits = (seconds: number): string => String(Math.floor(seconds)).padStart(2, '0');

/** One ZIP folder per kept segment, with its audio (if exported) and captures. */
export function buildSegmentZipEntries(
  resultUrls: string[],
  segments: TimelineSegment[],
  trim: TrimRange | null = null,
): SegmentZipEntry[] {
  const kept = keptSegmentsByStart(segments);

  if (kept.length === 0) {
    return resultUrls.map((url, i) => ({
      folderName: `segmento${i + 1}`,
      audioFilename: filenameFromUrl(url) || undefined,
      audioUrl: url,
      captures: [],
    }));
  }

  // A segment trimmed away has no audio, but its captures are still included.
  let audioIndex = 0;
  return kept.map((original, i) => {
    const clipped = clipToTrim(original, trim);
    const audioUrl = clipped ? resultUrls[audioIndex++] : undefined;
    const segment = clipped ?? original;
    return {
      folderName: `segmento${i + 1}`,
      audioFilename: audioUrl ? filenameFromUrl(audioUrl) : undefined,
      audioUrl,
      segmentStart: segment.start,
      segmentEnd: segment.end,
      captures: segment.captures.map((capture, index) => ({
        name: `ss_${twoDigits(segment.start)}_${twoDigits(segment.end)}_${String(index + 1).padStart(2, '0')}.png`,
        data: capture.dataUrl,
      })),
    };
  });
}

export function formatTimestamp(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
}

export function formatTranscription(segments: TranscriptionSegment[]): string | undefined {
  if (segments.length === 0) return undefined;
  return segments
    .map((s, i) => `=== Segmento ${i + 1} (${formatTimestamp(s.start)} - ${formatTimestamp(s.end)}) ===\n${s.text}`)
    .join('\n\n');
}
