import { Film, Music2, Volume2, VolumeX } from 'lucide-react';

import type { MediaTrack, TimelineSegment } from '../../model/types';
import { AudioWaveformTrack } from '../AudioWaveformTrack';
import { VideoThumbnailStrip } from '../VideoThumbnailStrip';
import { CustomRangeOverlay, PlayheadCursor, SegmentOverlay, TrimOverlay, type DraftRange, type NumericRange } from './overlays';

export function TrackRow({
  track,
  isSelected,
  segments,
  selectedSegmentId,
  duration,
  playheadTime,
  trimStart,
  trimEnd,
  customRanges,
  draftRange,
  onSeek,
  onSelectSegment,
  onToggleMute,
  onSelectTrack,
}: {
  track: MediaTrack;
  isSelected: boolean;
  segments: TimelineSegment[];
  selectedSegmentId: string | null;
  duration: number;
  playheadTime: number;
  trimStart: number | null;
  trimEnd: number | null;
  customRanges: NumericRange[];
  draftRange: DraftRange | null;
  onSeek: (time: number) => void;
  onSelectSegment: (id: string) => void;
  onToggleMute: (trackId: string) => void;
  onSelectTrack: (trackId: string, multi: boolean) => void;
}) {
  const isVideo = track.kind === 'video';

  return (
    <div className="flex items-stretch gap-3">
      {/* Track label column */}
      <div
        className={`flex w-36 flex-shrink-0 flex-col items-start justify-center gap-1 rounded-lg px-3 py-2 ring-1 transition-all cursor-pointer select-none
          ${isSelected
            ? 'bg-slate-700/80 ring-brand-500/70 shadow-[0_0_0_2px_rgba(99,102,241,0.35)]'
            : 'bg-slate-800/60 ring-slate-700/50'
          }`}
        onClick={(e) => onSelectTrack(track.id, e.ctrlKey || e.metaKey)}
        role="button"
        tabIndex={0}
        aria-pressed={isSelected}
        aria-label={`Pista ${isVideo ? 'Video' : 'Audio'}: ${track.label}${isSelected ? ' (seleccionada)' : ''}`}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onSelectTrack(track.id, e.ctrlKey || e.metaKey);
          }
        }}
      >
        <div className="flex w-full items-center justify-between gap-1">
          <div className="flex items-center gap-1.5 min-w-0">
            {isVideo ? (
              <Film className="h-3.5 w-3.5 flex-shrink-0 text-brand-400" aria-hidden="true" />
            ) : (
              <Music2 className="h-3.5 w-3.5 flex-shrink-0 text-purple-400" aria-hidden="true" />
            )}
            <span className={`text-xs font-semibold uppercase tracking-wide ${isVideo ? 'text-brand-400' : 'text-purple-400'}`}>
              {isVideo ? 'Video' : 'Audio'}
            </span>
          </div>
          <button
            type="button"
            className={`flex-shrink-0 rounded p-0.5 transition-colors focus:outline-none focus:ring-1 focus:ring-brand-400
              ${track.muted
                ? 'text-rose-400 hover:text-rose-300 bg-rose-950/40 hover:bg-rose-900/40'
                : 'text-slate-400 hover:text-slate-200 bg-slate-700/40 hover:bg-slate-600/40'
              }`}
            onClick={(e) => { e.stopPropagation(); onToggleMute(track.id); }}
            aria-label={track.muted ? 'Activar audio' : 'Silenciar'}
            title={track.muted ? 'Activar audio' : 'Silenciar'}
          >
            {track.muted ? (
              <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
        </div>
        <span className="max-w-full truncate text-[10px] text-slate-400" title={track.label}>
          {track.label}
        </span>
        {track.muted && (
          <span className="inline-flex items-center gap-1 rounded bg-rose-950/50 px-1.5 py-0.5 text-[9px] font-medium text-rose-400">
            <VolumeX className="h-2.5 w-2.5" />
            Silenciado
          </span>
        )}
      </div>

      {/* Track content area */}
      <div
        className="relative flex-1 min-w-0 cursor-pointer"
        onClick={(e) => onSelectTrack(track.id, e.ctrlKey || e.metaKey)}
        role="presentation"
      >
        {isVideo ? (
          <VideoThumbnailStrip key={`${track.sourceUrl}:${track.duration}`} sourceUrl={track.sourceUrl} duration={track.duration} height={72} />
        ) : (
          <AudioWaveformTrack
            key={`${track.sourceUrl}:${track.duration}`}
            sourceUrl={track.sourceUrl}
            duration={track.duration}
            playheadTime={playheadTime}
            height={72}
            muted={track.muted}
            onSeek={onSeek}
          />
        )}

        {isSelected && (
          <div className="absolute inset-0 rounded-lg ring-2 ring-brand-500/60 pointer-events-none" aria-hidden="true" />
        )}

        {/* Overlays stacked in order: segments → trim → custom ranges → playhead */}
        <div className="absolute inset-0">
          <SegmentOverlay
            segments={segments}
            selectedSegmentId={selectedSegmentId}
            duration={duration}
            onSelectSegment={onSelectSegment}
            onSeek={onSeek}
          />
          <TrimOverlay trimStart={trimStart} trimEnd={trimEnd} duration={duration} />
          <CustomRangeOverlay ranges={customRanges} draftRange={draftRange} duration={duration} />
          <PlayheadCursor playheadTime={playheadTime} duration={duration} />
        </div>
      </div>
    </div>
  );
}
