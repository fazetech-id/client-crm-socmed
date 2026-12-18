'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import {
  Plus,
  Search,
  Building2,
  Mail,
  Phone,
  ArrowUpRight,
  SlidersHorizontal,
  Users,
  Sparkles,
  UserCheck,
  Target,
} from 'lucide-react';
import { MetricTile, PageHeader, Panel, StatusBadge, TableSkeleton } from '@/components/ui/EnterprisePrimitives';
import {
  ActiveFilterChips,
  ActiveFilterItem,
  EnterprisePagination,
  PaginationMeta,
  SortableHeader,
} from '@/components/ui/EnterprisePagination';
import { SearchableSelect } from '@/components/ui/SearchableSelect';

interface Tag {
  id: string;
  name: string;
  color: string;
}

interface Contact {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  company: string | null;
  status: 'LEAD' | 'PROSPECT' | 'CUSTOMER' | 'CHURNED';
  source: string;
  owner: { id: string; name: string };
  tags: { tag: Tag }[];
  _count: { deals: number; activities: number; tasks: number };
}

const STATUS_TONE: Record<Contact['status'], 'info' | 'warning' | 'success' | 'danger'> = {
  LEAD: 'info',
  PROSPECT: 'warning',
  CUSTOMER: 'success',
  CHURNED: 'danger',
};

const SOURCES = ['INSTAGRAM', 'TIKTOK', 'FACEBOOK', 'YOUTUBE', 'X', 'THREADS', 'WHATSAPP', 'WEBSITE', 'REFERRAL', 'OTHER'];

