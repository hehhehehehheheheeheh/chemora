import { cn } from '@/lib/utils';

export interface LabProgressProps {
  completed: number;
  total: number;
  label?: string;
  className?: string;
}

// Graduated laboratory cylinder progress bar
export function LabProgress({ completed, total, label, className }: LabProgressProps) {
  const safeTotal = Math.max(0, total);
  const safeCompleted = Math.min(Math.max(0, completed), safeTotal);
  const percent = safeTotal > 0 ? Math.round((safeCompleted / safeTotal) * 100) : 0;

  return (
    <div className={cn('space-y-2', className)}>
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-medium text-ink-muted">{label ?? 'Tiến độ học tập'}</span>
        <span className="font-mono font-semibold text-ink tabular-nums">
          {safeCompleted}/{safeTotal} ({percent}%)
        </span>
      </div>
      <div
        className="relative h-3 w-full overflow-hidden rounded-full border border-border-strong/70 bg-surface-pastel/75"
        role="progressbar"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label ?? 'Tiến độ học tập'}
      >
        <div
          className="h-full rounded-full bg-gradient-to-r from-primary to-plum-ink transition-[width] duration-300 ease-out"
          style={{ width: `${percent}%` }}
        />
        <div
          className="pointer-events-none absolute inset-0 flex justify-evenly"
          aria-hidden="true"
        >
          <span className="h-full w-px bg-surface/70" />
          <span className="h-full w-px bg-surface/70" />
          <span className="h-full w-px bg-surface/70" />
          <span className="h-full w-px bg-surface/70" />
        </div>
      </div>
    </div>
  );
}
