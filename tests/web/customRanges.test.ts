import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  addRange,
  drawableRanges,
  normalizeRanges,
  parseNonOverlappingRanges,
  rangesFromSegments,
} from '../../src/features/editor/model/customRanges';
import type { TimelineSegment } from '../../src/features/editor/model/types';

const row = (start: string, end: string) => ({ id: `${start}-${end}`, start, end });
const segment = (start: number, end: number): TimelineSegment => ({ id: 's', start, end, disposition: 'keep', captures: [] });

describe('custom ranges', () => {
  it('ignores incomplete, inverted and negative rows when drawing', () => {
    const rows = [row('', ''), row('5', '1'), row('-1', '2'), row('4', '6'), row('1', '3')];
    assert.deepEqual(drawableRanges(rows).map((r) => [r.start, r.end]), [[1, 3], [4, 6]]);
  });

  it('drops out-of-video and overlapping ranges', () => {
    const rows = [row('0', '4'), row('3', '5'), row('4', '8'), row('9', '99')];
    assert.deepEqual(parseNonOverlappingRanges(rows, 10), [{ start: 0, end: 4 }, { start: 4, end: 8 }]);
    assert.deepEqual(parseNonOverlappingRanges(rows, 0), []);
  });

  it('adds a dragged range in time order and replaces the blank row', () => {
    const result = addRange([row('', ''), row('5', '6')], 10, { start: 1.00049, end: 2 });
    assert.ok(result.ok);
    assert.deepEqual(result.ranges.map((r) => [r.start, r.end]), [['1', '2'], ['5', '6']]);
  });

  it('rejects duplicates and overlaps with a message', () => {
    for (const range of [{ start: 5, end: 6 }, { start: 5.5, end: 7 }]) {
      const result = addRange([row('5', '6')], 10, range);
      assert.equal(result.ok, false);
    }
  });

  it('empties the form when the timeline covers the whole video', () => {
    const rows = rangesFromSegments([segment(0, 5), segment(5, 10)], 10);
    assert.deepEqual(rows.map((r) => [r.start, r.end]), [['', '']]);
  });

  it('rebuilds rows from a partial selection', () => {
    const rows = rangesFromSegments([segment(6, 7), segment(1, 2)], 10);
    assert.deepEqual(rows.map((r) => [r.start, r.end]), [['1', '2'], ['6', '7']]);
  });

  it('clamps and removes duplicates before creating segments', () => {
    const ranges = [{ start: 8, end: 50 }, { start: 1, end: 2 }, { start: 1.001, end: 2.001 }];
    assert.deepEqual(normalizeRanges(ranges, 10), [{ start: 1, end: 2 }, { start: 8, end: 10 }]);
  });
});
