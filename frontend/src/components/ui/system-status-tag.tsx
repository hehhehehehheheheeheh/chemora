import { cn } from '@/lib/utils';

export interface SystemStatusTagProps {
  label: string;
  tone?: 'light' | 'plum' | 'success';
  pulse?: boolean;
  className?: string;
}

export function SystemStatusTag({
  label,
  tone = 'light',
  pulse = true,
  className,
}: SystemStatusTagProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-2 rounded-full border px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.18em] whitespace-nowrap',
        tone === 'light' &&
          'border-powder-pink/70 bg-white/75 text-ink backdrop-blur-md',
        tone === 'plum' &&
          'border-pastel-pink/25 bg-white/10 text-white-rose backdrop-blur-md',
        tone === 'success' &&
          'border-success/25 bg-success-bg text-success',
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          'h-1.5 w-1.5 shrink-0 rounded-full',
          tone === 'light' && 'bg-primary',
          tone === 'plum' && 'bg-pastel-pink',
          tone === 'success' && 'bg-success',
          pulse && 'chemora-pulse-dot',
        )}
      />
      <span>{label}</span>
    </span>
  );
}
