import { useMemo, useState } from 'react';

import { Activity, AudioLines, Camera, Layers, Scissors } from 'lucide-react';

import { Button } from '../../../shared/components/Button';
import { formatTime } from '../../../shared/lib/formatTime';
import type { MediaTrack, TimelineSegment } from '../model/types';
import { CutModeMenu } from './timeline/CutModeMenu';
import { SegmentStats } from './timeline/SegmentStats';
import { TimeRuler } from './timeline/TimeRuler';
import { TrackRow } from './timeline/TrackRow';
import { useRangeDrag } from './timeline/useRangeDrag';

// ────────────────────────────────────────────────────────────────────
// Types
// ────────────────────────────────────────────────────────────────────

interface TimelinePanelProps {
  tracks: MediaTrack[];
  segments: TimelineSegment[];
  selectedSegmentId: string | null;
  selectedTrackIds: string[];
  duration: number;
  playheadTime: number;
  trimStart: number | null;
  trimEnd: number | null;
  onSeek: (time: number) => void;
  onCutAtPlayhead: () => void;
  onSelectSegment: (segmentId: string) => void;
  onToggleTrackMute: (trackId: string) => void;
  onSelectTrack: (trackId: string, multi: boolean) => void;
  // Custom extraction props
  customExtractionActive?: boolean;
  validCustomRanges?: Array<{ id: string; start: number; end: number }>;
  onCustomRangeCreate?: (range: { start: number; end: number }) => void;
  // Audio editing toolbar props
  extractingAudio?: boolean;
  audioExtracted?: boolean;
  onExtractAudio?: () => void;
  onCustomExtraction?: () => void;
  onCapture?: () => void;
}

/**
 * Width (px) of the track label column.
 * Must match `w-36` (9rem = 144px) + `gap-3` (0.75rem = 12px) = 156px.
 */
const LABEL_OFFSET_PX = 156;

