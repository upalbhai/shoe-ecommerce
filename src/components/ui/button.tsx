import type { ButtonHTMLAttributes } from 'react';
import { cn } from '../../lib/utils';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'default' | 'outline' | 'ghost' | 'primary';
  size?: 'default' | 'sm' | 'icon';
}

export function Button({
  variant = 'default',
  size = 'default',
  className,
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        'inline-flex items-center justify-center rounded-md font-medium transition focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50',
        variant === 'default' && 'bg-[var(--color-ink-strong)] text-white hover:opacity-90',
        variant === 'primary' && 'bg-[var(--color-primary)] text-white hover:bg-[var(--color-primary-hover)]',
        variant === 'outline' && 'border border-[var(--color-border)] bg-white text-[var(--color-ink-strong)] hover:border-[var(--color-ink-strong)]',
        variant === 'ghost' && 'bg-transparent text-[var(--color-ink)] hover:bg-[var(--color-surface)]',
        size === 'default' && 'h-9 px-4 py-2 text-xs',
        size === 'sm' && 'h-8 px-3 text-xs',
        size === 'icon' && 'h-9 w-9 p-0',
        className,
      )}
      {...props}
    />
  );
}
