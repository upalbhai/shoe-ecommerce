import type { InputHTMLAttributes } from 'react';
import { cn } from '../../lib/utils';

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        'flex h-9 w-full rounded-md border border-[var(--color-border)] bg-white px-3 py-1 text-xs text-[var(--color-ink-strong)] placeholder:text-[var(--color-muted)] outline-none transition focus:border-[var(--color-ink-strong)] disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
      {...props}
    />
  );
}
