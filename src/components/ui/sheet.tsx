import { createContext, useContext, useState, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { cn } from '../../lib/utils';

const SheetCtx = createContext<{ open: boolean; setOpen: (v: boolean) => void }>({
  open: false,
  setOpen: () => {},
});

export function Sheet({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return <SheetCtx.Provider value={{ open, setOpen }}>{children}</SheetCtx.Provider>;
}

export function SheetTrigger({ children }: { asChild?: boolean; children: ReactNode }) {
  const { setOpen } = useContext(SheetCtx);
  return (
    <span onClick={() => setOpen(true)} className="inline-flex">
      {children}
    </span>
  );
}

export function SheetClose({ children }: { asChild?: boolean; children: ReactNode }) {
  const { setOpen } = useContext(SheetCtx);
  return (
    <span onClick={() => setOpen(false)} className="inline-flex flex-1">
      {children}
    </span>
  );
}

export function SheetContent({
  side = 'bottom',
  className,
  children,
}: {
  side?: 'bottom' | 'right';
  className?: string;
  children: ReactNode;
}) {
  const { open, setOpen } = useContext(SheetCtx);
  if (!open) return null;

  return (
    <div
      className={cn(
        'fixed inset-0 z-50 flex bg-black/45',
        side === 'bottom' ? 'items-end justify-center' : 'justify-end',
      )}
    >
      <div className="fixed inset-0" onClick={() => setOpen(false)} aria-hidden="true" />
      <div
        className={cn(
          'relative z-10 flex w-full flex-col bg-white shadow-2xl',
          side === 'bottom' ? 'max-h-[85vh] rounded-t-xl' : 'h-full max-w-md',
          className,
        )}
      >
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label="Close panel"
          className="absolute top-3 right-3 rounded-full p-1 text-[var(--color-muted)] hover:bg-[var(--color-surface)]"
        >
          <X className="h-4 w-4" />
        </button>
        {children}
      </div>
    </div>
  );
}

export function SheetHeader({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn('px-4 py-3', className)}>{children}</div>;
}

export function SheetTitle({ className, children }: { className?: string; children: ReactNode }) {
  return <h3 className={cn('text-sm font-bold text-[var(--color-ink-strong)]', className)}>{children}</h3>;
}

export function SheetFooter({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn('p-4', className)}>{children}</div>;
}
