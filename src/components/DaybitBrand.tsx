export function DaybitBrand({ compact = false }: { compact?: boolean }) {
  return (
    <span className={`inline-flex shrink-0 items-center gap-2 text-slate-950 dark:text-slate-50 ${compact ? 'text-lg' : 'text-xl'}`}>
      <img src="/icons/flame-emblem.png" alt="" width={32} height={32} className={compact ? 'size-7 object-contain' : 'size-8 object-contain'} />
      <span className="font-bold leading-none tracking-[-0.045em]">Day<span className="text-amber-700 dark:text-amber-400">bit</span></span>
    </span>
  );
}
