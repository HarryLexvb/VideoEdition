import { beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { useEditorStore } from '../../src/features/editor/store/useEditorStore';

const store = () => useEditorStore.getState();
const video = { id: 'v', fileName: 'demo.mp4', mimeType: 'video/mp4', size: 1, localUrl: 'blob:demo', duration: 60 };

beforeEach(() => store().setVideo({ ...video }));

describe('editor history', () => {
  it('undoes and redoes a cut', () => {
    store().setPlayheadTime(30);
    store().addCutAtPlayhead();
    assert.equal(store().segments.length, 2);
    store().undo();
    assert.equal(store().segments.length, 1);
    store().redo();
    assert.equal(store().segments.length, 2);
  });

  it('does not record a change that does nothing', () => {
    store().addCutAt(0);
    assert.equal(store().past.length, 0);
  });

  it('turns custom ranges into kept segments as one history step', () => {
    store().setSegmentsFromCustomRanges([{ start: 5, end: 10 }, { start: 20, end: 25 }]);
    assert.deepEqual(store().segments.map((s) => [s.start, s.end, s.disposition]), [[5, 10, 'keep'], [20, 25, 'keep']]);
    store().undo();
    assert.deepEqual(store().segments.map((s) => [s.start, s.end]), [[0, 60]]);
  });

  it('rejects an inverted trim range', () => {
    store().setTrimStart(20);
    store().setTrimEnd(10);
    assert.equal(store().trimEnd, null);
  });

  it('adds a muted video and an audio track when audio is extracted once', () => {
    assert.equal(store().extractAudioLocally(), true);
    assert.deepEqual(store().tracks.map((t) => [t.kind, t.muted]), [['video', true], ['audio', false]]);
    assert.equal(store().extractAudioLocally(), false);
  });
});
