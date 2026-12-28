// Real FFmpeg on synthetic video. Skipped when FFmpeg is not installed.
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { FastifyInstance } from 'fastify';

const available = spawnSync('ffmpeg', ['-version']).status === 0 && spawnSync('ffprobe', ['-version']).status === 0;
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'videoedition-media-'));
let app: FastifyInstance;

async function run(route: string, uploadId: string, trimRange: unknown, timeline = [{ id: 's', start: 0, end: 8, disposition: 'keep' }]) {
  const response = await app.inject({
    method: 'POST',
    url: route,
    headers: { 'content-type': 'application/json' },
    payload: JSON.stringify({ source: { uploadId }, timeline, trimRange }),
  });
  assert.equal(response.statusCode, 202, response.body);
  for (let attempt = 0; attempt < 600; attempt += 1) {
    const body = (await app.inject(`/jobs/${response.json().jobId}`)).json();
    if (body.status === 'completed' || body.status === 'failed') return body;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error('job did not finish');
}

const duration = (url: string): number =>
  Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0',
    path.join(root, 'results', url.split('/').pop()!)]).toString());

before(async () => {
  Object.assign(process.env, {
    UPLOADS_DIR: path.join(root, 'uploads'),
    RESULTS_DIR: path.join(root, 'results'),
    TEMP_DIR: path.join(root, 'temp'),
  });
  (await import('../storage/local.js')).ensureDirs();
  app = await (await import('../app.js')).buildApp();
  if (!available) return;
  // One keyframe per second, so stream-copy cuts land close to the requested times.
  execFileSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'testsrc=size=160x120:rate=25', '-f', 'lavfi', '-i',
    'sine=frequency=440', '-t', '8', '-c:v', 'libx264', '-g', '25', '-pix_fmt', 'yuv420p', '-c:a', 'aac',
    '-f', 'mp4', path.join(root, 'uploads', 'video1')]);
  fs.writeFileSync(path.join(root, 'uploads', 'playlist1'),
    `#EXTM3U\n#EXTINF:8,\n${path.join(root, 'secret.mp4')}\n#EXT-X-ENDLIST\n`);
});

after(async () => {
  await app.close();
  fs.rmSync(root, { recursive: true, force: true });
});

describe('processing uploaded media', { skip: !available }, () => {
  it('applies the trim range to the exported video', async () => {
    const whole = await run('/jobs/export', 'video1', null);
    const trimmed = await run('/jobs/export', 'video1', { start: 2, end: 5 });
    assert.ok(Math.abs(duration(whole.resultUrl) - 8) < 0.5);
    assert.ok(Math.abs(duration(trimmed.resultUrl) - 3) < 0.5, String(duration(trimmed.resultUrl)));
  });

  it('applies the trim range to extracted audio and drops parts outside it', async () => {
    const timeline = [
      { id: 'a', start: 0, end: 2, disposition: 'keep' },
      { id: 'b', start: 2, end: 8, disposition: 'keep' },
    ];
    const status = await run('/jobs/extract-audio', 'video1', { start: 3, end: 6 }, timeline);
    assert.equal(status.resultUrls.length, 1);
    assert.ok(Math.abs(duration(status.resultUrls[0]) - 3) < 0.5);
  });

  it('fails a range that starts after the real end of the video', async () => {
    const status = await run('/jobs/export', 'video1', { start: 20, end: 25 }, [
      { id: 's', start: 0, end: 30, disposition: 'keep' },
    ]);
    assert.equal(status.status, 'failed');
    assert.match(status.error, /fuera de la duracion/);
  });

  it('refuses a playlist disguised as a video, without naming server paths', async () => {
    const status = await run('/jobs/export', 'playlist1', null);
    assert.equal(status.status, 'failed');
    assert.ok(!status.error.includes(root), status.error);
  });
});
