import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Filter as FilterIcon,
  RefreshCw,
  Search,
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { Button } from './button';
import { Input } from './input';
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from './sheet';
import { Skeleton } from './skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from './table';

export interface ColumnDef<T> {
  header: React.ReactNode | string;
  id?: string;
  key?: string;
  accessorKey?: keyof T;
  render?: (row: T) => React.ReactNode;
  className?: string;
}

export interface DataTableProps<T> {
  columns: ColumnDef<T>[];
  data: T[];
  loading?: boolean;
  keyExtractor?: (row: T) => string;
  emptyMessage?: string;
  className?: string;
  error?: boolean;
  errorMessage?: string;
  isLoading?: boolean;
  totalItems?: number;
  page?: number;
  limit?: number;
  onPageChange?: (page: number) => void;
  searchQuery?: string;
  onSearchChange?: (search: string) => void;
  onLimitChange?: (limit: number) => void;
  onRefetch?: () => void;
  refetchIntervalSeconds?: number;
  placeholderText?: string;
  emptyStateText?: string;
  emptyStateIcon?: string | React.ReactNode;
  hidePagination?: boolean;
  onRowClick?: (row: T) => void;
  filters?: React.ReactNode;
  headerActions?: React.ReactNode;
  renderSubComponent?: (row: T) => React.ReactNode;
  expandable?: boolean;
  title?: string;
  description?: string;
  hasActiveFilters?: boolean;
  onClearFilters?: () => void;
}

