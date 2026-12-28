// Composes the HTTP application. Listening is left to server.ts so tests can inject requests.
import cors from '@fastify/cors';
import Fastify, { FastifyInstance, FastifyServerOptions } from 'fastify';

import { config } from './config';
import { registerSecurity } from './http/security';
import { hookRoutes } from './routes/hooks';
import { jobRoutes } from './routes/jobs';
import { resultRoutes } from './routes/results';

/** Fastify's default, stated on purpose: larger segment ZIP requests are built in the browser. */
export const BODY_LIMIT_BYTES = 1024 * 1024;

export async function buildApp(logger: FastifyServerOptions['logger'] = false): Promise<FastifyInstance> {
  const app = Fastify({ logger, bodyLimit: BODY_LIMIT_BYTES });

  await app.register(cors, {
    origin: config.corsOrigins,
    methods: ['GET', 'POST', 'OPTIONS'],
  });

  registerSecurity(app, config.corsOrigins, config.authToken);

  app.get('/health', async () => ({ ok: true, timestamp: new Date().toISOString() }));

  await app.register(jobRoutes);
  await app.register(resultRoutes);
  await app.register(hookRoutes);

  return app;
}
