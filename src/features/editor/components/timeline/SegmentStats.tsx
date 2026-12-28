export function SegmentStats({ keep, remove, total }: { keep: number; remove: number; total: number }) {
  return (
    <div className="mt-5 grid gap-3 sm:grid-cols-3">
      <div className="flex items-center gap-3 rounded-xl bg-emerald-50 p-3 ring-1 ring-emerald-200/50 dark:bg-emerald-950/30 dark:ring-emerald-900/30">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-100 dark:bg-emerald-900/40">
          <span className="text-sm font-bold text-emerald-700 dark:text-emerald-400">{keep}</span>
        </div>
        <span className="text-sm font-medium text-emerald-700 dark:text-emerald-400">Segmentos a conservar</span>
      </div>
      <div className="flex items-center gap-3 rounded-xl bg-rose-50 p-3 ring-1 ring-rose-200/50 dark:bg-rose-950/30 dark:ring-rose-900/30">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-100 dark:bg-rose-900/40">
          <span className="text-sm font-bold text-rose-700 dark:text-rose-400">{remove}</span>
        </div>
        <span className="text-sm font-medium text-rose-700 dark:text-rose-400">Segmentos a eliminar</span>
      </div>
      <div className="flex items-center gap-3 rounded-xl bg-slate-100 p-3 ring-1 ring-slate-200/50 dark:bg-slate-800/50 dark:ring-slate-700/30">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-200 dark:bg-slate-700/50">
          <span className="text-sm font-bold text-slate-700 dark:text-slate-300">{total}</span>
        </div>
        <span className="text-sm font-medium text-slate-700 dark:text-slate-300">Total de segmentos</span>
      </div>
    </div>
  );
}
