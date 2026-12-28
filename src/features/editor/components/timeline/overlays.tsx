// Layers drawn over a track, positioned as percentages of the video duration.
import { formatTime } from '../../../../shared/lib/formatTime';
import type { TimelineSegment } from '../../model/types';

export interface NumericRange {
  id: string;
  start: number;
  end: number;
}

export interface DraftRange {
  start: number;
  end: number;
}

function getSegmentColor(segment: TimelineSegment, selectedSegmentId: string | null): string {
  const isSelected = segment.id === selectedSegmentId;
  if (segment.disposition === 'remove') {
    return isSelected ? 'rgba(251, 113, 133, 0.55)' : 'rgba(251, 113, 133, 0.28)';
  }
  return isSelected ? 'rgba(16, 185, 129, 0.55)' : 'rgba(16, 185, 129, 0.22)';
}

export function SegmentOverlay({
  segments,
  selectedSegmentId,
  duration,
  onSelectSegment,
  onSeek,
}: {
  segments: TimelineSegment[];
  selectedSegmentId: string | null;
  duration: number;
  onSelectSegment: (id: string) => void;
  onSeek: (time: number) => void;
}) {
  if (duration <= 0) return null;
  return (
    <div className="absolute inset-0 pointer-events-none">
      {segments.map((segment) => {
        const left = (segment.start / duration) * 100;
        const width = ((segment.end - segment.start) / duration) * 100;
        return (
          <div
            key={segment.id}
            className="absolute top-0 bottom-0 pointer-events-auto cursor-pointer border-l border-r transition-colors"
            style={{
              left: `${left}%`,
              width: `${width}%`,
              backgroundColor: getSegmentColor(segment, selectedSegmentId),
              borderColor:
                segment.id === selectedSegmentId
                  ? segment.disposition === 'remove'
                    ? 'rgba(251,113,133,0.9)'
                    : 'rgba(16,185,129,0.9)'
                  : 'transparent',
            }}
            onClick={(e) => {
              e.stopPropagation();
              onSelectSegment(segment.id);
              onSeek(segment.start);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onSelectSegment(segment.id);
                onSeek(segment.start);
              }
            }}
            role="button"
            tabIndex={0}
            aria-label={`Segmento ${formatTime(segment.start)} - ${formatTime(segment.end)}, ${segment.disposition}`}
          />
        );
      })}
    </div>
  );
}

export function PlayheadCursor({ playheadTime, duration }: { playheadTime: number; duration: number }) {
  if (duration <= 0) return null;
  return (
    <div
      className="absolute top-0 bottom-0 w-0.5 bg-red-500 z-10 pointer-events-none"
      style={{ left: `${(playheadTime / duration) * 100}%` }}
      aria-hidden="true"
    >
      <div className="absolute -top-1 left-1/2 -translate-x-1/2 h-2 w-2 rotate-45 bg-red-500" />
    </div>
  );
}

export function TrimOverlay({
  trimStart,
  trimEnd,
  duration,
}: {
  trimStart: number | null;
  trimEnd: number | null;
  duration: number;
}) {
  if (trimStart === null || trimEnd === null || duration <= 0) return null;
  return (
    <div
      className="absolute top-0 bottom-0 pointer-events-none z-5"
      style={{
        left: `${(trimStart / duration) * 100}%`,
        width: `${((trimEnd - trimStart) / duration) * 100}%`,
        backgroundColor: 'rgba(59, 130, 246, 0.22)',
        borderLeft: '2px solid rgba(59,130,246,0.8)',
        borderRight: '2px solid rgba(59,130,246,0.8)',
      }}
      aria-hidden="true"
    >
      <div className="absolute top-1 left-1 text-[9px] font-bold text-blue-300 pointer-events-none select-none">
        TRIM
      </div>
    </div>
  );
}

export function CustomRangeOverlay({
  ranges,
  draftRange,
  duration,
}: {
  ranges: NumericRange[];
  draftRange: DraftRange | null;
  duration: number;
}) {
  if (duration <= 0) return null;
  return (
    <div className="absolute inset-0 pointer-events-none" style={{ zIndex: 8 }}>
      {ranges.map((r) => (
        <div
          key={r.id}
          className="absolute top-0 bottom-0"
          style={{
            left: `${(r.start / duration) * 100}%`,
            width: `${((r.end - r.start) / duration) * 100}%`,
            backgroundColor: 'rgba(245, 158, 11, 0.32)',
            borderLeft: '2px solid rgba(245, 158, 11, 0.85)',
            borderRight: '2px solid rgba(245, 158, 11, 0.85)',
          }}
        >
          <div className="absolute top-1 left-1 text-[8px] font-bold text-amber-600 dark:text-amber-400 select-none">
            ▶
          </div>
        </div>
      ))}
      {draftRange && draftRange.end > draftRange.start && (
        <div
          className="absolute top-0 bottom-0"
          style={{
            left: `${(draftRange.start / duration) * 100}%`,
            width: `${((draftRange.end - draftRange.start) / duration) * 100}%`,
            backgroundColor: 'rgba(245, 158, 11, 0.18)',
            borderLeft: '2px dashed rgba(245, 158, 11, 0.7)',
            borderRight: '2px dashed rgba(245, 158, 11, 0.7)',
          }}
        />
      )}
    </div>
  );
}
