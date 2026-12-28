// Origin allowlist and optional bearer token, applied to every request.
import { timingSafeEqual, createHash } from 'crypto';
import type { FastifyInstance } from 'fastify';

const digest = (value: string): Buffer => createHash('sha256').update(value).digest();

/** True when no token is configured or the header carries it. */
export function hasToken(authorization: string | undefined, token: string): boolean {
  return !token || timingSafeEqual(digest(authorization ?? ''), digest(`Bearer ${token}`));
}

export function registerSecurity(app: FastifyInstance, origins: string[], token: string): void {
  app.addHook('onRequest', async (request, reply) => {
    // Browsers send Origin on cross-origin and unsafe requests; other clients send none.
    const { origin } = request.headers;
    if (origin && !origins.includes(origin)) {
      return reply.status(403).send({ error: 'Origen no permitido' });
    }
    const route = request.routeOptions.url;
    // The upload hook checks the token itself: tusd needs the refusal inside a successful answer.
    if (request.method === 'OPTIONS' || route === '/health' || route === '/hooks/upload') return;
    if (!hasToken(request.headers.authorization, token)) {
      return reply.status(401).send({ error: 'No autorizado' });
    }
  });
}
