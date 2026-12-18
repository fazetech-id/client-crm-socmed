'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search, X } from 'lucide-react';

export interface SelectOption {
  value: string;
  label: string;
  sublabel?: string;
}

export function SearchableSelect({
  options,
  value,
  onChange,
  placeholder = 'Pilih opsi...',
  searchPlaceholder = 'Ketik untuk mencari...',
  emptyOptionLabel,
  maxVisible = 50,
  required = false,
  compact = false,
}: {
  options: SelectOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyOptionLabel?: string;
  maxVisible?: number;
  required?: boolean;
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const selected = useMemo(
    () => options.find((o) => o.value === value) || null,
    [options, value]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (o) =>
        o.label.toLowerCase().includes(q) ||
        (o.sublabel && o.sublabel.toLowerCase().includes(q))
    );
  }, [options, query]);

  const visibleOptions = filtered.slice(0, maxVisible);
  const hasMore = filtered.length > maxVisible;

  const heightClass = compact ? 'h-8 text-[12px]' : 'h-9 text-[13px]';

  return (
    <div ref={containerRef} className="relative w-full">
      {/* Hidden native input for HTML5 required validation */}
      {required && (
        <input
          tabIndex={-1}
          required
          value={value}
          onChange={() => {}}
          className="sr-only"
          aria-hidden="true"
        />
      )}

      <button
        type="button"
        onClick={() => {
          setOpen((prev) => !prev);
          setQuery('');
        }}
        className={`w-full ${heightClass} bg-white border border-zinc-200 hover:border-zinc-300 rounded-md px-3 flex items-center justify-between gap-2 text-left transition cursor-pointer ${
          open ? 'border-indigo-500 ring-1 ring-indigo-500/20' : ''
        }`}
      >
        <span className={`truncate ${selected ? 'text-zinc-900' : 'text-zinc-400'}`}>
          {selected ? selected.label : emptyOptionLabel || placeholder}
        </span>

        <span className="flex items-center gap-1 shrink-0">
          {value && emptyOptionLabel && (
            <span
              role="button"
              tabIndex={-1}
              onClick={(e) => {
                e.stopPropagation();
                onChange('');
              }}
              className="p-0.5 rounded hover:bg-zinc-100 text-zinc-400 hover:text-zinc-700"
              title="Reset pilihan"
            >
              <X className="w-3 h-3" />
            </span>
          )}
          <ChevronDown className="w-3.5 h-3.5 text-zinc-400" />
        </span>
      </button>

      {open && (
        <div className="absolute left-0 right-0 mt-1 z-50 bg-white border border-zinc-200 rounded-lg shadow-lg overflow-hidden">
          <div className="p-2 border-b border-zinc-100 flex items-center gap-2 bg-zinc-50/70">
            <Search className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
            <input
              autoFocus
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={searchPlaceholder}
              className="w-full bg-transparent text-[12px] text-zinc-900 placeholder:text-zinc-400 focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="text-zinc-400 hover:text-zinc-700 cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          <div className="max-h-56 overflow-y-auto py-1">
            {emptyOptionLabel && !query && (
              <button
                type="button"
                onClick={() => {
                  onChange('');
                  setOpen(false);
                }}
                className={`w-full px-3 py-1.5 text-left text-[12px] flex items-center justify-between hover:bg-zinc-50 cursor-pointer ${
                  value === '' ? 'bg-indigo-50/60 text-indigo-700 font-medium' : 'text-zinc-500'
                }`}
              >
                <span>{emptyOptionLabel}</span>
                {value === '' && <Check className="w-3.5 h-3.5 text-indigo-600" />}
              </button>
            )}

            {visibleOptions.length === 0 ? (
              <div className="px-3 py-4 text-center text-[11px] text-zinc-400">
                Tidak ada hasil untuk &ldquo;{query}&rdquo;
              </div>
            ) : (
              visibleOptions.map((opt) => {
                const isSelected = opt.value === value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      onChange(opt.value);
                      setOpen(false);
                    }}
                    className={`w-full px-3 py-1.5 text-left text-[12px] flex items-center justify-between gap-2 hover:bg-zinc-50 transition cursor-pointer ${
                      isSelected ? 'bg-indigo-50/60 text-indigo-950 font-medium' : 'text-zinc-800'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="truncate">{opt.label}</div>
                      {opt.sublabel && (
                        <div className="text-[10px] text-zinc-400 truncate">{opt.sublabel}</div>
                      )}
                    </div>
                    {isSelected && <Check className="w-3.5 h-3.5 text-indigo-600 shrink-0" />}
                  </button>
                );
              })
            )}
          </div>

          {hasMore && (
            <div className="px-3 py-1.5 border-t border-zinc-100 bg-zinc-50 text-[10px] text-zinc-500">
              Menampilkan {maxVisible} dari {filtered.length} hasil — ketik untuk mempersempit.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
