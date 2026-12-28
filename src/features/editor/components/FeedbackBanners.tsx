import { AlertCircle, Sparkles } from 'lucide-react';

export function FeedbackBanners({ error, message }: { error: string | null; message: string | null }) {
  return (
    <>
      {error ? (
        <div className="mt-5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-400">
          <p className="inline-flex items-center gap-2 font-medium">
            <AlertCircle className="h-4 w-4" aria-hidden="true" />
            {error}
          </p>
        </div>
      ) : null}

      {message ? (
        <div className="mt-5 rounded-2xl border border-cyan-200 bg-cyan-50 px-4 py-3 text-sm text-cyan-700 dark:border-cyan-900/50 dark:bg-cyan-950/40 dark:text-cyan-400">
          <p className="inline-flex items-center gap-2 font-medium">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            {message}
          </p>
        </div>
      ) : null}
    </>
  );
}
