// Undo history: every recorded change keeps an independent copy of the previous snapshot.
import { createId } from '../../../shared/lib/id';
import type { EditorSnapshot, SnapshotRecord } from '../model/types';

export function cloneSnapshot(snapshot: EditorSnapshot): EditorSnapshot {
  return {
    video: snapshot.video ? { ...snapshot.video } : null,
    tracks: snapshot.tracks.map((track) => ({ ...track })),
    segments: snapshot.segments.map((segment) => ({
      ...segment,
      captures: segment.captures.map((capture) => ({ ...capture })),
    })),
    selectedSegmentId: snapshot.selectedSegmentId,
    selectedTrackIds: [...snapshot.selectedTrackIds],
    playheadTime: snapshot.playheadTime,
    trimStart: snapshot.trimStart,
    trimEnd: snapshot.trimEnd,
  };
}

/** Applies `updater` and records the previous state; a null result changes nothing. */
export function updateWithHistory<S extends EditorSnapshot & { past: SnapshotRecord[]; future: SnapshotRecord[] }>(
  state: S,
  label: string,
  updater: (snapshot: EditorSnapshot) => EditorSnapshot | null,
): S {
  const current = cloneSnapshot(state);
  const next = updater(cloneSnapshot(current));
  if (!next) return state;

  const history = { id: createId('history'), label, timestamp: new Date().toISOString() };
  return { ...state, ...next, past: [...state.past, { snapshot: current, history }], future: [] };
}
