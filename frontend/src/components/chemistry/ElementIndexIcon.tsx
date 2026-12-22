import { cn } from '@/lib/utils';

export interface ElementIndexIconProps {
  index: string | number;
  symbol: string;
  tone?: 'lavender' | 'pink' | 'grade10' | 'surface';
  className?: string;
}

const toneClasses: Record<NonNullable<ElementIndexIconProps['tone']>, string> = {
  lavender: 'bg-surface-pastel/90 text-ink border-border-strong/75',
  pink: 'bg-surface-pink text-primary border-border-strong/80',
  grade10: 'bg-grade-10-bg text-grade-10-fg border-grade-10-fg/20',
  surface: 'bg-white/90 text-ink border-border-strong/80',
};

export function ElementIndexIcon({
  index,
  symbol,
  tone = 'lavender',
  className,
}: ElementIndexIconProps) {
  const formattedIndex = typeof index === 'number' ? String(index).padStart(2, '0') : index;

  return (
    <div
      className={cn(
        'relative flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-[14px] border shadow-[0_2px_8px_rgba(112,35,74,0.04)]',
        toneClasses[tone],
        className,
      )}
      aria-hidden="true"
    >
      <span className="absolute left-1.5 top-1 font-mono text-[10px] font-semibold leading-none opacity-75 tabular-nums">
        {formattedIndex}
      </span>
      <span className="mt-1.5 font-display text-base font-bold leading-none tracking-tight">
        {symbol}
      </span>
    </div>
  );
}
