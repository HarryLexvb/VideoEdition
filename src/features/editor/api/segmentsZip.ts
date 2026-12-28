import { buildSegmentsZipLocally, downloadSegmentsZip, downloadZipFile, type SegmentZipEntry } from './client';

/**
 * Builds the segments ZIP, preferring the server, then the browser (captures and any
 * reachable audio), then a flat server ZIP of the audio files.
 */
export async function fetchSegmentsZip(
  entries: SegmentZipEntry[],
  transcriptionText: string | undefined,
  audioFilenames: string[],
): Promise<Blob> {
  try {
    return await downloadSegmentsZip(entries, transcriptionText);
  } catch {
    try {
      return await buildSegmentsZipLocally(entries, transcriptionText);
    } catch {
      if (audioFilenames.length === 0) {
        throw new Error('No se pudo generar el ZIP local de capturas. Intenta nuevamente.');
      }
      return downloadZipFile(audioFilenames);
    }
  }
}
