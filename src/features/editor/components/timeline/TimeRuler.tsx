import { useMemo } from 'react';

import { formatTime } from '../../../../shared/lib/formatTime';

/** Clickable time scale above the tracks. */
export function TimeRuler({
  duration,
  playheadTime,
  onSeek,
}: {
  duration: number;
  playheadTime: number;
  onSeek: (time: number) => void;
}) {
  const rulerMarks = useMemo(() => {
    if (duration <= 0) return [];
    const step = duration <= 30 ? 5 : duration <= 120 ? 10 : duration <= 600 ? 30 : 60;
    const marks: number[] = [];
    for (let t = 0; t <= duration; t += step) marks.push(t);
    return marks;
  }, [duration]);

  function handleClick(event: React.MouseEvent<HTMLDivElement>) {
    if (duration <= 0 || event.button !== 0) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const ratio = (event.clientX - rect.left) / rect.width;
    onSeek(Math.max(0, Math.min(ratio * duration, duration)));
  }

  return (
    <div
      className="ml-[140px] cursor-pointer relative h-5 select-none"
      onClick={handleClick}
      role="slider"
      aria-label="Timecode ruler - click para buscar"
      aria-valuenow={playheadTime}
      aria-valuemin={0}
      aria-valuemax={duration}
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft') onSeek(Math.max(0, playheadTime - 1));
        if (e.key === 'ArrowRight') onSeek(Math.min(duration, playheadTime + 1));
      }}
    >
      <div className="absolute inset-0 rounded bg-slate-200/70 dark:bg-slate-800/70" />
      {rulerMarks.map((t) => (
        <div
          key={`mark-${t}`}
          className="absolute top-0 flex flex-col items-center"
          style={{ left: `${(t / duration) * 100}%` }}
        >
          <div className="h-2.5 w-px bg-slate-400 dark:bg-slate-600" />
          <span className="text-[9px] text-slate-500 dark:text-slate-500 -translate-x-1/2 mt-px">
            {formatTime(t)}
          </span>
        </div>
      ))}
      {duration > 0 && (
        <div
          className="absolute top-0 bottom-0 w-0.5 bg-red-500 z-10 pointer-events-none"
          style={{ left: `${(playheadTime / duration) * 100}%` }}
        />
      )}
    </div>
  );
}
