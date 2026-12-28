// Core editor interactions: trim controls, cut modes and custom ranges with undo/redo.
import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { TimelinePanel } from '../../src/features/editor/components/TimelinePanel';
import { TrimControls } from '../../src/features/editor/components/TrimControls';
import { useCustomExtraction } from '../../src/features/editor/hooks/useCustomExtraction';
import { useEditorStore } from '../../src/features/editor/store/useEditorStore';

function TrimHarness() {
  const store = useEditorStore();
  return (
    <TrimControls
      trimStart={store.trimStart}
      trimEnd={store.trimEnd}
      playheadTime={store.playheadTime}
      duration={store.video?.duration ?? 0}
      onSetTrimStart={store.setTrimStartAtPlayhead}
      onSetTrimEnd={store.setTrimEndAtPlayhead}
      onClearTrimRange={store.clearTrimRange}
    />
  );
}

beforeEach(() => {
  useEditorStore.getState().resetProject();
  useEditorStore.getState().setVideo({
    id: 'v', fileName: 'demo.mp4', mimeType: 'video/mp4', size: 1, localUrl: 'blob:demo', duration: 10,
  });
});

afterEach(cleanup);

describe('trim controls', () => {
  it('marks a range at the playhead and clears it', () => {
    render(<TrimHarness />);
    act(() => useEditorStore.getState().setPlayheadTime(2));
    fireEvent.click(screen.getByRole('button', { name: 'Marcar Inicio' }));
    act(() => useEditorStore.getState().setPlayheadTime(7));
    fireEvent.click(screen.getByRole('button', { name: 'Marcar Fin' }));
    expect([useEditorStore.getState().trimStart, useEditorStore.getState().trimEnd]).toEqual([2, 7]);

    fireEvent.click(screen.getByRole('button', { name: /Limpiar/ }));
    expect(useEditorStore.getState().trimStart).toBeNull();
  });
});

describe('cut modes', () => {
  const panel = (customExtractionActive: boolean, onCustomExtraction = vi.fn()) => (
    <TimelinePanel
      tracks={[]} segments={[]} selectedSegmentId={null} selectedTrackIds={[]} duration={10} playheadTime={0}
      trimStart={null} trimEnd={null} onSeek={vi.fn()} onCutAtPlayhead={vi.fn()} onSelectSegment={vi.fn()}
      onToggleTrackMute={vi.fn()} onSelectTrack={vi.fn()} customExtractionActive={customExtractionActive}
      validCustomRanges={[]} onCustomRangeCreate={vi.fn()} extractingAudio={false} audioExtracted={false}
      onExtractAudio={vi.fn()} onCustomExtraction={onCustomExtraction} onCapture={vi.fn()}
    />
  );
  const cutNow = () => screen.queryByRole('button', { name: /Cortar ahora/ });

  it('leaves playhead mode when range extraction starts', () => {
    const view = render(panel(false));
    fireEvent.click(screen.getByRole('button', { name: /2\. Cortar/ }));
    fireEvent.click(screen.getByRole('option', { name: /Cortar en cabezal/ }));
    expect(cutNow()).not.toBeNull();

    view.rerender(panel(true));
    expect(cutNow()).toBeNull();
    view.rerender(panel(false));
    expect(cutNow()).toBeNull();
  });
});

describe('custom ranges', () => {
  it('keeps the form in step with the timeline on undo and redo', () => {
    const { result } = renderHook(() => useCustomExtraction(vi.fn()));
    const form = () => result.current.ranges.map((r) => [r.start, r.end]);

    act(() => result.current.toggle());
    act(() => result.current.createFromDrag({ start: 1, end: 3 }));
    expect(form()).toEqual([['1', '3']]);

    act(() => result.current.undo());
    expect(form()).toEqual([['', '']]);
    act(() => result.current.redo());
    expect(form()).toEqual([['1', '3']]);
  });

  it('reports overlapping ranges', () => {
    const onError = vi.fn();
    const { result } = renderHook(() => useCustomExtraction(onError));
    act(() => result.current.toggle());
    act(() => result.current.createFromDrag({ start: 1, end: 3 }));
    act(() => result.current.createFromDrag({ start: 2, end: 4 }));
    expect(onError).toHaveBeenLastCalledWith(expect.stringMatching(/superpone/));
    expect(result.current.ranges).toHaveLength(1);
  });
});
