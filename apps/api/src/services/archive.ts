// Builds the ZIP downloads from files in the results directory.
import { ZipArchive, type Archiver } from 'archiver';
import fs from 'fs';
import path from 'path';

import { buildCaptureFilename } from '../domain/segments';
import { isSafeFileName } from '../domain/names';
import type { ZipSegmentsInput } from '../http/validation';
import { getResultPath } from '../storage/local';

export function createSegmentsArchive({ segments, transcriptionText }: ZipSegmentsInput): Archiver {
  const archive = new ZipArchive({ zlib: { level: 6 } });

  for (const segment of segments) {
    // Sanitize folder name: keep alphanumeric, spaces, hyphens, underscores
    const folder = path.basename(segment.folderName ?? 'segmento').replace(/[^a-zA-Z0-9 \-_]/g, '');

    // Audio already stored on the server; unknown or unsafe names are skipped
    if (isSafeFileName(segment.audioFilename)) {
      const filePath = getResultPath(segment.audioFilename);
      if (fs.existsSync(filePath)) {
        archive.file(filePath, { name: `${folder}/${segment.audioFilename}` });
      }
    }

    for (const [captureIndex, capture] of (segment.captures ?? []).entries()) {
      const safeName = path.basename(capture.name).replace(/[^a-zA-Z0-9.\-_]/g, '') || 'captura.png';
      const finalName = buildCaptureFilename(segment.segmentStart, segment.segmentEnd, captureIndex, safeName);
      const base64Data = capture.data.replace(/^data:image\/[^;]+;base64,/, '');
      archive.append(Buffer.from(base64Data, 'base64'), { name: `${folder}/${finalName}` });
    }
  }

  if (transcriptionText?.trim()) {
    archive.append(Buffer.from(transcriptionText.trim(), 'utf-8'), { name: 'transcripcion.txt' });
  }

  return archive;
}

export function createFilesArchive(filenames: string[]): Archiver {
  const archive = new ZipArchive({ zlib: { level: 6 } });
  for (const name of filenames) {
    archive.file(getResultPath(name), { name });
  }
  return archive;
}
