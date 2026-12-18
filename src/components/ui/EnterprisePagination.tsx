'use client';

import React, { useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  X,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
} from 'lucide-react';

export interface PaginationMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export function EnterprisePagination({
  meta,
  onPageChange,
  onPageSizeChange,
}: {
  meta: PaginationMeta;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
}) {
  const [jumpInput, setJumpInput] = useState('');
  const { page, pageSize, total, totalPages } = meta;

  const start = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, total);

  function getPageNumbers(): (number | 'ellipsis')[] {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    const pages: (number | 'ellipsis')[] = [1];
    if (page > 3) pages.push('ellipsis');
    const from = Math.max(2, page - 1);
    const to = Math.min(totalPages - 1, page + 1);
    for (let i = from; i <= to; i++) {
      pages.push(i);
    }
    if (page < totalPages - 2) pages.push('ellipsis');
    pages.push(totalPages);
    return pages;
  }

  function handleJump(e: React.FormEvent) {
    e.preventDefault();
    const target = Number(jumpInput);
    if (!Number.isNaN(target) && target >= 1 && target <= totalPages) {
      onPageChange(target);
      setJumpInput('');
    }
  }

  return (
    <div className="px-4 py-2.5 border-t border-zinc-200 bg-zinc-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[11px] text-zinc-600">
      <div className="flex items-center gap-3">
        <span className="tabular-nums">
          Menampilkan <strong className="font-semibold text-zinc-900">{start}–{end}</strong> dari{' '}
          <strong className="font-semibold text-zinc-900">{total}</strong> hasil
        </span>
        <div className="flex items-center gap-1.5">
          <span className="text-zinc-400">|</span>
          <span>Baris:</span>
          <select
            value={pageSize}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
            className="h-7 bg-white border border-zinc-200 rounded px-1.5 text-[11px] text-zinc-800 font-mono"
          >
            {[10, 25, 50, 100].map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex items-center gap-1.5 flex-wrap">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(1)}
          title="Halaman pertama"
          className="h-7 w-7 rounded border border-zinc-200 bg-white flex items-center justify-center text-zinc-600 hover:bg-zinc-100 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
        >
          <ChevronsLeft className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          title="Sebelumnya"
          className="h-7 w-7 rounded border border-zinc-200 bg-white flex items-center justify-center text-zinc-600 hover:bg-zinc-100 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
        </button>

        {getPageNumbers().map((p, idx) =>
          p === 'ellipsis' ? (
            <span key={`el-${idx}`} className="px-1.5 text-zinc-400 font-mono">
              …
            </span>
          ) : (
            <button
              key={p}
              type="button"
              onClick={() => onPageChange(p)}
              className={`h-7 min-w-7 px-2 rounded border text-[11px] font-mono tabular-nums transition cursor-pointer ${
                p === page
                  ? 'bg-indigo-600 border-indigo-600 text-white font-semibold'
                  : 'bg-white border-zinc-200 text-zinc-700 hover:bg-zinc-100'
              }`}
            >
              {p}
            </button>
          )
        )}

        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          title="Berikutnya"
          className="h-7 w-7 rounded border border-zinc-200 bg-white flex items-center justify-center text-zinc-600 hover:bg-zinc-100 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
        >
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange(totalPages)}
          title="Halaman terakhir"
          className="h-7 w-7 rounded border border-zinc-200 bg-white flex items-center justify-center text-zinc-600 hover:bg-zinc-100 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
        >
          <ChevronsRight className="w-3.5 h-3.5" />
        </button>

        {totalPages > 3 && (
          <form onSubmit={handleJump} className="hidden md:flex items-center gap-1 ml-1">
            <input
              type="number"
              min={1}
              max={totalPages}
              placeholder="Hal"
              value={jumpInput}
              onChange={(e) => setJumpInput(e.target.value)}
              className="w-12 h-7 bg-white border border-zinc-200 rounded px-1.5 text-[11px] font-mono text-zinc-800"
            />
          </form>
        )}
      </div>
    </div>
  );
}

export interface ActiveFilterItem {
  key: string;
  label: string;
  value: string;
  onRemove: () => void;
}

export function ActiveFilterChips({
  filters,
  onClearAll,
}: {
  filters: ActiveFilterItem[];
  onClearAll: () => void;
}) {
  if (filters.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="text-[11px] text-zinc-400 mr-1">Filter aktif:</span>
      {filters.map((f) => (
        <span
          key={f.key}
          className="inline-flex items-center gap-1 text-[11px] bg-indigo-50 text-indigo-700 border border-indigo-200 rounded-md px-2 py-0.5"
        >
          <span className="text-indigo-500">{f.label}:</span>
          <span className="font-medium">{f.value}</span>
          <button
            type="button"
            onClick={f.onRemove}
            className="hover:text-indigo-950 cursor-pointer ml-0.5"
          >
            <X className="w-3 h-3" />
          </button>
        </span>
      ))}
      <button
        type="button"
        onClick={onClearAll}
        className="text-[11px] text-zinc-500 hover:text-zinc-900 underline ml-1 cursor-pointer"
      >
        Reset semua
      </button>
    </div>
  );
}

export function SortableHeader({
  label,
  field,
  currentSort,
  currentOrder,
  onSort,
  align = 'left',
}: {
  label: string;
  field: string;
  currentSort: string;
  currentOrder: 'asc' | 'desc';
  onSort: (field: string) => void;
  align?: 'left' | 'right';
}) {
  const active = currentSort === field;
  return (
    <button
      type="button"
      onClick={() => onSort(field)}
      className={`inline-flex items-center gap-1 uppercase text-[10px] tracking-wider font-medium cursor-pointer transition ${
        active ? 'text-zinc-900' : 'text-zinc-500 hover:text-zinc-800'
      } ${align === 'right' ? 'ml-auto' : ''}`}
    >
      <span>{label}</span>
      {!active ? (
        <ArrowUpDown className="w-3 h-3 text-zinc-400" />
      ) : currentOrder === 'asc' ? (
        <ArrowUp className="w-3 h-3 text-indigo-600" />
      ) : (
        <ArrowDown className="w-3 h-3 text-indigo-600" />
      )}
    </button>
  );
}