export function TimelinePanel({
  tracks,
  segments,
  selectedSegmentId,
  selectedTrackIds,
  duration,
  playheadTime,
  trimStart,
  trimEnd,
  onSeek,
  onCutAtPlayhead,
  onSelectSegment,
  onToggleTrackMute,
  onSelectTrack,
  customExtractionActive = false,
  validCustomRanges = [],
  onCustomRangeCreate,
  extractingAudio = false,
  audioExtracted = false,
  onExtractAudio,
  onCustomExtraction,
  onCapture,
}: TimelinePanelProps) {
  const [isPlayheadModeEnabled, setIsPlayheadModeEnabled] = useState(false);
  const { containerRef, draftRange, handlers } = useRangeDrag({
    enabled: customExtractionActive,
    duration,
    labelOffsetPx: LABEL_OFFSET_PX,
    onCreate: onCustomRangeCreate,
  });

  const keepCount = useMemo(() => segments.filter((s) => s.disposition === 'keep').length, [segments]);
  const removeCount = useMemo(() => segments.filter((s) => s.disposition === 'remove').length, [segments]);
  const hasTracks = tracks.length > 0;

  // Range extraction and playhead mode are exclusive. Adjusted during render, as React recommends.
  if (customExtractionActive && isPlayheadModeEnabled) setIsPlayheadModeEnabled(false);

  return (
    <section className="rounded-3xl border border-white/50 bg-gradient-to-br from-white/90 via-white/75 to-white/85 p-5 shadow-[0_25px_60px_-40px_rgba(15,23,42,0.75)] backdrop-blur-xl dark:border-slate-700/50 dark:from-slate-800/95 dark:via-slate-800/80 dark:to-slate-800/90">
      {/* Header */}
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            <Layers className="h-5 w-5 text-brand-600 dark:text-brand-500" aria-hidden="true" />
            Linea de tiempo
            {customExtractionActive && (
              <span className="ml-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:bg-amber-900/40 dark:text-amber-400">
                Extraccion activa
              </span>
            )}
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {hasTracks ? (
              <>
                Cabezal:{' '}
                <span className="font-semibold text-slate-900 dark:text-slate-100">{formatTime(playheadTime)}</span>{' '}
                / {formatTime(duration)}
                {' · '}
                <span className="text-slate-500 dark:text-slate-500">
                  {tracks.length} {tracks.length === 1 ? 'pista' : 'pistas'}
                </span>
                {customExtractionActive && validCustomRanges.length > 0 && (
                  <>
                    {' · '}
                    <span className="font-medium text-amber-600 dark:text-amber-400">
                      {validCustomRanges.length} rango{validCustomRanges.length !== 1 ? 's' : ''} seleccionado{validCustomRanges.length !== 1 ? 's' : ''}
                    </span>
                  </>
                )}
              </>
            ) : (
              'Esperando video para generar timeline'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 rounded-xl bg-slate-100/80 p-1 shadow-inner ring-1 ring-slate-200/70 dark:bg-slate-800/60 dark:ring-slate-700/50">
            <CutModeMenu
              disabled={duration <= 0 || extractingAudio}
              customExtractionActive={customExtractionActive}
              playheadSelected={isPlayheadModeEnabled && !customExtractionActive}
              onSelectPlayhead={() => {
                if (customExtractionActive) onCustomExtraction?.();
                setIsPlayheadModeEnabled(true);
              }}
              onSelectRanges={() => {
                if (!customExtractionActive) onCustomExtraction?.();
                setIsPlayheadModeEnabled(false);
              }}
            />

            {isPlayheadModeEnabled && !customExtractionActive && (
              <Button
                size="sm"
                variant="secondary"
                onClick={onCutAtPlayhead}
                disabled={duration <= 0 || extractingAudio}
                title="Ejecutar corte en la posicion actual del cabezal"
              >
                <Scissors className="h-3.5 w-3.5" aria-hidden="true" />
                Cortar ahora
              </Button>
            )}

            <Button
              size="sm"
              variant="secondary"
              onClick={onCapture}
              disabled={duration <= 0 || !selectedSegmentId}
              title={!selectedSegmentId ? 'Selecciona un segmento para asociar la captura' : 'Capturar fotograma actual'}
            >
              <Camera className="h-3.5 w-3.5" aria-hidden="true" />
              3. Captura
            </Button>
            <div className="mx-0.5 h-5 w-px bg-slate-300/70 dark:bg-slate-600/70" aria-hidden="true" />
            <Button
              size="sm"
              variant="secondary"
              onClick={onExtractAudio}
              loading={extractingAudio}
              disabled={duration <= 0 || extractingAudio || audioExtracted}
            >
              <AudioLines className="h-3.5 w-3.5" aria-hidden="true" />
              {audioExtracted ? '4. Audio extraido' : '4. Extraer audio'}
            </Button>
          </div>
        </div>

      </div>

      {/* ── Mode context card — full-width, outside header row ── */}
      {customExtractionActive ? (
        <div className="mb-4 flex items-start gap-3 rounded-2xl border border-amber-200/70 bg-amber-50/80 px-4 py-3.5 dark:border-amber-800/40 dark:bg-amber-950/20">
          <div className="mt-0.5 shrink-0 rounded-lg bg-amber-100 p-1.5 dark:bg-amber-900/40">
            <Scissors className="h-4 w-4 text-amber-700 dark:text-amber-400" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-amber-800 dark:text-amber-300">Extraccion personalizada activa</p>
            <p className="mt-0.5 text-xs leading-relaxed text-amber-700/90 dark:text-amber-400">
              Arrastra con <strong>clic derecho</strong> en el timeline para marcar rangos, o ingrésalos manualmente en el panel inferior. Solo se extraeran los segmentos seleccionados.
            </p>
          </div>
        </div>
      ) : isPlayheadModeEnabled ? (
        <div className="mb-4 flex items-start gap-3 rounded-2xl border border-brand-200/70 bg-brand-50/80 px-4 py-3.5 dark:border-brand-800/40 dark:bg-brand-950/20">
          <div className="mt-0.5 shrink-0 rounded-lg bg-brand-100 p-1.5 dark:bg-brand-900/40">
            <Scissors className="h-4 w-4 text-brand-700 dark:text-brand-400" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-brand-800 dark:text-brand-300">Modo: Cortar en cabezal</p>
            <p className="mt-0.5 text-xs leading-relaxed text-brand-700/90 dark:text-brand-400">
              Posiciona el cabezal en el punto deseado y presiona <strong>Cortar ahora</strong> para dividir el video. Cada corte crea segmentos que puedes marcar como conservar o eliminar.
            </p>
          </div>
        </div>
      ) : null}

      {hasTracks ? (
        <div className="space-y-3 rounded-2xl border border-slate-200/80 bg-gradient-to-b from-slate-50 to-slate-100/80 p-4 shadow-inner dark:border-slate-700/50 dark:from-slate-900 dark:to-slate-900/80">
          <TimeRuler duration={duration} playheadTime={playheadTime} onSeek={onSeek} />

          {/* Track rows — right-click drag handled here */}
          <div
            ref={containerRef}
            className="relative space-y-2"
            {...handlers}
          >
            {tracks.map((track) => (
              <TrackRow
                key={track.id}
                track={track}
                isSelected={selectedTrackIds.includes(track.id)}
                segments={segments}
                selectedSegmentId={selectedSegmentId}
                duration={duration}
                playheadTime={playheadTime}
                trimStart={trimStart}
                trimEnd={trimEnd}
                customRanges={validCustomRanges}
                draftRange={draftRange}
                onSeek={onSeek}
                onSelectSegment={onSelectSegment}
                onToggleMute={onToggleTrackMute}
                onSelectTrack={onSelectTrack}
              />
            ))}

            {/* Custom extraction drag hint overlay (visual only, non-blocking) */}
            {customExtractionActive && hasTracks && (
              <div
                className="pointer-events-none absolute inset-y-0 rounded-r-lg"
                style={{
                  left: LABEL_OFFSET_PX,
                  right: 0,
                  border: '1.5px dashed rgba(245,158,11,0.35)',
                  borderLeft: 'none',
                }}
                aria-hidden="true"
              />
            )}
          </div>

          {tracks.length > 1 && (
            <p className="ml-[152px] mt-1 text-[9px] text-slate-500 dark:text-slate-600 select-none">
              Ctrl+clic para seleccionar multiples pistas
            </p>
          )}
        </div>
      ) : (
        <div className="flex min-h-[180px] flex-col items-center justify-center gap-4 rounded-2xl border-2 border-dashed border-slate-300/70 bg-slate-50/50 p-8 text-center backdrop-blur-sm dark:border-slate-700/50 dark:bg-slate-900/30">
          <div className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200/50 dark:bg-slate-800 dark:ring-slate-700/50">
            <Activity className="h-12 w-12 text-slate-400 dark:text-slate-600" strokeWidth={1.5} aria-hidden="true" />
          </div>
          <div>
            <p className="font-display text-base font-semibold text-slate-700 dark:text-slate-300">
              Timeline no disponible
            </p>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Carga un video para generar las pistas de video y audio en el timeline
            </p>
          </div>
        </div>
      )}

      <SegmentStats keep={keepCount} remove={removeCount} total={segments.length} />
    </section>
  );
}
