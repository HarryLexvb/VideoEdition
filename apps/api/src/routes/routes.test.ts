// HTTP contract tests against temporary directories. No FFmpeg and no external services.
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { FastifyInstance } from 'fastify';

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'videoedition-api-'));
let app: FastifyInstance;

const post = (url: string, payload: unknown) =>
  app.inject({ method: 'POST', url, headers: { 'content-type': 'application/json' }, payload: JSON.stringify(payload) });

const job = (uploadId: unknown, timeline: unknown = [{ id: 's', start: 0, end: 1, disposition: 'keep' }]) => ({
  source: { fileName: 'v.mp4', mimeType: 'video/mp4', size: 1, uploadId },
  timeline,
});

async function waitForJob(jobId: string) {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const body = (await app.inject(`/jobs/${jobId}`)).json();
    if (body.status === 'completed' || body.status === 'failed') return body;
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  throw new Error('job did not finish');
}

before(async () => {
  // config.ts reads the environment on import, so it is set first.
  process.env.UPLOADS_DIR = path.join(root, 'uploads');
  process.env.RESULTS_DIR = path.join(root, 'results');
  process.env.TEMP_DIR = path.join(root, 'temp');
  process.env.OPENAI_API_KEY = '';
  const { ensureDirs } = await import('../storage/local.js');
  const { buildApp } = await import('../app.js');
  ensureDirs();
  fs.writeFileSync(path.join(root, 'results', 'clip.mp3'), 'synthetic');
  fs.writeFileSync(path.join(root, 'secret.txt'), 'outside the results directory');
  app = await buildApp();
});

after(async () => {
  await app.close();
  fs.rmSync(root, { recursive: true, force: true });
});

describe('media jobs', () => {
  for (const route of ['/jobs/export', '/jobs/extract-audio']) {
    it(`${route} rejects missing or unsafe uploadId`, async () => {
      for (const uploadId of [undefined, '..', '../secret', 'a/b', 7]) {
        assert.equal((await post(route, job(uploadId))).statusCode, 400, String(uploadId));
      }
    });

    it(`${route} rejects malformed timelines`, async () => {
      const bad = [
        undefined,
        [],
        'x',
        [null],
        [{ id: 's', start: 2, end: 1, disposition: 'keep' }],
        [{ id: 's', start: -1, end: 1, disposition: 'keep' }],
        [{ id: 's', start: '0', end: 1, disposition: 'keep' }],
        [{ id: 's', start: 0, end: 1, disposition: 'other' }],
        Array.from({ length: 1001 }, (_, i) => ({ id: String(i), start: i, end: i + 1, disposition: 'keep' })),
      ];
      for (const timeline of bad) {
        assert.equal((await post(route, { ...job('abc'), timeline })).statusCode, 400);
      }
    });
  }

  it('accepts a valid request and reports a missing upload as a failed job', async () => {
    const response = await post('/jobs/export', job('abc123'));
    assert.equal(response.statusCode, 202);
    const status = await waitForJob(response.json().jobId);
    assert.equal(status.status, 'failed');
    assert.match(status.error, /abc123/);
  });

  it('returns 404 for an unknown job', async () => {
    assert.equal((await app.inject('/jobs/unknown')).statusCode, 404);
  });

  it('rejects unsafe transcription file names', async () => {
    const response = await post('/jobs/transcribe', { segments: [{ filename: '../secret.txt', start: 0, end: 1 }] });
    assert.equal(response.statusCode, 400);
  });

  it('fails a transcription job without a server key and without calling out', async () => {
    const response = await post('/jobs/transcribe', { segments: [{ filename: 'clip.mp3', start: 0, end: 1 }] });
    assert.equal((await waitForJob(response.json().jobId)).status, 'failed');
  });
});

describe('downloads', () => {
  it('serves a result file', async () => {
    const response = await app.inject('/results/clip.mp3');
    assert.equal(response.statusCode, 200);
    assert.equal(response.headers['content-type'], 'audio/mpeg');
    assert.equal(response.body, 'synthetic');
  });

  it('does not serve anything outside the results directory', async () => {
    for (const url of ['/results/..%2Fsecret.txt', '/results/..%5Csecret.txt', '/results/%2e%2e']) {
      const response = await app.inject(url);
      assert.notEqual(response.statusCode, 200, url);
      assert.doesNotMatch(response.body, /outside/);
    }
  });

  it('zips listed files and rejects unsafe or missing names', async () => {
    const ok = await post('/results/zip', { filenames: ['clip.mp3'] });
    assert.equal(ok.statusCode, 200);
    assert.equal(ok.rawPayload.subarray(0, 2).toString(), 'PK');
    assert.equal((await post('/results/zip', { filenames: ['../secret.txt'] })).statusCode, 400);
    assert.equal((await post('/results/zip', { filenames: ['none.mp3'] })).statusCode, 404);
    assert.equal((await post('/results/zip', {})).statusCode, 400);
  });

  it('zips segments, skipping unsafe audio names', async () => {
    const response = await post('/results/zip-segments', {
      segments: [{ folderName: '../../segmento1', audioFilename: '../secret.txt', captures: [{ name: '../c.png', data: 'aGk=' }] }],
    });
    assert.equal(response.statusCode, 200);
    const names = response.rawPayload.toString('latin1');
    assert.match(names, /segmento1\/c\.png/);
    assert.doesNotMatch(names, /secret|\.\./);
  });

  it('rejects malformed segment lists', async () => {
    for (const segments of [undefined, [], [null], [{ captures: [{ name: 1 }] }]]) {
      assert.equal((await post('/results/zip-segments', { segments })).statusCode, 400);
    }
  });

  it('applies the request body limit', async () => {
    const response = await post('/results/zip-segments', { segments: [], filler: 'x'.repeat(1024 * 1024) });
    assert.equal(response.statusCode, 413);
  });
});
