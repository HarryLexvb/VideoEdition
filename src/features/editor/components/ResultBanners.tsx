import { Archive, Download, FileText } from 'lucide-react';

import { Button } from '../../../shared/components/Button';
import type { EditorJobs } from '../hooks/useEditorJobs';
import { filenameFromUrl } from '../model/results';
import type { TimelineSegment } from '../model/types';

const LINK = 'inline-flex items-center gap-2 underline decoration-emerald-400 underline-offset-2 dark:decoration-emerald-600';

function ZipButton({ jobs, label }: { jobs: EditorJobs; label: string }) {
  return (
    <Button
      size="sm"
      variant="secondary"
      onClick={() => void jobs.downloadZip()}
      loading={jobs.isDownloadingZip}
      disabled={jobs.isDownloadingZip}
    >
      <Archive className="h-4 w-4" aria-hidden="true" />
      {label}
    </Button>
  );
}

function TranscriptionButton({ jobs }: { jobs: EditorJobs }) {
  if (jobs.hasTranscription) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-100 px-2.5 py-1.5 text-xs font-medium text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300">
        <FileText className="h-3.5 w-3.5" aria-hidden="true" />
        Transcripción lista
      </span>
    );
  }

  return (
    <Button size="sm" variant="secondary" onClick={jobs.runTranscription} loading={jobs.isTranscribing} disabled={jobs.isTranscribing}>
      <FileText className="h-4 w-4" aria-hidden="true" />
      {jobs.isTranscribing ? 'Transcribiendo...' : 'Transcripción'}
    </Button>
  );
}

/** Captures can be downloaded even before any backend job finishes. */
function CapturesBanner({ jobs, segments }: { jobs: EditorJobs; segments: TimelineSegment[] }) {
  const total = segments.reduce((sum, s) => sum + s.captures.length, 0);
  if (total === 0 || jobs.job?.status === 'completed') return null;

  return (
    <div className="mt-4 rounded-2xl border border-violet-200 bg-violet-50 px-4 py-3 text-sm text-violet-700 dark:border-violet-900/50 dark:bg-violet-950/40 dark:text-violet-400">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="font-medium">Capturas disponibles: {total} en total</p>
        <ZipButton jobs={jobs} label="Descargar capturas ZIP" />
      </div>
    </div>
  );
}

function CompletedJobBanner({ jobs }: { jobs: EditorJobs }) {
  const urls = jobs.resultUrls;
  if (jobs.job?.status !== 'completed' || urls.length === 0) return null;

  const zipLabel = jobs.hasTranscription ? 'Descargar ZIP + Transcripción' : 'Descargar ZIP';

  return (
    <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-400">
      {urls.length === 1 ? (
        <div className="flex flex-wrap items-center gap-3">
          <a className={`${LINK} font-semibold`} href={urls[0]} target="_blank" rel="noreferrer">
            <Download className="h-4 w-4" aria-hidden="true" />
            Abrir resultado procesado
          </a>
          <ZipButton jobs={jobs} label={zipLabel} />
          <TranscriptionButton jobs={jobs} />
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="font-semibold">{urls.length} segmentos de audio listos para descargar:</p>
            <div className="flex flex-wrap items-center gap-2">
              <TranscriptionButton jobs={jobs} />
              <ZipButton jobs={jobs} label={zipLabel} />
            </div>
          </div>
          <ul className="space-y-1">
            {urls.map((url, index) => {
              const filename = filenameFromUrl(url) || `segmento_${index + 1}`;
              return (
                <li key={url}>
                  <a className={LINK} href={url} target="_blank" rel="noreferrer" download={filename}>
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    {filename}
                  </a>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}

export function ResultBanners({ jobs, segments }: { jobs: EditorJobs; segments: TimelineSegment[] }) {
  return (
    <>
      <CapturesBanner jobs={jobs} segments={segments} />
      <CompletedJobBanner jobs={jobs} />
    </>
  );
}
