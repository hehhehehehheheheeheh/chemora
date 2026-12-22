import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-semibold transition-[background-color,border-color,color,transform,box-shadow] duration-200 ease-out active:translate-y-px focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 cursor-pointer min-h-[44px] sm:min-h-[40px]',
  {
    variants: {
      variant: {
        default:
          'bg-primary text-primary-foreground shadow-[0_6px_18px_-6px_rgba(185,54,112,0.45)] hover:bg-primary-hover hover:shadow-[0_10px_24px_-6px_rgba(112,35,74,0.38)]',
        pulse:
          'bg-primary text-primary-foreground font-bold shadow-[var(--shadow-rose-glow)] hover:bg-primary-hover hover:scale-[1.03] hover:shadow-[0_12px_34px_-4px_rgba(185,54,112,0.46)]',
        secondary:
          'bg-surface-pastel/90 text-ink border border-border-strong/75 hover:bg-surface-pastel-high hover:border-primary/45',
        outline:
          'bg-white/85 text-ink border border-border-strong/85 backdrop-blur-md hover:bg-surface-pastel/70 hover:border-primary/50',
        ghost: 'text-ink-muted hover:text-ink hover:bg-surface-pastel/70',
        destructive: 'bg-danger text-white hover:bg-danger-hover',
      },
      size: {
        default: 'h-11 px-5 py-2 sm:h-10',
        sm: 'h-11 px-4 text-xs sm:h-9 sm:min-h-[36px]',
        lg: 'h-12 px-7 text-sm sm:h-12',
        icon: 'h-11 w-11 p-0 sm:h-10 sm:w-10',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  },
);
Button.displayName = 'Button';

export { Button, buttonVariants };
