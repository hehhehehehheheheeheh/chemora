import { cn } from '@/lib/utils';

export interface ChemoraMarkProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg';
  variant?: 'default' | 'solid' | 'plum';
}

const sizeClasses = {
  sm: 'h-8 w-8 rounded-[11px]',
  md: 'h-10 w-10 rounded-[13px]',
  lg: 'h-12 w-12 rounded-[16px]',
} as const;

export function ChemoraMark({ className, size = 'md', variant = 'solid' }: ChemoraMarkProps) {
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center justify-center border transition-transform duration-200',
        sizeClasses[size],
        variant === 'solid' &&
          'border-primary bg-primary text-white-rose shadow-[0_6px_16px_-4px_rgba(185,54,112,0.45)]',
        variant === 'default' &&
          'border-border-strong/75 bg-surface-pastel text-primary',
        variant === 'plum' &&
          'border-pastel-pink/30 bg-pastel-pink text-plum-ink shadow-[0_6px_16px_-4px_rgba(112,35,74,0.3)]',
        className,
      )}
      aria-hidden="true"
    >
      <svg viewBox="0 0 28 28" fill="none" className="h-[72%] w-[72%]" aria-hidden="true">
        <path
          d="M14 2.75L23.75 8.375V19.625L14 25.25L4.25 19.625V8.375L14 2.75Z"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinejoin="round"
        />
        <circle
          cx="14"
          cy="14"
          r="3.2"
          fill={variant === 'solid' ? '#FCE4EF' : '#70234A'}
        />
        <circle cx="14" cy="6.2" r="1.35" fill="currentColor" />
        <circle cx="20.7" cy="17.9" r="1.35" fill="currentColor" />
        <circle cx="7.3" cy="17.9" r="1.35" fill="currentColor" />
      </svg>
    </span>
  );
}
