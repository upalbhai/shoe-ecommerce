import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown } from 'lucide-react';

export interface StatusOption<T extends string> {
  value: T;
  label: string;
  badgeClass: string;
  dotClass: string;
}

interface StatusSelectProps<T extends string> {
  value: T;
  options: StatusOption<T>[];
  onChange: (next: T) => void;
  ariaLabel?: string;
}

export function StatusSelect<T extends string>({
  value,
  options,
  onChange,
  ariaLabel,
}: StatusSelectProps<T>) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number }>({ top: 0, left: 0 });
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;

    function updatePos() {
      const rect = btnRef.current?.getBoundingClientRect();
      if (!rect) return;
      const menuWidth = 144;
      const menuHeight = options.length * 34 + 12;
      const openUp = rect.bottom + menuHeight > window.innerHeight - 12;
      setCoords({
        top: openUp ? rect.top - menuHeight - 6 : rect.bottom + 6,
        left: Math.max(8, Math.min(rect.right - menuWidth, window.innerWidth - menuWidth - 8)),
      });
    }

    updatePos();

    function onOutside(e: MouseEvent) {
      const target = e.target as Node;
      if (
        btnRef.current &&
        !btnRef.current.contains(target) &&
        menuRef.current &&
        !menuRef.current.contains(target)
      ) {
        setOpen(false);
      }
    }

    window.addEventListener('scroll', updatePos, true);
    window.addEventListener('resize', updatePos);
    document.addEventListener('mousedown', onOutside);
    return () => {
      window.removeEventListener('scroll', updatePos, true);
      window.removeEventListener('resize', updatePos);
      document.removeEventListener('mousedown', onOutside);
    };
  }, [open, options.length]);

  const current = options.find((o) => o.value === value) ?? options[0];

  return (
    <div className="relative inline-block">
      <button
        ref={btnRef}
        type="button"
        aria-label={ariaLabel}
        onClick={() => setOpen((v) => !v)}
        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold capitalize transition ${current.badgeClass}`}
      >
        <span className={`h-1.5 w-1.5 rounded-full ${current.dotClass}`} />
        <span>{current.label}</span>
        <ChevronDown className="h-3 w-3 opacity-75" />
      </button>

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={menuRef}
            style={{ top: coords.top, left: coords.left }}
            className="fixed z-[120] w-36 rounded-xl border border-[var(--color-border)] bg-white p-1 shadow-2xl"
          >
            {options.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  setOpen(false);
                  if (opt.value !== value) onChange(opt.value);
                }}
                className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium capitalize transition hover:bg-[var(--color-surface)] ${
                  opt.value === value
                    ? 'bg-[var(--color-surface)] font-bold text-[var(--color-ink-strong)]'
                    : 'text-[var(--color-ink)]'
                }`}
              >
                <span className={`h-2 w-2 rounded-full ${opt.dotClass}`} />
                <span>{opt.label}</span>
              </button>
            ))}
          </div>,
          document.body,
        )}
    </div>
  );
}
