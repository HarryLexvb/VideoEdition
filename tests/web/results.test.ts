import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { buildCustomExtractionPayload, buildEditorJobPayload } from '../../src/features/editor/model/projectPayload';
import {
  buildSegmentZipEntries,
  buildTranscriptionRequest,
  formatTranscription,
  resultUrlsOf,
} from '../../src/features/editor/model/results';
import type { TimelineSegment, VideoAsset } from '../../src/features/editor/model/types';
import { exportBlocker } from '../../src/features/editor/model/videoReadiness';

const video: VideoAsset = {
  id: 'v', fileName: 'demo.mp4', mimeType: 'video/mp4', size: 10, localUrl: 'blob:demo', duration: 30, uploadId: 'abc',
};
const capture = { id: 'c', dataUrl: 'data:image/png;base64,aGk=', videoTime: 12, timestamp: '' };
const segments: TimelineSegment[] = [
  { id: 'b', start: 10.5, end: 20, disposition: 'keep', captures: [capture] },
  { id: 'x', start: 20, end: 30, disposition: 'remove', captures: [] },
  { id: 'a', start: 0, end: 10.5, disposition: 'keep', captures: [] },
];
const urls = ['http://api/results/one.mp3', 'http://api/results/two.mp3'];

describe('job results', () => {
  it('reads one or many result URLs', () => {
    assert.deepEqual(resultUrlsOf(null), []);
    assert.deepEqual(resultUrlsOf({ jobId: 'j', status: 'completed', resultUrl: urls[0] }), [urls[0]]);
  });

  it('pairs audio files with kept segments in time order', () => {
    assert.deepEqual(buildTranscriptionRequest(urls, segments).segments, [
      { filename: 'one.mp3', start: 0, end: 10.5 },
      { filename: 'two.mp3', start: 10.5, end: 20 },
    ]);
  });

  it('builds one folder per kept segment with named captures', () => {
    const entries = buildSegmentZipEntries(urls, segments);
    assert.deepEqual(entries.map((e) => [e.folderName, e.audioFilename]), [['segmento1', 'one.mp3'], ['segmento2', 'two.mp3']]);
    assert.equal(entries[1].captures[0].name, 'ss_10_20_01.png');
  });

  it('formats the transcription file', () => {
    assert.equal(formatTranscription([]), undefined);
    assert.equal(
      formatTranscription([{ filename: 'a', start: 65, end: 70, text: 'hola' }]),
      '=== Segmento 1 (1:05 - 1:10) ===\nhola',
    );
  });
});

describe('job payloads', () => {
  it('keeps every segment with its disposition and summarises them', () => {
    const payload = buildEditorJobPayload(video, segments, 1, 9);
    assert.equal(payload.timeline.length, 3);
    assert.deepEqual([payload.meta.keepSegmentCount, payload.meta.removeSegmentCount, payload.meta.trimDuration], [2, 1, 8]);
    assert.ok(!('captures' in payload.timeline[0]));
  });

  it('sends only the chosen ranges for a custom extraction', () => {
    const payload = buildCustomExtractionPayload(video, [{ start: 1, end: 2 }]);
    assert.deepEqual(payload.timeline, [{ id: 'custom-0', start: 1, end: 2, disposition: 'keep' }]);
    assert.deepEqual(payload.trimRange, { start: null, end: null });
  });

  it('explains why an export cannot start', () => {
    assert.match(String(exportBlocker(null, true, 'idle')), /Carga un video/);
    assert.match(String(exportBlocker({ ...video, uploadId: undefined }, true, 'uploading')), /progreso/);
    assert.match(String(exportBlocker({ ...video, duration: 0 }, false, 'idle')), /metadata/);
    assert.equal(exportBlocker(video, true, 'uploaded'), null);
  });
});
