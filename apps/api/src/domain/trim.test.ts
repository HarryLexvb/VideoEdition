import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { parseMediaJob } from '../http/validation';

const timeline = [
  { id: 'a', start: 0, end: 4, disposition: 'keep' },
  { id: 'b', start: 4, end: 6, disposition: 'remove' },
  { id: 'c', start: 6, end: 10, disposition: 'keep' },
];
const parse = (trimRange: unknown, duration: number | undefined = 10) =>
  parseMediaJob({ source: { uploadId: 'abc' }, timeline, trimRange, meta: { duration } });

const ranges = (trimRange: unknown) => {
  const parsed = parse(trimRange);
  assert.ok(parsed.ok);
  return parsed.value.timeline.map((s) => [s.id, s.start, s.end]);
};

describe('trim range at the API boundary', () => {
  it('clips the timeline and drops segments outside the range', () => {
    assert.deepEqual(ranges({ start: 1, end: 5 }), [['a', 1, 4], ['b', 4, 5]]);
    assert.deepEqual(ranges({ start: 3, end: 7 }), [['a', 3, 4], ['b', 4, 6], ['c', 6, 7]]);
  });

  it('ignores an absent or half-set range', () => {
    for (const trimRange of [undefined, null, {}, { start: null, end: null }, { start: 2, end: null }, { end: 3 }]) {
      assert.equal(ranges(trimRange).length, 3, JSON.stringify(trimRange));
    }
  });

  it('rejects malformed, reversed, empty and out-of-bounds ranges', () => {
    const bad = [
      'x', 5, [1, 2],
      { start: '1', end: 2 }, { start: -1, end: 2 }, { start: 1, end: Number.NaN + 1 || 'n' },
      { start: 5, end: 2 },
      { start: 3, end: 3 },
      { start: 0, end: 10.2 }, { start: 11, end: 12 },
      { start: 4, end: 6 },
    ];
    for (const trimRange of bad) assert.equal(parse(trimRange).ok, false, JSON.stringify(trimRange));
  });

  it('allows rounding slack against the reported duration', () => {
    assert.equal(parse({ start: 0, end: 10.04 }).ok, true);
  });
});
