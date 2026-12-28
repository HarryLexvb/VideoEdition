import { FastifyInstance, FastifyReply } from 'fastify';

import { parseMediaJob, parseTranscribeJob } from '../http/validation';
import { startExportJob, startExtractAudioJob, startTranscribeJob } from '../services/jobRunner';
import { jobStore } from '../services/jobStore';
import type { Job } from '../types';

function answer(reply: FastifyReply, job: Job | null, message: string) {
  if (!job) return reply.status(429).send({ error: 'El servidor esta ocupado. Intenta de nuevo en unos minutos.' });
  return reply.status(202).send({ jobId: job.id, status: 'queued' as const, message });
}

export async function jobRoutes(fastify: FastifyInstance): Promise<void> {
  fastify.post('/jobs/export', async (request, reply) => {
    const parsed = parseMediaJob(request.body);
    if (!parsed.ok) return reply.status(400).send({ error: parsed.error });

    return answer(reply, startExportJob(parsed.value, fastify.log), 'Job de exportación encolado');
  });

  fastify.post('/jobs/extract-audio', async (request, reply) => {
    const parsed = parseMediaJob(request.body);
    if (!parsed.ok) return reply.status(400).send({ error: parsed.error });

    return answer(reply, startExtractAudioJob(parsed.value, fastify.log), 'Job de extracción de audio encolado');
  });

  fastify.post('/jobs/transcribe', async (request, reply) => {
    const parsed = parseTranscribeJob(request.body);
    if (!parsed.ok) return reply.status(400).send({ error: parsed.error });

    return answer(reply, startTranscribeJob(parsed.value, fastify.log), 'Job de transcripción encolado');
  });

  fastify.get<{ Params: { jobId: string } }>('/jobs/:jobId', async (request, reply) => {
    const job = jobStore.get(request.params.jobId);
    if (!job) return reply.status(404).send({ error: 'Job no encontrado' });

    return reply.send({
      jobId: job.id,
      status: job.status,
      progress: job.progress,
      resultUrl: job.resultUrl,
      resultUrls: job.resultUrls,
      transcriptionSegments: job.transcriptionSegments,
      error: job.error,
    });
  });
}
