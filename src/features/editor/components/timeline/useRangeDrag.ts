import { useEffect, useRef, useState } from 'react';

import type { DraftRange } from './overlays';

/** Minimum drag distance (seconds) required to register a range */
const MIN_RANGE_DURATION_S = 0.4;

/** Right-button drag over the tracks marks a time range while custom extraction is active. */
export function useRangeDrag({
  enabled,
  duration,
  labelOffsetPx,
  onCreate,
}: {
  enabled: boolean;
  duration: number;
  /** Width of the track label column, which is not part of the time axis. */
  labelOffsetPx: number;
  onCreate?: (range: { start: number; end: number }) => void;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  // Ref avoids re-renders during the drag; draftRange is only for visual feedback.
  const dragRef = useRef<{ startTime: number } | null>(null);
  const [draftRange, setDraftRange] = useState<DraftRange | null>(null);

  // Cancel when the button is released outside the tracks.
  useEffect(() => {
    if (!enabled) return;
    function onWindowMouseUp(event: MouseEvent) {
      if (event.button !== 2 || !dragRef.current) return;
      dragRef.current = null;
      setDraftRange(null);
    }
    window.addEventListener('mouseup', onWindowMouseUp);
    return () => window.removeEventListener('mouseup', onWindowMouseUp);
  }, [enabled]);

  function timeAt(event: React.MouseEvent<HTMLDivElement>): number | null {
    const container = containerRef.current;
    if (!container || duration <= 0) return null;
    const rect = container.getBoundingClientRect();
    const x = event.clientX - rect.left - labelOffsetPx;
    const width = rect.width - labelOffsetPx;
    if (width <= 0) return null;
    return Math.max(0, Math.min((x / width) * duration, duration));
  }

  const handlers = {
    onMouseDown(event: React.MouseEvent<HTMLDivElement>) {
      if (!enabled || event.button !== 2 || duration <= 0) return;
      event.preventDefault();
      const time = timeAt(event);
      if (time === null) return;
      dragRef.current = { startTime: time };
      setDraftRange({ start: time, end: time });
    },
    onMouseMove(event: React.MouseEvent<HTMLDivElement>) {
      if (!enabled || !dragRef.current) return;
      const time = timeAt(event);
      if (time === null) return;
      const origin = dragRef.current.startTime;
      setDraftRange({ start: Math.min(origin, time), end: Math.max(origin, time) });
    },
    onMouseUp(event: React.MouseEvent<HTMLDivElement>) {
      if (!enabled || event.button !== 2 || !dragRef.current) return;
      event.preventDefault();
      const origin = dragRef.current.startTime;
      const time = timeAt(event) ?? origin;
      const start = Math.min(origin, time);
      const end = Math.max(origin, time);
      dragRef.current = null;
      setDraftRange(null);
      if (end - start >= MIN_RANGE_DURATION_S) {
        onCreate?.({ start: Number(start.toFixed(2)), end: Number(end.toFixed(2)) });
      }
    },
    onContextMenu(event: React.MouseEvent<HTMLDivElement>) {
      if (enabled) event.preventDefault();
    },
  };

  return { containerRef, draftRange, handlers };
}
