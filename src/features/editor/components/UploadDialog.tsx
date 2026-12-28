import type Uppy from '@uppy/core';
import type { Body, Meta } from '@uppy/core';
import Dashboard from '@uppy/react/dashboard';
import { FileVideo, MousePointerClick, Upload as UploadIcon } from 'lucide-react';

const BADGE =
  'rounded-lg bg-white px-2.5 py-1 text-xs font-medium text-slate-700 ring-1 ring-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700';

export function UploadDialog({
  uppy,
  isTusEnabled,
  onClose,
}: {
  uppy: Uppy<Meta, Body>;
  isTusEnabled: boolean;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/70 px-4 backdrop-blur-sm">
      <div className="w-full max-w-4xl overflow-hidden rounded-3xl border border-white/60 bg-white shadow-2xl dark:border-slate-700/60 dark:bg-slate-800">
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-gradient-to-r from-slate-50 to-white p-5 dark:border-slate-700 dark:from-slate-800 dark:to-slate-800">
          <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-slate-100">Cargar video</h2>
          <button
            type="button"
            className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-700"
            onClick={onClose}
          >
            Cerrar
          </button>
        </div>

        <div className="border-b border-slate-200 bg-gradient-to-br from-brand-50/50 to-cyan-50/30 p-6 dark:border-slate-700 dark:from-brand-950/20 dark:to-cyan-950/10">
          <div className="flex items-start gap-4">
            <div className="rounded-xl bg-brand-100 p-3 dark:bg-brand-900/40">
              <FileVideo className="h-8 w-8 text-brand-700 dark:text-brand-400" aria-hidden="true" />
            </div>
            <div className="flex-1">
              <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                Arrastra tu video aqui o haz click abajo
              </h3>
              <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-600 dark:text-slate-400">
                <MousePointerClick className="h-4 w-4" aria-hidden="true" />
                <span>Haz <strong>click en el area gris de abajo</strong> o arrastra un archivo</span>
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <span className={BADGE}>Maximo 2 GB</span>
                <span className={BADGE}>MP4, WebM, MOV</span>
              </div>
            </div>
            <UploadIcon className="h-6 w-6 text-slate-400" aria-hidden="true" />
          </div>
        </div>

        <div className="p-5">
          <Dashboard
            uppy={uppy}
            proudlyDisplayPoweredByUppy={false}
            hideProgressDetails={false}
            hideUploadButton={!isTusEnabled}
            height={350}
            note="Haz click en esta area o arrastra tu video aqui"
            locale={{
              strings: {
                dropPasteBoth: 'Suelta tu video aqui o %{browseFiles}',
                dropPasteFiles: 'Suelta tu video aqui o %{browseFiles}',
                browseFiles: 'haz click para seleccionar',
                dropHint: 'Arrastra tu video aqui',
              },
            }}
          />
        </div>
      </div>
    </div>
  );
}
