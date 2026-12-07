import { useEffect, useRef, useState } from 'react';

export type AsyncSelectOption = {
  _id?: string;
  id?: string;
  name?: string;
  label?: string;
  [k: string]: unknown;
};

export type LoadOptionsResult = {
  data: AsyncSelectOption[];
  meta?: {
    pagination?: {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
    };
  };
};

type Props = {
  value?: AsyncSelectOption | AsyncSelectOption[] | null;
  onChange?: (val: AsyncSelectOption | AsyncSelectOption[] | null) => void;
  loadOptions: (params: { page: number; limit: number; search?: string }) => Promise<LoadOptionsResult>;
  multi?: boolean;
  searchable?: boolean;
  pageSize?: number;
  placeholder?: string;
  creatable?: boolean;
  className?: string;
  idKey?: string;
  labelKey?: string;
  clearable?: boolean;
};

export default function AsyncSelect({
  value,
  onChange,
  loadOptions,
  multi = false,
  searchable = true,
  pageSize = 20,
  placeholder = 'Select...',
  creatable = false,
  className = '',
  idKey = '_id',
  labelKey = 'name',
  clearable = false,
}: Props) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<AsyncSelectOption[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  const rootRef = useRef<HTMLDivElement | null>(null);
  const listEndRef = useRef<HTMLDivElement | null>(null);
  const cacheRef = useRef<Record<string, { items: AsyncSelectOption[]; hasMore: boolean; page: number }>>({});

  useEffect(() => {
    function onOutside(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  useEffect(() => {
    if (!open && search !== '') {
      setSearch('');
      setDebouncedSearch('');
    }
  }, [open, search]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    if (!open) return;
    const cached = cacheRef.current[debouncedSearch];
    if (cached) {
      setItems(cached.items);
      setPage(cached.page);
      setHasMore(cached.hasMore);
    } else {
      setItems([]);
      setPage(1);
      setHasMore(true);
    }
  }, [debouncedSearch, open]);

  useEffect(() => {
    let mounted = true;
    async function fetchPage() {
      const cached = cacheRef.current[debouncedSearch];
      if (cached && cached.page >= page && cached.items.length > 0) return;
      if (page !== 1 && !hasMore) return;

      setLoading(true);
      try {
        const res = await loadOptions({ page, limit: pageSize, search: debouncedSearch });
        if (!mounted) return;
        const newItems = (res.data ?? []).map((d) => ({
          ...d,
          id: String(d[idKey] ?? d.id ?? ''),
          label: String(d[labelKey] ?? d.name ?? d.label ?? ''),
        }));

        const totalPages =
          res.meta?.pagination?.totalPages ?? (newItems.length < pageSize ? page : page + 1);
        const more = page < totalPages;

        setItems((prev) => {
          const finalItems = page === 1 ? newItems : [...prev, ...newItems];
          cacheRef.current[debouncedSearch] = { items: finalItems, page, hasMore: more };
          return finalItems;
        });
        setHasMore(more);
      } catch {
        // Ignore transient network errors
      } finally {
        if (mounted) setLoading(false);
      }
    }
    if (open) fetchPage();
    return () => {
      mounted = false;
    };
  }, [page, debouncedSearch, open, pageSize, idKey, labelKey]);

  useEffect(() => {
    const el = listEndRef.current;
    if (!el) return;
    const obs = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting && hasMore && !loading && items.length > 0) {
          setPage((p) => p + 1);
        }
      });
    });
    obs.observe(el);
    return () => obs.disconnect();
  }, [hasMore, loading, items.length]);

  const toggle = () => setOpen((o) => !o);

  const isSelected = (opt: AsyncSelectOption) => {
    if (multi) {
      return (
        Array.isArray(value) &&
        value.some((v) => (v.id ?? v._id) === (opt.id ?? opt._id))
      );
    }
    if (!value || Array.isArray(value)) return false;
    return (value.id ?? value._id) === (opt.id ?? opt._id);
  };

  function handleSelect(opt: AsyncSelectOption) {
    if (multi) {
      const arr = Array.isArray(value) ? [...value] : [];
      const exists = arr.findIndex((a) => (a.id ?? a._id) === (opt.id ?? opt._id));
      if (exists >= 0) arr.splice(exists, 1);
      else arr.push(opt);
      onChange?.(arr);
    } else {
      onChange?.(opt);
      setOpen(false);
    }
  }

  function handleCreateLabel(label: string) {
    if (!creatable) return;
    const newOpt: AsyncSelectOption = { id: `new_${Date.now()}`, label, name: label };
    setItems((s) => [newOpt, ...s]);
    if (multi) {
      const arr = Array.isArray(value) ? [...value] : [];
      arr.push(newOpt);
      onChange?.(arr);
    } else {
      onChange?.(newOpt);
      setOpen(false);
    }
  }

  const singleLabel =
    value && !Array.isArray(value)
      ? String(value[labelKey] ?? value.label ?? value.name ?? '')
      : '';

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        type="button"
        onClick={toggle}
        className="flex w-full items-center justify-between rounded-xl border border-[var(--color-border)] bg-white px-3.5 py-2 text-left text-[var(--color-ink-strong)] transition focus:border-[var(--color-ink-strong)] focus:outline-none"
      >
        <div className="min-w-0 flex-1">
          {multi ? (
            <div className="flex flex-wrap gap-1.5">
              {Array.isArray(value) && value.length ? (
                value.map((v) => (
                  <span
                    key={String(v.id ?? v._id)}
                    className="rounded-md bg-[var(--color-surface)] px-2 py-0.5 text-xs font-medium text-[var(--color-ink-strong)]"
                  >
                    {String(v[labelKey] ?? v.label ?? '')}
                  </span>
                ))
              ) : (
                <span className="text-xs text-[var(--color-muted)]">{placeholder}</span>
              )}
            </div>
          ) : (
            <span className="block truncate text-xs font-medium">
              {singleLabel || <span className="text-[var(--color-muted)]">{placeholder}</span>}
            </span>
          )}
        </div>
        <div className="ml-2 flex shrink-0 items-center gap-1">
          {clearable && singleLabel && (
            <span
              role="button"
              tabIndex={0}
              onClick={(e) => {
                e.stopPropagation();
                onChange?.(null);
              }}
              className="rounded px-1 text-[11px] text-[var(--color-muted)] hover:text-[var(--color-primary)]"
            >
              ×
            </span>
          )}
          <svg className="h-4 w-4 text-[var(--color-muted)]" viewBox="0 0 20 20" fill="none">
            <path
              d="M6 8l4 4 4-4"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      </button>

      {open && (
        <div className="absolute z-50 mt-1.5 max-h-72 w-full overflow-auto rounded-xl border border-[var(--color-border)] bg-white p-1.5 shadow-xl">
          {searchable && (
            <div className="p-1">
              <input
                autoFocus
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search..."
                className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-xs text-[var(--color-ink-strong)] placeholder:text-[var(--color-muted)] outline-none transition focus:border-[var(--color-ink-strong)] focus:bg-white"
              />
            </div>
          )}

          <ul className="mt-1 space-y-0.5">
            {items.map((opt) => (
              <li
                key={String(opt.id ?? opt._id)}
                onClick={() => handleSelect(opt)}
                className={`flex cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-xs transition hover:bg-[var(--color-surface)] ${
                  isSelected(opt)
                    ? 'bg-[var(--color-surface)] font-semibold text-[var(--color-primary)]'
                    : 'text-[var(--color-ink-strong)]'
                }`}
              >
                <span className="truncate">{String(opt[labelKey] ?? opt.label ?? '')}</span>
                {isSelected(opt) && (
                  <span className="text-xs font-bold text-[var(--color-primary)]">✓</span>
                )}
              </li>
            ))}
          </ul>

          {creatable &&
            search &&
            !items.some(
              (i) => String(i[labelKey] ?? i.label ?? '').toLowerCase() === search.toLowerCase(),
            ) && (
              <div className="mt-1.5 border-t border-[var(--color-border)] p-1">
                <button
                  type="button"
                  onClick={() => handleCreateLabel(search)}
                  className="w-full rounded-lg bg-[var(--color-ink-strong)] px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90"
                >
                  Create &ldquo;{search}&rdquo;
                </button>
              </div>
            )}

          <div ref={listEndRef} className="h-2" />
          {loading && (
            <div className="animate-pulse p-2 text-center text-xs text-[var(--color-muted)]">
              Loading...
            </div>
          )}
          {!loading && items.length === 0 && (
            <div className="p-2 text-center text-xs text-[var(--color-muted)]">No results</div>
          )}
        </div>
      )}
    </div>
  );
}
