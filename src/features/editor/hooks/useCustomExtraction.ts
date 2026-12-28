import { useCallback, useMemo, useState } from 'react';

import {
  addRange,
  drawableRanges,
  emptyRange,
  parseNonOverlappingRanges,
  rangesFromSegments,
  type CustomRange,
  type NumericRange,
} from '../model/customRanges';
import { useEditorStore } from '../store/useEditorStore';

/** State of the custom extraction panel, kept in step with the timeline and its history. */
export function useCustomExtraction(onError: (message: string | null) => void) {
  const duration = useEditorStore((state) => state.video?.duration ?? 0);
  const undoStore = useEditorStore((state) => state.undo);
  const redoStore = useEditorStore((state) => state.redo);
  const applyRanges = useEditorStore((state) => state.setSegmentsFromCustomRanges);

  const [active, setActive] = useState(false);
  const [ranges, setRanges] = useState<CustomRange[]>(() => [emptyRange()]);
  // After undo/redo the timeline is the source of truth for the form. The store updates
  // synchronously, so its new segments can be read right away.
  const resyncRanges = useCallback(() => {
    if (active) setRanges(rangesFromSegments(useEditorStore.getState().segments, duration));
  }, [active, duration]);

  const undo = useCallback(() => {
    undoStore();
    resyncRanges();
  }, [undoStore, resyncRanges]);

  const redo = useCallback(() => {
    redoStore();
    resyncRanges();
  }, [redoStore, resyncRanges]);

  const replaceRanges = useCallback(
    (next: CustomRange[], selected?: NumericRange) => {
      setRanges(next);
      applyRanges(parseNonOverlappingRanges(next, duration), selected);
    },
    [applyRanges, duration],
  );

  const toggle = useCallback(() => {
    if (!active) setRanges([emptyRange()]);
    setActive(!active);
  }, [active]);

  const close = useCallback(() => setActive(false), []);

  const add = useCallback(() => setRanges((previous) => [...previous, emptyRange()]), []);

  const update = useCallback(
    (id: string, field: 'start' | 'end', value: string) => {
      replaceRanges(ranges.map((r) => (r.id === id ? { ...r, [field]: value } : r)));
    },
    [ranges, replaceRanges],
  );

  const remove = useCallback(
    (id: string) => {
      if (ranges.length === 1) return;
      replaceRanges(ranges.filter((r) => r.id !== id));
    },
    [ranges, replaceRanges],
  );

  /** A range marked by dragging on the timeline. */
  const createFromDrag = useCallback(
    (range: NumericRange) => {
      const result = addRange(ranges, duration, range);
      if (!result.ok) {
        onError(result.error);
        return;
      }
      onError(null);
      replaceRanges(result.ranges, result.added);
    },
    [ranges, duration, onError, replaceRanges],
  );

  const visibleRanges = useMemo(() => (active ? drawableRanges(ranges) : []), [active, ranges]);

  return { active, ranges, visibleRanges, toggle, close, add, update, remove, createFromDrag, undo, redo };
}
