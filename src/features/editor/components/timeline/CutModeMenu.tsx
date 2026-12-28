import { useEffect, useRef, useState } from 'react';

import { Check, ChevronDown, Scissors } from 'lucide-react';

import { Button } from '../../../../shared/components/Button';

/** Dropdown that chooses between cutting at the playhead and picking custom ranges. */
export function CutModeMenu({
  disabled,
  customExtractionActive,
  playheadSelected,
  onSelectPlayhead,
  onSelectRanges,
}: {
  disabled: boolean;
  customExtractionActive: boolean;
  playheadSelected: boolean;
  onSelectPlayhead: () => void;
  onSelectRanges: () => void;
}) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    function handleOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  return (
    <div className="relative" ref={menuRef}>
      <Button
        size="sm"
        variant={customExtractionActive ? 'amber' : 'primary'}
        onClick={() => setOpen((value) => !value)}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <Scissors className="h-3.5 w-3.5" aria-hidden="true" />
        2. Cortar
        <ChevronDown
          className={`h-3 w-3 transition-transform duration-150 ${open ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </Button>

      {open && (
        <div
          role="listbox"
          aria-label="Modo de corte"
          className="absolute left-0 top-full z-50 mt-1.5 w-72 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl ring-1 ring-black/5 dark:border-slate-700 dark:bg-slate-800 dark:ring-white/5"
        >
          <p className="border-b border-slate-100 px-4 py-2.5 text-[11px] font-semibold uppercase tracking-widest text-slate-400 dark:border-slate-700 dark:text-slate-500">
            Selecciona un modo
          </p>

          {/* Option 1 — Cortar en cabezal */}
          <button
            role="option"
            aria-selected={playheadSelected}
            type="button"
            className="group flex w-full cursor-pointer items-start gap-3 px-4 py-3.5 text-left transition-colors hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500 dark:hover:bg-brand-950/40"
            onClick={() => {
              onSelectPlayhead();
              setOpen(false);
            }}
          >
            <span className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${playheadSelected ? 'border-brand-600 bg-brand-600 dark:border-brand-400 dark:bg-brand-400' : 'border-slate-300 bg-white group-hover:border-brand-400 dark:border-slate-600 dark:bg-slate-800'}`}>
              {playheadSelected && <Check className="h-2.5 w-2.5 text-white" strokeWidth={3} />}
            </span>
            <div className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-slate-900 dark:text-slate-100">
                Cortar en cabezal
              </span>
              <span className="mt-0.5 block text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                Divide el video en la posición exacta del cabezal de reproducción.
              </span>
            </div>
          </button>

          <div className="mx-4 border-t border-slate-100 dark:border-slate-700" />

          {/* Option 2 — Extraccion personalizada */}
          <button
            role="option"
            aria-selected={customExtractionActive}
            type="button"
            className="group flex w-full cursor-pointer items-start gap-3 px-4 py-3.5 text-left transition-colors hover:bg-amber-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-amber-500 dark:hover:bg-amber-950/30"
            onClick={() => {
              onSelectRanges();
              setOpen(false);
            }}
          >
            <span className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${customExtractionActive ? 'border-amber-500 bg-amber-500 dark:border-amber-400 dark:bg-amber-400' : 'border-slate-300 bg-white group-hover:border-amber-400 dark:border-slate-600 dark:bg-slate-800'}`}>
              {customExtractionActive && <Check className="h-2.5 w-2.5 text-white" strokeWidth={3} />}
            </span>
            <div className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-slate-900 dark:text-slate-100">
                Extraccion personalizada
              </span>
              <span className="mt-0.5 block text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                Define rangos de tiempo específicos arrastrando en el timeline o ingresándolos manualmente.
              </span>
            </div>
          </button>
        </div>
      )}
    </div>
  );
}
