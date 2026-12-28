import { FastifyInstance } from 'fastify';

import { config } from '../config';
import { hasToken } from '../http/security';
import { directorySize } from '../services/retention';

interface TusdUpload {
  ID?: string;
  Size?: number | null;
  SizeIsDeferred?: boolean;
  MetaData?: Record<string, string>;
}

// tusd nests the upload differently depending on its hook protocol version.
interface TusdHookBody {
  Type?: string;
  Upload?: TusdUpload;
  Event?: { Upload?: TusdUpload };
}

const reject = (status: number, message: string) => ({
  RejectUpload: true,
  HTTPResponse: {
    StatusCode: status,
    Body: JSON.stringify({ error: message }),
    Header: { 'Content-Type': 'application/json' },
  },
});

/** Decides whether tusd may create an upload. */
function checkNewUpload(upload: TusdUpload | undefined) {
  const size = upload?.Size;
  if (upload?.SizeIsDeferred || typeof size !== 'number' || size <= 0) {
    return reject(400, 'El tamano del archivo es obligatorio');
  }
  if (size > config.maxUploadBytes) return reject(413, 'El archivo supera el tamano maximo permitido');
  // Declared by the client; the content is checked again before processing.
  if (!upload?.MetaData?.filetype?.startsWith('video/')) return reject(415, 'Solo se admiten archivos de video');
  const used = directorySize(config.uploadsDir) + directorySize(config.resultsDir);
  if (used + size > config.maxStorageBytes) return reject(507, 'El almacenamiento del servidor esta lleno');
  return {};
}

export async function hookRoutes(fastify: FastifyInstance): Promise<void> {
  fastify.post<{ Body: TusdHookBody | undefined }>('/hooks/upload', async (request, reply) => {
    const upload = request.body?.Event?.Upload ?? request.body?.Upload;
    if (!hasToken(request.headers.authorization, config.authToken)) {
      // tusd turns a failed hook into 500; rejecting the upload passes the 401 on to the client.
      if (request.body?.Type === 'pre-create') return reply.send(reject(401, 'No autorizado'));
      return reply.status(401).send({ error: 'No autorizado' });
    }
    if (request.body?.Type === 'pre-create') return reply.send(checkNewUpload(upload));

    // Only the identifier and size: the hook body also carries file names and request headers.
    if (request.body?.Type === 'post-finish' || !request.body?.Type) {
      fastify.log.info({ uploadId: upload?.ID, size: upload?.Size }, 'tusd: upload completado');
    }
    return reply.send({ ok: true });
  });
}
