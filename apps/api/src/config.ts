// Server settings. Invalid or unsafe values stop the process instead of being replaced.
import path from 'path';
import dotenv from 'dotenv';

dotenv.config();

const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '::1']);
const DEFAULT_ORIGINS = [5173, 4173]
  .flatMap((port) => [`http://localhost:${port}`, `http://127.0.0.1:${port}`])
  .join(',');
export const MIN_TOKEN_LENGTH = 32;
const GIB = 1024 ** 3;

export function loadConfig(env: NodeJS.ProcessEnv) {
  const positive = (name: string, fallback: number): number => {
    const raw = env[name];
    if (raw === undefined || raw === '') return fallback;
    const value = Number(raw);
    if (!Number.isSafeInteger(value) || value <= 0) throw new Error(`${name} must be a positive integer`);
    return value;
  };

  const host = env.HOST || '127.0.0.1';
  const corsOrigins = (env.CORS_ORIGIN || DEFAULT_ORIGINS)
    .split(',')
    .map((origin) => origin.trim().replace(/\/$/, ''))
    .filter(Boolean);
  if (corsOrigins.includes('*')) throw new Error('CORS_ORIGIN must list explicit origins, not *');

  const authToken = env.API_AUTH_TOKEN || '';
  if (authToken && authToken.length < MIN_TOKEN_LENGTH) {
    throw new Error(`API_AUTH_TOKEN must have at least ${MIN_TOKEN_LENGTH} characters`);
  }
  // ALLOW_UNAUTHENTICATED is for containers whose ports are published on loopback only.
  if (!LOOPBACK_HOSTS.has(host) && !authToken && env.ALLOW_UNAUTHENTICATED !== 'true') {
    throw new Error('Listening beyond loopback requires API_AUTH_TOKEN');
  }

  return {
    port: positive('PORT', 3000),
    host,
    corsOrigins,
    authToken,
    uploadsDir: env.UPLOADS_DIR || path.resolve('./uploads'),
    resultsDir: env.RESULTS_DIR || path.resolve('./results'),
    tempDir: env.TEMP_DIR || path.resolve('./temp'),
    ffmpegPath: env.FFMPEG_PATH || 'ffmpeg',
    ffprobePath: env.FFPROBE_PATH || 'ffprobe',
    maxUploadBytes: positive('MAX_UPLOAD_BYTES', 2 * GIB),
    maxStorageBytes: positive('MAX_STORAGE_BYTES', 10 * GIB),
    maxMediaSeconds: positive('MAX_MEDIA_SECONDS', 4 * 60 * 60),
    maxConcurrentJobs: positive('MAX_CONCURRENT_JOBS', 2),
    maxQueuedJobs: positive('MAX_QUEUED_JOBS', 20),
    retentionMs: positive('RETENTION_HOURS', 24) * 60 * 60 * 1000,
    /** Public base URL used to build result links. */
    publicUrl: (env.PUBLIC_API_URL || 'http://localhost:3000').replace(/\/$/, ''),
    openaiApiKey: env.OPENAI_API_KEY || '',
  };
}

export const config = loadConfig(process.env);
