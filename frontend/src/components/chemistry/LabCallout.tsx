import type { ReactNode } from 'react';
import { AlertTriangle, BookOpen, Lightbulb } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface LabCalloutProps {
  variant?: 'lavender' | 'pink' | 'warning';
  title: string;
  children: ReactNode;
  className?: string;
  role?: 'note' | 'status' | 'alert';
  id?: string;
}

const variantConfig = {
  lavender: {
    container: 'bg-surface-pastel/70 border-border-strong/70 backdrop-blur-sm',
    iconColor: 'text-primary',
    Icon: BookOpen,
  },
  pink: {
    container: 'bg-surface-pink/90 border-border-strong/75 backdrop-blur-sm',
    iconColor: 'text-primary',
    Icon: Lightbulb,
  },
  warning: {
    container: 'bg-warning-bg border-warning-border',
    iconColor: 'text-warning',
    Icon: AlertTriangle,
  },
} as const;

export function LabCallout({
  variant = 'lavender',
  title,
  children,
  className,
  role = 'note',
  id,
}: LabCalloutProps) {
  const { container, iconColor, Icon } = variantConfig[variant];

  return (
    <div
      id={id}
      role={role}
      aria-live={role === 'alert' ? 'assertive' : role === 'status' ? 'polite' : undefined}
      className={cn('rounded-[var(--radius-card)] border p-4 sm:p-5', container, className)}
    >
      <div className="flex items-start gap-3">
        <Icon className={cn('mt-0.5 h-5 w-5 shrink-0', iconColor)} strokeWidth={1.6} />
        <div className="min-w-0 flex-1 space-y-1">
          <p className="font-display text-sm font-semibold text-ink">{title}</p>
          <div className="text-sm leading-relaxed text-ink-body">{children}</div>
        </div>
      </div>
    </div>
  );
}
