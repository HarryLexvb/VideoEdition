import type { Archiver } from 'archiver';
import { FastifyInstance, FastifyReply } from 'fastify';
import fs from 'fs';
import path from 'path';
import { PassThrough } from 'stream';

import { isSafeFileName } from '../domain/names';
import { parseZipFiles, parseZipSegments } from '../http/validation';
import { createFilesArchive, createSegmentsArchive } from '../services/archive';
import { getResultPath } from '../storage/local';

const MIME_TYPES: Record<string, string> = {
  '.mp4': 'video/mp4',
  '.mp3': 'audio/mpeg',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
};

function sendArchive(fastify: FastifyInstance, reply: FastifyReply, archive: Archiver, filename: string) {
  const pass = new PassThrough();

  archive.on('error', (err) => {
    fastify.log.error({ err }, 'Error al crear ZIP');
    pass.destroy(err);
  });

  archive.pipe(pass);
  void archive.finalize();

  reply.header('Content-Type', 'application/zip');
  reply.header('Content-Disposition', `attachment; filename="${filename}"`);
  return reply.send(pass);
}

export async function resultRoutes(fastify: FastifyInstance): Promise<void> {
  fastify.get<{ Params: { filename: string } }>('/results/:filename', async (request, reply) => {
    const { filename } = request.params;
    const filePath = isSafeFileName(filename) ? getResultPath(filename) : null;

    if (!filePath || !fs.existsSync(filePath)) {
      return reply.status(404).send({ error: 'Archivo no encontrado' });
    }

    reply.header('Content-Type', MIME_TYPES[path.extname(filename).toLowerCase()] ?? 'application/octet-stream');
    reply.header('Content-Disposition', `attachment; filename="${filename}"`);
    reply.header('Content-Length', fs.statSync(filePath).size);
    return reply.send(fs.createReadStream(filePath));
  });

  // ZIP organizado por carpetas (segmento -> audio + capturas)
  fastify.post('/results/zip-segments', async (request, reply) => {
    const parsed = parseZipSegments(request.body);
    if (!parsed.ok) return reply.status(400).send({ error: parsed.error });

    return sendArchive(fastify, reply, createSegmentsArchive(parsed.value), 'segmentos.zip');
  });

  // ZIP plano con los archivos indicados
  fastify.post('/results/zip', async (request, reply) => {
    const parsed = parseZipFiles(request.body);
    if (!parsed.ok) return reply.status(400).send({ error: parsed.error });

    const missing = parsed.value.find((name) => !fs.existsSync(getResultPath(name)));
    if (missing) return reply.status(404).send({ error: `Archivo no encontrado: ${missing}` });

    return sendArchive(fastify, reply, createFilesArchive(parsed.value), 'audios.zip');
  });
}
