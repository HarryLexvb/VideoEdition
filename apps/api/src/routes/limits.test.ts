// Authentication, origins, upload limits, concurrency and protection of files in use.
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { FastifyInstance } from 'fastify';

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'videoedition-guard-'));
const token = 't'.repeat(40);
let app: FastifyInstance;
let sweepStorage: (now?: number) => number;
let jobStore: typeof import('../services/jobStore').jobStore;

const call = (url: string, payload?: unknown, headers: Record<string, string> = { authorization: `Bearer ${token}` }) =>
  app.inject({
    method: payload === undefined ? 'GET' : 'POST',
    url,
    headers: { 'content-type': 'application/json', ...headers },
    payload: payload === undefined ? undefined : JSON.stringify(payload),
  });

const preCreate = (upload: object) => call('/hooks/upload', { Type: 'pre-create', Event: { Upload: upload } });

before(async () => {
  Object.assign(process.env, {
    UPLOADS_DIR: path.join(root, 'uploads'),
    RESULTS_DIR: path.join(root, 'results'),
    TEMP_DIR: path.join(root, 'temp'),
    API_AUTH_TOKEN: token,
    CORS_ORIGIN: 'https://videos.example.org',
    MAX_UPLOAD_BYTES: '1000',
    MAX_STORAGE_BYTES: '1500',
    MAX_CONCURRENT_JOBS: '1',
    MAX_QUEUED_JOBS: '1',
    // Prints a version instead of JSON: every job fails at inspection without running FFmpeg.
    FFPROBE_PATH: process.execPath,
    OPENAI_API_KEY: '',
  });
  const storage = await import('../storage/local.js');
  storage.ensureDirs();
  ({ sweepStorage } = await import('../services/retention.js'));
  ({ jobStore } = await import('../services/jobStore.js'));
  app = await (await import('../app.js')).buildApp();
});

after(async () => {
  await app.close();
  fs.rmSync(root, { recursive: true, force: true });
});

describe('access control', () => {
  it('requires the token everywhere except the health check', async () => {
    assert.equal((await call('/health', undefined, {})).statusCode, 200);
    for (const headers of [{}, { authorization: 'Bearer wrong' }, { authorization: token }]) {
      assert.equal((await call('/jobs/x', undefined, headers as Record<string, string>)).statusCode, 401);
      assert.equal((await call('/results/x.mp3', undefined, headers as Record<string, string>)).statusCode, 401);
      assert.equal((await call('/hooks/upload', {}, headers as Record<string, string>)).statusCode, 401);
    }
    assert.equal((await call('/jobs/x')).statusCode, 404);
  });

  it('refuses a new upload without the token in the form tusd passes on as 401', async () => {
    const body = { Type: 'pre-create', Event: { Upload: { Size: 10, MetaData: { filetype: 'video/mp4' } } } };
    for (const headers of [{}, { authorization: 'Bearer wrong' }]) {
      const response = await call('/hooks/upload', body, headers as Record<string, string>);
      assert.equal(response.statusCode, 200);
      assert.equal(response.json().RejectUpload, true);
      assert.equal(response.json().HTTPResponse.StatusCode, 401);
    }
    const origin = 'https://evil.example';
    assert.equal((await call('/hooks/upload', body, { origin })).statusCode, 403);
  });

  it('rejects other origins even with a valid token', async () => {
    const authorization = `Bearer ${token}`;
    assert.equal((await call('/jobs/x', undefined, { authorization, origin: 'https://evil.example' })).statusCode, 403);
    const allowed = await call('/jobs/x', undefined, { authorization, origin: 'https://videos.example.org' });
    assert.equal(allowed.statusCode, 404);
    assert.equal(allowed.headers['access-control-allow-origin'], 'https://videos.example.org');
  });
});

describe('new uploads', () => {
  const video = { filetype: 'video/mp4' };
  const status = async (upload: object) => (await preCreate(upload)).json().HTTPResponse?.StatusCode ?? 200;

  it('applies size, type and storage limits', async () => {
    assert.equal(await status({ Size: 1000, MetaData: video }), 200);
    assert.equal(await status({ Size: 1001, MetaData: video }), 413);
    assert.equal(await status({ Size: null, SizeIsDeferred: true, MetaData: video }), 400);
    assert.equal(await status({ Size: 10, MetaData: { filetype: 'text/html' } }), 415);
    fs.writeFileSync(path.join(root, 'results', 'big.mp4'), Buffer.alloc(900));
    assert.equal(await status({ Size: 700, MetaData: video }), 507);
  });
});

describe('concurrency and cleanup', () => {
  const job = (uploadId: string) => ({
    source: { uploadId },
    timeline: [{ id: 's', start: 0, end: 1, disposition: 'keep' }],
  });

  it('refuses work beyond the queue', async () => {
    for (const name of ['first', 'second', 'third']) fs.writeFileSync(path.join(root, 'uploads', name), 'x');

    // The queue starts synchronously, so these see one running, one waiting and one too many.
    const responses = await Promise.all(['first', 'second', 'third'].map((id) => call('/jobs/export', job(id))));
    assert.deepEqual(responses.map((r) => r.statusCode).sort(), [202, 202, 429]);
    while (jobStore.list().some((entry) => entry.status !== 'failed')) {
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
  });

  it('keeps the files of active jobs and removes expired ones', () => {
    const past = new Date(Date.now() - 48 * 3_600_000);
    for (const name of ['running', 'running.info', 'idle']) {
      const file = path.join(root, 'uploads', name);
      fs.writeFileSync(file, 'x');
      fs.utimesSync(file, past, past);
    }
    jobStore.set({
      id: 'active', type: 'export', status: 'processing', progress: 1, createdAt: past,
      payload: { uploadId: 'running', timeline: [], trim: null },
    });

    sweepStorage();

    assert.ok(fs.existsSync(path.join(root, 'uploads', 'running')));
    assert.ok(fs.existsSync(path.join(root, 'uploads', 'running.info')));
    assert.ok(!fs.existsSync(path.join(root, 'uploads', 'idle')));
    assert.ok(jobStore.get('active'));
  });
});
