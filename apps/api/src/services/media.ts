// Checks an uploaded file before FFmpeg processes it.
import { execFile } from 'child_process';
import fs from 'fs';

import { config } from '../config';
import { MediaError } from '../domain/errors';

// Container formats only. Playlist formats are excluded: they can reference other files or URLs.
const ALLOWED_FORMATS = new Set([
  'mov,mp4,m4a,3gp,3g2,mj2',
  'matroska,webm',
  'avi',
  'mpeg',
  'mpegts',
  'ogg',
  'flv',
  'asf',
]);

export interface Probe {
  format?: { format_name?: string; duration?: string };
  streams?: Array<{ codec_type?: string }>;
}

/** Returns the duration in seconds, or null when the container does not declare one. */
export function checkProbe(probe: Probe, maxSeconds: number): number | null {
  if (!ALLOWED_FORMATS.has(probe.format?.format_name ?? '')) {
    throw new MediaError('Formato de video no admitido');
  }
  if (!probe.streams?.some((stream) => stream.codec_type === 'video')) {
    throw new MediaError('El archivo no contiene video');
  }
  const duration = Number(probe.format?.duration);
  if (!Number.isFinite(duration)) return null;
  if (duration > maxSeconds) throw new MediaError('El video supera la duracion maxima permitida');
  return duration;
}

export async function inspectUpload(filePath: string, uploadId: string): Promise<number | null> {
  if (!fs.existsSync(filePath)) throw new MediaError(`Archivo no encontrado para uploadId: ${uploadId}`);
  if (fs.statSync(filePath).size > config.maxUploadBytes) {
    throw new MediaError('El archivo supera el tamano maximo permitido');
  }

  const probe = await new Promise<Probe>((resolve, reject) => {
    execFile(
      config.ffprobePath,
      ['-v', 'error', '-protocol_whitelist', 'file', '-of', 'json',
        '-show_entries', 'format=format_name,duration:stream=codec_type', filePath],
      { timeout: 60_000, maxBuffer: 1024 * 1024 },
      (error, stdout) => {
        const invalid = () => reject(new MediaError('El archivo no es un video valido'));
        if (error) return invalid();
        try {
          resolve(JSON.parse(stdout) as Probe);
        } catch {
          invalid();
        }
      },
    );
  });
  return checkProbe(probe, config.maxMediaSeconds);
}
