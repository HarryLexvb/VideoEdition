import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { buildSegmentZipEntries, buildTranscriptionRequest } from '../../src/features/editor/model/results';
import { clipToTrim, toTrimRange } from '../../src/features/editor/model/trim';
import type { TimelineSegment } from '../../src/features/editor/model/types';

const capture = { id: 'c', dataUrl: 'data:image/png;base64,aGk=', videoTime: 1, timestamp: '' };
const segments: TimelineSegment[] = [
  { id: 'a', start: 0, end: 4, disposition: 'keep', captures: [capture] },
  { id: 'b', start: 4, end: 10, disposition: 'keep', captures: [] },
];
const urls = ['http://api/results/only.mp3'];

describe('trim range in the web app', () => {
  it('applies only when both ends are set', () => {
    assert.equal(toTrimRange(1, null), null);
    assert.deepEqual(toTrimRange(1.00049, 2), { start: 1, end: 2 });
    assert.equal(clipToTrim({ start: 0, end: 2 }, { start: 2, end: 3 }), null);
  });

  it('pairs audio with the clipped segment it came from', () => {
    const trim = { start: 5, end: 8 };
    assert.deepEqual(buildTranscriptionRequest(urls, segments, trim).segments, [
      { filename: 'only.mp3', start: 5, end: 8 },
    ]);
    const entries = buildSegmentZipEntries(urls, segments, trim);
    assert.deepEqual(entries.map((e) => e.audioFilename), [undefined, 'only.mp3']);
    assert.equal(entries[0].captures.length, 1, 'captures of a trimmed segment are kept');
    assert.deepEqual([entries[1].segmentStart, entries[1].segmentEnd], [5, 8]);
  });
});
