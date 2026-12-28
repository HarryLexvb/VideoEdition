// Deletes expired files from the storage directories and measures their size.
import fs from 'fs';
import path from 'path';

import { config } from '../config';
import type { TranscribeJobPayload } from '@videoedition/contracts';
import type { MediaJobInput } from '../types';
import { jobStore } from './jobStore';

/**
 * Removes regular files directly inside `dir` that are older than `maxAgeMs`.
 * Directories, symbolic links, dot files and protected names are left alone.
 */
export function sweepDirectory(dir: string, maxAgeMs: number, keep: ReadonlySet<string>, now = Date.now()): string[] {
  if (!fs.existsSync(dir)) return [];
  const removed: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isFile() || entry.name.startsWith('.') || keep.has(entry.name)) continue;
    const file = path.join(dir, entry.name);
    try {
      if (now - fs.lstatSync(file).mtimeMs <= maxAgeMs) continue;
      fs.unlinkSync(file);
      removed.push(entry.name);
    } catch {
      // Removed or locked meanwhile; the next sweep retries.
    }
  }
  return removed;
}

export function directorySize(dir: string): number {
  if (!fs.existsSync(dir)) return 0;
  return fs.readdirSync(dir, { withFileTypes: true }).reduce((total, entry) => {
    if (!entry.isFile()) return total;
    try {
      return total + fs.lstatSync(path.join(dir, entry.name)).size;
    } catch {
      return total;
    }
  }, 0);
}

/** Names that queued or running jobs still need. */
function namesInUse(): { uploads: Set<string>; results: Set<string>; busy: boolean } {
  const uploads = new Set<string>();
  const results = new Set<string>();
  const active = jobStore.list().filter((job) => job.status === 'queued' || job.status === 'processing');
  for (const job of active) {
    if (job.type === 'transcribe') {
      for (const segment of (job.payload as TranscribeJobPayload).segments) results.add(segment.filename);
    } else {
      const { uploadId } = job.payload as MediaJobInput;
      uploads.add(uploadId).add(`${uploadId}.info`);
    }
  }
  return { uploads, results, busy: active.length > 0 };
}

export function sweepStorage(now = Date.now()): number {
  const { uploads, results, busy } = namesInUse();
  jobStore.prune(now - config.retentionMs);
  return (
    sweepDirectory(config.uploadsDir, config.retentionMs, uploads, now).length +
    sweepDirectory(config.resultsDir, config.retentionMs, results, now).length +
    // Temporary files have no owner recorded, so they are only swept while idle.
    (busy ? 0 : sweepDirectory(config.tempDir, config.retentionMs, new Set(), now).length)
  );
}
