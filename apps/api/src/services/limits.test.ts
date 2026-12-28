import { after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { JobQueue } from './jobQueue';
import { checkProbe } from './media';
import { directorySize, sweepDirectory } from './retention';

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'videoedition-limits-'));
after(() => fs.rmSync(root, { recursive: true, force: true }));

const tick = () => new Promise((resolve) => setImmediate(resolve));

describe('job queue', () => {
  it('runs a bounded number at once and refuses overflow', async () => {
    const queue = new JobQueue(2, 1);
    const release: Array<() => void> = [];
    let running = 0;
    let peak = 0;
    const task = () =>
      new Promise<void>((resolve) => {
        peak = Math.max(peak, (running += 1));
        release.push(() => {
          running -= 1;
          resolve();
        });
      });

    assert.deepEqual([queue.add(task), queue.add(task), queue.add(task), queue.add(task)], [true, true, true, false]);
    assert.equal(release.length, 2);
    release[0]();
    await tick();
    assert.equal(release.length, 3);
    release[1]();
    release[2]();
    await tick();
    assert.equal(peak, 2);
    assert.equal(queue.isFull, false);
  });

  it('keeps working after a task fails', async () => {
    const queue = new JobQueue(1, 1);
    let ran = false;
    queue.add(async () => Promise.reject(new Error('boom')));
    queue.add(async () => void (ran = true));
    await tick();
    await tick();
    assert.equal(ran, true);
  });
});

describe('retention', () => {
  it('removes only expired, unused files directly inside the directory', () => {
    const storage = path.join(root, 'storage');
    const outside = path.join(root, 'outside');
    fs.mkdirSync(path.join(storage, 'sub'), { recursive: true });
    fs.mkdirSync(outside);
    const hourAgo = new Date(Date.now() - 3_600_000);
    const files = ['storage/old', 'storage/busy', 'storage/busy.info', 'storage/.hidden', 'storage/sub/nested', 'outside/target'];
    for (const file of [...files, 'storage/new']) fs.writeFileSync(path.join(root, file), 'data');
    for (const file of files) fs.utimesSync(path.join(root, file), hourAgo, hourAgo);
    fs.symlinkSync(outside, path.join(storage, 'link'), 'junction');

    const removed = sweepDirectory(storage, 60_000, new Set(['busy', 'busy.info']));

    assert.deepEqual(removed, ['old']);
    assert.deepEqual(fs.readdirSync(storage).sort(), ['.hidden', 'busy', 'busy.info', 'link', 'new', 'sub']);
    assert.ok(fs.existsSync(path.join(outside, 'target')));
    assert.ok(fs.existsSync(path.join(storage, 'sub', 'nested')));
    assert.equal(directorySize(storage), 16);
  });
});

describe('upload inspection', () => {
  const video = { format: { format_name: 'mov,mp4,m4a,3gp,3g2,mj2', duration: '12.5' }, streams: [{ codec_type: 'video' }] };

  it('accepts a video within the duration limit', () => {
    assert.equal(checkProbe(video, 60), 12.5);
    assert.equal(checkProbe({ ...video, format: { format_name: 'matroska,webm' } }, 60), null);
  });

  it('rejects playlists, audio-only files and long videos', () => {
    assert.throws(() => checkProbe({ ...video, format: { format_name: 'hls' } }, 60), /Formato/);
    assert.throws(() => checkProbe({ ...video, format: { format_name: 'concat' } }, 60), /Formato/);
    assert.throws(() => checkProbe({ ...video, streams: [{ codec_type: 'audio' }] }, 60), /no contiene video/);
    assert.throws(() => checkProbe(video, 10), /duracion maxima/);
  });
});