export function DataTable<T>({
  columns,
  data = [],
  loading,
  keyExtractor,
  emptyMessage = 'No records found.',
  className,
  error,
  errorMessage,
  isLoading: newIsLoading,
  totalItems = data.length,
  page = 1,
  limit = 10,
  onPageChange,
  onLimitChange,
  searchQuery = '',
  onSearchChange,
  onRefetch,
  refetchIntervalSeconds = 15,
  placeholderText = 'Search...',
  emptyStateText,
  emptyStateIcon = '📋',
  hidePagination: newHidePagination,
  onRowClick,
  filters,
  headerActions,
  renderSubComponent,
  expandable = false,
  title,
  description,
  hasActiveFilters = false,
  onClearFilters,
}: DataTableProps<T>) {
  const finalIsLoading = newIsLoading ?? loading;
  const finalEmptyText = emptyStateText ?? emptyMessage;
  const finalHidePagination = newHidePagination ?? !onPageChange;

  const [localSearch, setLocalSearch] = useState(searchQuery);
  const [countdown, setCountdown] = useState(0);
  const [expandedRows, setExpandedRows] = useState<Set<string | number>>(new Set());
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setLocalSearch(searchQuery);
  }, [searchQuery]);

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = setInterval(() => setCountdown((prev) => prev - 1), 1000);
    return () => clearInterval(timer);
  }, [countdown]);

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setLocalSearch(val);
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    debounceTimerRef.current = setTimeout(() => {
      onSearchChange?.(val);
      onPageChange?.(1);
    }, 350);
  };

  const handleManualRefetch = () => {
    onRefetch?.();
    setCountdown(refetchIntervalSeconds);
  };

  const toggleRow = (e: React.MouseEvent, key: string | number) => {
    e.stopPropagation();
    setExpandedRows((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const totalPages = Math.max(1, Math.ceil(totalItems / limit));

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-red-200 bg-red-50 py-16 text-center">
        <p className="font-medium text-[var(--color-primary)]">
          {errorMessage || 'Failed to load data.'}
        </p>
      </div>
    );
  }

  return (
    <div
      className={cn(
        'w-full overflow-hidden rounded-xl border border-[var(--color-border)] bg-white shadow-sm',
        className,
      )}
    >
      {(title || description || onSearchChange || onRefetch || filters || headerActions) && (
        <div className="flex flex-col items-stretch justify-between gap-4 border-b border-[var(--color-border)] bg-[var(--color-surface)] p-4 md:flex-row md:items-center md:p-5">
          {(title || description) && !onSearchChange && !filters ? (
            <div className="flex w-full items-center justify-between gap-4">
              <div className="min-w-0">
                {title && (
                  <h3 className="font-display text-lg font-black tracking-tight text-[var(--color-ink-strong)]">
                    {title}
                  </h3>
                )}
                {description && (
                  <p className="mt-0.5 text-[11px] text-[var(--color-muted)]">{description}</p>
                )}
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {headerActions}
                {onRefetch && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleManualRefetch}
                    disabled={finalIsLoading || countdown > 0}
                    className="h-9 gap-2 px-2 font-semibold text-[var(--color-muted)] md:px-3"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${finalIsLoading ? 'animate-spin' : ''}`} />
                    <span className="hidden md:inline">
                      {countdown > 0 ? `Refetch (${countdown}s)` : 'Refetch'}
                    </span>
                  </Button>
                )}
              </div>
            </div>
          ) : (
            <div className="flex min-w-0 flex-1 flex-row items-center gap-2 md:gap-4">
              {onSearchChange && (
                <div className="relative min-w-0 flex-1">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--color-muted)]" />
                  <Input
                    className="h-9 w-full pl-9 text-xs"
                    placeholder={placeholderText}
                    value={localSearch}
                    onChange={handleSearchChange}
                  />
                </div>
              )}

              {filters && (
                <div className="hidden flex-wrap items-center gap-2 lg:flex">
                  {filters}
                  {onClearFilters && hasActiveFilters && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={onClearFilters}
                      className="h-9 px-3 text-xs font-medium text-[var(--color-muted)]"
                    >
                      Clear Filters
                    </Button>
                  )}
                </div>
              )}

              <div className="ml-auto flex shrink-0 items-center justify-end gap-2">
                {headerActions}

                {filters && (
                  <div className="lg:hidden">
                    <Sheet>
                      <SheetTrigger>
                        <Button variant="outline" size="icon" className="relative h-9 w-9">
                          <FilterIcon className="h-4 w-4 text-[var(--color-muted)]" />
                          {hasActiveFilters && (
                            <span className="absolute top-1 right-1 h-2 w-2 rounded-full bg-[var(--color-primary)]" />
                          )}
                        </Button>
                      </SheetTrigger>
                      <SheetContent side="bottom">
                        <SheetHeader className="border-b border-[var(--color-border)] bg-[var(--color-surface)]">
                          <SheetTitle>Filters</SheetTitle>
                        </SheetHeader>
                        <div className="flex max-h-[65vh] flex-col gap-4 overflow-y-auto p-4">
                          {filters}
                        </div>
                        <SheetFooter className="flex flex-row items-center gap-2 border-t border-[var(--color-border)]">
                          {onClearFilters && hasActiveFilters && (
                            <Button variant="outline" onClick={onClearFilters} className="flex-1">
                              Clear
                            </Button>
                          )}
                          <SheetClose>
                            <Button className="w-full">Apply</Button>
                          </SheetClose>
                        </SheetFooter>
                      </SheetContent>
                    </Sheet>
                  </div>
                )}

                {onRefetch && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleManualRefetch}
                    disabled={finalIsLoading || countdown > 0}
                    className="h-9 gap-2 px-2 font-semibold text-[var(--color-muted)] md:px-3"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${finalIsLoading ? 'animate-spin' : ''}`} />
                    <span className="hidden md:inline">
                      {countdown > 0 ? `Refetch (${countdown}s)` : 'Refetch'}
                    </span>
                  </Button>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      <div className="relative max-h-[calc(100vh-260px)] w-full overflow-auto">
        <Table className="w-full min-w-[650px]">
          <TableHeader className="sticky top-0 z-10 bg-[#f8f8f8] shadow-sm">
            <TableRow className="hover:bg-transparent">
              {expandable && <TableHead className="w-10 px-2" />}
              {(Array.isArray(columns) ? columns : []).map((col, idx) => {
                const cellKey = col.key || col.id || col.accessorKey?.toString() || idx.toString();
                return (
                  <TableHead key={cellKey} className={col.className}>
                    {col.header}
                  </TableHead>
                );
              })}
            </TableRow>
          </TableHeader>
          <TableBody>
            {finalIsLoading ? (
              Array.from({ length: 5 }).map((_, rowIndex) => (
                <TableRow key={`skeleton-row-${rowIndex}`}>
                  {expandable && (
                    <TableCell className="py-4">
                      <Skeleton className="h-5 w-5" />
                    </TableCell>
                  )}
                  {(Array.isArray(columns) ? columns : []).map((col, colIndex) => (
                    <TableCell key={`skeleton-col-${col?.id || colIndex}`} className={cn('py-4', col.className)}>
                      <Skeleton className="h-5 w-full max-w-[80%]" />
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : data.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={expandable ? columns.length + 1 : columns.length}
                  className="py-16 text-center text-[var(--color-muted)]"
                >
                  <div className="flex flex-col items-center justify-center gap-3">
                    {typeof emptyStateIcon === 'string' ? (
                      <span className="text-3xl">{emptyStateIcon}</span>
                    ) : (
                      emptyStateIcon
                    )}
                    <span className="text-sm font-medium">{finalEmptyText}</span>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              data.map((row, rowIdx) => {
                const rowKey = keyExtractor ? keyExtractor(row) : rowIdx;
                const isExpanded = expandedRows.has(rowKey);
                return (
                  <React.Fragment key={rowKey}>
                    <TableRow
                      className={cn(
                        'hover:bg-[var(--color-surface)]/70',
                        onRowClick && 'cursor-pointer',
                      )}
                      onClick={() => onRowClick?.(row)}
                    >
                      {expandable && (
                        <TableCell className="w-10 px-2 py-3.5 text-center">
                          {renderSubComponent && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className={cn('h-6 w-6 transition-transform', isExpanded && 'rotate-180')}
                              onClick={(e) => toggleRow(e, rowKey)}
                            >
                              <ChevronDown className="h-4 w-4" />
                            </Button>
                          )}
                        </TableCell>
                      )}
                      {columns.map((col, colIdx) => {
                        const cellKey = col.key || col.id || col.accessorKey?.toString() || colIdx.toString();
                        return (
                          <TableCell key={cellKey} className={cn('py-3.5', col.className)}>
                            {col.render
                              ? col.render(row)
                              : col.accessorKey
                                ? String((row as Record<string, unknown>)[col.accessorKey as string] ?? '')
                                : col.key
                                  ? String((row as Record<string, unknown>)[col.key] ?? '')
                                  : null}
                          </TableCell>
                        );
                      })}
                    </TableRow>
                    {renderSubComponent && isExpanded && (
                      <TableRow className="bg-[var(--color-surface)]/50 hover:bg-[var(--color-surface)]/50">
                        <TableCell colSpan={expandable ? columns.length + 1 : columns.length} className="p-0">
                          {renderSubComponent(row)}
                        </TableCell>
                      </TableRow>
                    )}
                  </React.Fragment>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      {!finalHidePagination && (
        <div className="flex flex-col items-center justify-between gap-4 border-t border-[var(--color-border)] bg-[var(--color-surface)] p-4 text-xs md:flex-row">
          <div className="flex flex-wrap items-center gap-4 text-[var(--color-muted)]">
            <div>
              Showing <span className="font-semibold text-[var(--color-ink-strong)]">{data.length}</span> of{' '}
              <span className="font-semibold text-[var(--color-ink-strong)]">{totalItems}</span> entries
            </div>
            {onLimitChange && (
              <div className="flex items-center gap-1.5">
                <span>Page size:</span>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={limit}
                  onChange={(e) => {
                    const val = Math.min(100, Math.max(1, parseInt(e.target.value, 10) || 1));
                    onLimitChange(val);
                    onPageChange?.(1);
                  }}
                  className="w-14 rounded-md border border-[var(--color-border)] bg-white px-2 py-1 text-center text-[var(--color-ink-strong)] outline-none focus:border-[var(--color-ink-strong)]"
                />
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-1.5 text-[var(--color-muted)]">
              <span>Go to page:</span>
              <input
                type="number"
                min={1}
                max={totalPages}
                value={page}
                onChange={(e) => {
                  const val = Math.min(totalPages, Math.max(1, parseInt(e.target.value, 10) || 1));
                  onPageChange?.(val);
                }}
                className="w-14 rounded-md border border-[var(--color-border)] bg-white px-2 py-1 text-center text-[var(--color-ink-strong)] outline-none focus:border-[var(--color-ink-strong)]"
              />
            </div>

            <div className="flex items-center gap-1.5">
              <Button
                variant="outline"
                size="sm"
                onClick={() => onPageChange?.(page - 1)}
                disabled={page <= 1 || finalIsLoading}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <div className="select-none px-3 py-1 font-medium text-[var(--color-muted)]">
                Page <span className="font-bold text-[var(--color-ink-strong)]">{page}</span> of{' '}
                <span className="font-bold text-[var(--color-ink-strong)]">{totalPages}</span>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => onPageChange?.(page + 1)}
                disabled={page >= totalPages || finalIsLoading}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
