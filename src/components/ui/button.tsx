import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg)] active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 cursor-pointer',
  {
    variants: {
      variant: {
        default:
          'bg-[var(--primary)] text-[var(--primary-fg)] hover:opacity-92 shadow-sm',
        accent:
          'bg-[#0B7A55] text-white hover:bg-[#096848] shadow-sm',
        secondary:
          'bg-[var(--surface-subtle)] text-[var(--ink-strong)] border border-[var(--border)] hover:bg-black/[0.04] dark:hover:bg-white/[0.06]',
        outline:
          'bg-transparent text-[var(--ink)] border border-[var(--border)] hover:bg-black/[0.03] dark:hover:bg-white/[0.05]',
        ghost:
          'bg-transparent text-[var(--ink)] hover:bg-black/[0.05] dark:hover:bg-white/[0.08]',
        destructive:
          'bg-[#b3261e] text-white hover:bg-[#991f18]',
      },
      size: {
        default: 'min-h-[46px] px-4 py-2.5',
        sm: 'min-h-[38px] px-3 py-1.5 text-xs',
        lg: 'min-h-[50px] px-5 py-3 text-[15px]',
        icon: 'h-10 w-10 min-h-[40px] min-w-[40px] p-0',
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
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, type = 'button', ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  ),
);
Button.displayName = 'Button';
