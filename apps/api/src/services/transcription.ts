import OpenAI from 'openai';
import fs from 'fs';
import { config } from '../config';
import { MediaError } from '../domain/errors';
import { getResultPath } from '../storage/local';
import type { TranscriptionSegment } from '@videoedition/contracts';

export async function transcribeAudioSegments(
  segments: Array<{ filename: string; start: number; end: number }>,
  onProgress: (p: number) => void,
): Promise<TranscriptionSegment[]> {
  if (!config.openaiApiKey) {
    throw new MediaError('OPENAI_API_KEY no está configurado en el entorno del servidor.');
  }

  const openai = new OpenAI({ apiKey: config.openaiApiKey });
  const results: TranscriptionSegment[] = [];

  onProgress(5);

  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    const filePath = getResultPath(seg.filename);

    if (!fs.existsSync(filePath)) {
      throw new MediaError(`Archivo de audio no encontrado para transcribir: ${seg.filename}`);
    }

    const response = await openai.audio.transcriptions.create({
      file: fs.createReadStream(filePath),
      model: 'whisper-1',
    });

    results.push({
      filename: seg.filename,
      start: seg.start,
      end: seg.end,
      text: response.text.trim(),
    });

    onProgress(5 + Math.round(((i + 1) / segments.length) * 90));
  }

  onProgress(100);
  return results;
}