export default function ContactsPage() {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [tags, setTags] = useState<Tag[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [sourceFilter, setSourceFilter] = useState('');
  const [tagFilter, setTagFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [showAdvanced, setShowAdvanced] = useState(false);

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [meta, setMeta] = useState<PaginationMeta>({ page: 1, pageSize: 10, total: 0, totalPages: 1 });
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  const fetchData = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (search) params.set('search', search);
    if (statusFilter) params.set('status', statusFilter);
    if (sourceFilter) params.set('source', sourceFilter);
    if (tagFilter) params.set('tagId', tagFilter);
    if (dateFrom) params.set('dateFrom', dateFrom);
    if (dateTo) params.set('dateTo', dateTo);
    params.set('page', String(page));
    params.set('pageSize', String(pageSize));
    params.set('sortBy', sortBy);
    params.set('sortOrder', sortOrder);

    const [cRes, tRes] = await Promise.all([
      fetch(`/api/crm/contacts?${params.toString()}`),
      fetch('/api/crm/tags'),
    ]);
    if (cRes.ok) {
      const data = await cRes.json();
      setContacts(data.contacts);
      if (data.meta) setMeta(data.meta);
    }
    if (tRes.ok) {
      const data = await tRes.json();
      setTags(data.tags);
    }
    setLoading(false);
  }, [search, statusFilter, sourceFilter, tagFilter, dateFrom, dateTo, page, pageSize, sortBy, sortOrder]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  function handleSort(field: string) {
    if (sortBy === field) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(field);
      setSortOrder('asc');
    }
    setPage(1);
  }

  function resetFilters() {
    setSearch('');
    setStatusFilter('');
    setSourceFilter('');
    setTagFilter('');
    setDateFrom('');
    setDateTo('');
    setPage(1);
  }

  const activeFilters: ActiveFilterItem[] = [];
  if (search) activeFilters.push({ key: 'search', label: 'Cari', value: search, onRemove: () => { setSearch(''); setPage(1); } });
  if (statusFilter) activeFilters.push({ key: 'status', label: 'Status', value: statusFilter, onRemove: () => { setStatusFilter(''); setPage(1); } });
  if (sourceFilter) activeFilters.push({ key: 'source', label: 'Sumber', value: sourceFilter, onRemove: () => { setSourceFilter(''); setPage(1); } });
  if (tagFilter) {
    const tagName = tags.find((t) => t.id === tagFilter)?.name || tagFilter;
    activeFilters.push({ key: 'tag', label: 'Tag', value: tagName, onRemove: () => { setTagFilter(''); setPage(1); } });
  }
  if (dateFrom) activeFilters.push({ key: 'from', label: 'Dari', value: dateFrom, onRemove: () => { setDateFrom(''); setPage(1); } });
  if (dateTo) activeFilters.push({ key: 'to', label: 'Sampai', value: dateTo, onRemove: () => { setDateTo(''); setPage(1); } });

  const leadsCount = contacts.filter((c) => c.status === 'LEAD').length;
  const prospectsCount = contacts.filter((c) => c.status === 'PROSPECT').length;
  const customersCount = contacts.filter((c) => c.status === 'CUSTOMER').length;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Kontak & Leads"
        description="Direktori pelanggan terpusat dengan filter multi-kriteria, pengurutan kolom, dan paginasi."
        actions={
          <Link
            href="/crm/contacts/new"
            className="h-8 px-3 rounded-md bg-indigo-600 hover:bg-indigo-700 text-xs font-medium text-white inline-flex items-center gap-1.5 transition"
          >
            <Plus className="w-3.5 h-3.5" />
            Kontak Baru
          </Link>
        }
      />

      {/* 4 KPI Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <MetricTile label="Total Kontak (Filter)" value={meta.total} icon={<Users className="w-4 h-4" />} />
        <MetricTile label="Leads (Halaman Ini)" value={leadsCount} icon={<Sparkles className="w-4 h-4" />} />
        <MetricTile label="Prospects" value={prospectsCount} icon={<Target className="w-4 h-4" />} />
        <MetricTile label="Customers" value={customersCount} deltaTone="positive" icon={<UserCheck className="w-4 h-4" />} />
      </div>

      {/* Primary Filter Toolbar */}
      <div className="space-y-2.5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          <div className="relative lg:col-span-2">
            <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Cari nama, email, telepon, perusahaan..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              className="w-full h-8 bg-white border border-zinc-200 rounded-md pl-8 pr-3 text-[12px] text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-indigo-500"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
            className="h-8 bg-white border border-zinc-200 rounded-md px-2.5 text-[12px] text-zinc-700"
          >
            <option value="">Semua Status</option>
            <option value="LEAD">Lead</option>
            <option value="PROSPECT">Prospect</option>
            <option value="CUSTOMER">Customer</option>
            <option value="CHURNED">Churned</option>
          </select>
          <select
            value={sourceFilter}
            onChange={(e) => { setSourceFilter(e.target.value); setPage(1); }}
            className="h-8 bg-white border border-zinc-200 rounded-md px-2.5 text-[12px] text-zinc-700"
          >
            <option value="">Semua Sumber</option>
            {SOURCES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setShowAdvanced(!showAdvanced)}
            className={`h-8 px-3 rounded-md border text-[12px] font-medium inline-flex items-center justify-center gap-1.5 transition cursor-pointer ${
              showAdvanced ? 'bg-zinc-900 border-zinc-900 text-white' : 'bg-white border-zinc-200 text-zinc-700 hover:border-zinc-300'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Filter Lanjutan
          </button>
        </div>

        {/* Collapsible Advanced Filters */}
        {showAdvanced && (
          <div className="bg-white border border-zinc-200 rounded-lg p-3 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[10px] font-medium uppercase tracking-wider text-zinc-500 mb-1">Tag Segmen</label>
              <SearchableSelect
                compact
                options={tags.map((t) => ({ value: t.id, label: t.name }))}
                value={tagFilter}
                onChange={(val) => { setTagFilter(val); setPage(1); }}
                emptyOptionLabel="Semua Tag"
                searchPlaceholder="Cari tag..."
              />
            </div>
            <div>
              <label className="block text-[10px] font-medium uppercase tracking-wider text-zinc-500 mb-1">Dibuat Dari</label>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => { setDateFrom(e.target.value); setPage(1); }}
                className="w-full h-8 bg-zinc-50 border border-zinc-200 rounded-md px-2.5 text-[12px] text-zinc-700"
              />
            </div>
            <div>
              <label className="block text-[10px] font-medium uppercase tracking-wider text-zinc-500 mb-1">Sampai Tanggal</label>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => { setDateTo(e.target.value); setPage(1); }}
                className="w-full h-8 bg-zinc-50 border border-zinc-200 rounded-md px-2.5 text-[12px] text-zinc-700"
              />
            </div>
          </div>
        )}

        <ActiveFilterChips filters={activeFilters} onClearAll={resetFilters} />
      </div>

      {/* Dense Data Grid + Pagination */}
      <Panel className="overflow-hidden">
        {loading ? (
          <TableSkeleton rows={6} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[12px]">
              <thead className="bg-zinc-50 text-zinc-500 border-b border-zinc-200 uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="px-4 py-2.5">
                    <SortableHeader label="Kontak" field="name" currentSort={sortBy} currentOrder={sortOrder} onSort={handleSort} />
                  </th>
                  <th className="px-4 py-2.5">
                    <SortableHeader label="Perusahaan" field="company" currentSort={sortBy} currentOrder={sortOrder} onSort={handleSort} />
                  </th>
                  <th className="px-4 py-2.5">
                    <SortableHeader label="Status" field="status" currentSort={sortBy} currentOrder={sortOrder} onSort={handleSort} />
                  </th>
                  <th className="px-4 py-2.5">
                    <SortableHeader label="Sumber" field="source" currentSort={sortBy} currentOrder={sortOrder} onSort={handleSort} />
                  </th>
                  <th className="px-4 py-2.5 font-medium">Segmen / Tags</th>
                  <th className="px-4 py-2.5 font-medium text-right">Aktivitas</th>
                  <th className="px-4 py-2.5 font-medium text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {contacts.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-xs text-zinc-400">
                      Tidak ada kontak yang sesuai filter.
                    </td>
                  </tr>
                ) : (
                  contacts.map((c) => (
                    <tr key={c.id} className="hover:bg-zinc-50/80 transition-colors group">
                      <td className="px-4 py-2.5">
                        <Link href={`/crm/contacts/${c.id}`} className="font-medium text-zinc-900 hover:text-indigo-600 transition">
                          {c.name}
                        </Link>
                        <div className="flex items-center gap-3 text-[11px] text-zinc-500 mt-0.5">
                          {c.email && (
                            <span className="inline-flex items-center gap-1">
                              <Mail className="w-3 h-3" /> {c.email}
                            </span>
                          )}
                          {c.phone && (
                            <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                              <Phone className="w-3 h-3" /> {c.phone}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-2.5 text-zinc-700">
                        {c.company ? (
                          <span className="inline-flex items-center gap-1.5">
                            <Building2 className="w-3.5 h-3.5 text-zinc-400" />
                            {c.company}
                          </span>
                        ) : (
                          <span className="text-zinc-400">—</span>
                        )}
                      </td>
                      <td className="px-4 py-2.5">
                        <StatusBadge label={c.status} tone={STATUS_TONE[c.status]} />
                      </td>
                      <td className="px-4 py-2.5">
                        <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-zinc-100 border border-zinc-200 text-zinc-700">
                          {c.source}
                        </span>
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="flex flex-wrap gap-1">
                          {c.tags.map(({ tag }) => (
                            <span
                              key={tag.id}
                              className="text-[10px] font-medium px-1.5 py-0.5 rounded border"
                              style={{
                                borderColor: `${tag.color}40`,
                                backgroundColor: `${tag.color}12`,
                                color: tag.color,
                              }}
                            >
                              {tag.name}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono text-[11px] text-zinc-500 tabular-nums">
                        {c._count.deals}d · {c._count.tasks}t
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <Link
                          href={`/crm/contacts/${c.id}`}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-zinc-500 group-hover:text-indigo-600 transition"
                        >
                          Detail <ArrowUpRight className="w-3 h-3" />
                        </Link>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
        <EnterprisePagination
          meta={meta}
          onPageChange={(nextPage) => setPage(nextPage)}
          onPageSizeChange={(nextSize) => {
            setPageSize(nextSize);
            setPage(1);
          }}
        />
      </Panel>
    </div>
  );
}
