import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-[var(--radius-badge)] px-3 py-0.5 text-xs font-semibold whitespace-nowrap tracking-[-0.01em]',
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground',
        lavender: 'bg-surface-pastel/90 text-ink border border-border-strong/65',
        pink: 'bg-surface-pink text-primary border border-border-strong/70',
        grade10: 'bg-grade-10-bg text-grade-10-fg border border-grade-10-fg/15',
        grade11: 'bg-grade-11-bg text-grade-11-fg border border-border-strong/60',
        grade12: 'bg-grade-12-bg text-grade-12-fg border border-border-strong/70',
        success: 'bg-success-bg text-success border border-success/20',
        danger: 'bg-danger-bg text-danger border border-danger/20',
        warning: 'bg-warning-bg text-warning border border-warning-border',
        outline: 'bg-white/80 text-ink-muted border border-border-strong/75 backdrop-blur-sm',
      },
    },
    defaultVariants: {
      variant: 'lavender',
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
