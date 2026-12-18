'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { Plus, GripVertical, Kanban, Table2, Search, Briefcase, TrendingUp, Trophy, Target, Settings2 } from 'lucide-react';
import { formatCompactNumber, formatIDR } from '@/lib/format';
import { MetricTile, PageHeader, Panel, StatusBadge } from '@/components/ui/EnterprisePrimitives';
import {
  ActiveFilterChips,
  ActiveFilterItem,
  EnterprisePagination,
  SortableHeader,
} from '@/components/ui/EnterprisePagination';
import { SearchableSelect } from '@/components/ui/SearchableSelect';

type DealStage = 'NEW' | 'QUALIFIED' | 'PROPOSAL' | 'NEGOTIATION' | 'WON' | 'LOST';

interface Deal {
  id: string;
  title: string;
  value: number;
  stage: DealStage;
  probability: number;
  contact: { id: string; name: string; company: string | null; source: string };
  owner: { id: string; name: string };
}

const STAGES: { key: DealStage; label: string; dot: string }[] = [
  { key: 'NEW', label: 'New', dot: 'bg-sky-500' },
  { key: 'QUALIFIED', label: 'Qualified', dot: 'bg-indigo-500' },
  { key: 'PROPOSAL', label: 'Proposal', dot: 'bg-amber-500' },
  { key: 'NEGOTIATION', label: 'Negotiation', dot: 'bg-purple-500' },
  { key: 'WON', label: 'Won', dot: 'bg-emerald-500' },
  { key: 'LOST', label: 'Lost', dot: 'bg-rose-500' },
];

export default function DealsKanbanPage() {
  const [deals, setDeals] = useState<Deal[]>([]);
  const [team, setTeam] = useState<{ id: string; name: string }[]>([]);
  const [draggedDealId, setDraggedDealId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'KANBAN' | 'TABLE'>('KANBAN');

  // Filters & Pagination
  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState('');
  const [sourceFilter, setSourceFilter] = useState('');
  const [ownerFilter, setOwnerFilter] = useState('');
  const [minValue, setMinValue] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [sortBy, setSortBy] = useState<'title' | 'value' | 'probability'>('value');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  const loadData = useCallback(async () => {
    const [dRes, uRes] = await Promise.all([
      fetch('/api/crm/deals'),
      fetch('/api/admin/users'),
    ]);
    if (dRes.ok) {
      const data = await dRes.json();
      setDeals(data.deals);
    }
    if (uRes.ok) {
      setTeam((await uRes.json()).users || []);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function moveDeal(dealId: string, targetStage: DealStage) {
    setDeals((prev) => prev.map((d) => (d.id === dealId ? { ...d, stage: targetStage } : d)));
    await fetch(`/api/crm/deals/${dealId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ stage: targetStage }),
    });
  }

  function handleSort(field: string) {
    const f = field as 'title' | 'value' | 'probability';
    if (sortBy === f) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(f);
      setSortOrder('desc');
    }
    setPage(1);
  }

  const filteredDeals = deals
    .filter((d) => {
      const q = search.trim().toLowerCase();
      const matchSearch =
        !q ||
        d.title.toLowerCase().includes(q) ||
        d.contact.name.toLowerCase().includes(q) ||
        (d.contact.company || '').toLowerCase().includes(q);
      const matchStage = !stageFilter || d.stage === stageFilter;
      const matchSource = !sourceFilter || d.contact.source === sourceFilter;
      const matchOwner = !ownerFilter || d.owner.id === ownerFilter;
      const matchMin = !minValue || d.value >= Number(minValue);
      return matchSearch && matchStage && matchSource && matchOwner && matchMin;
    })
    .sort((a, b) => {
      const dir = sortOrder === 'asc' ? 1 : -1;
      if (sortBy === 'title') return a.title.localeCompare(b.title) * dir;
      if (sortBy === 'probability') return (a.probability - b.probability) * dir;
      return (a.value - b.value) * dir;
    });

  const totalPages = Math.max(Math.ceil(filteredDeals.length / pageSize), 1);
  const paginatedDeals = filteredDeals.slice((page - 1) * pageSize, page * pageSize);

  const activeDeals = filteredDeals.filter((d) => d.stage !== 'WON' && d.stage !== 'LOST');
  const activePipelineValue = activeDeals.reduce((sum, d) => sum + d.value, 0);
  const weightedForecast = activeDeals.reduce((sum, d) => sum + d.value * (d.probability / 100), 0);
  const wonDeals = filteredDeals.filter((d) => d.stage === 'WON');
  const wonValue = wonDeals.reduce((sum, d) => sum + d.value, 0);
  const closedCount = wonDeals.length + filteredDeals.filter((d) => d.stage === 'LOST').length;
  const winRate = closedCount > 0 ? Math.round((wonDeals.length / closedCount) * 100) : 0;

  const uniqueSources = Array.from(new Set(deals.map((d) => d.contact.source)));

  const activeFilters: ActiveFilterItem[] = [];
  if (search) activeFilters.push({ key: 'search', label: 'Cari', value: search, onRemove: () => { setSearch(''); setPage(1); } });
  if (stageFilter) activeFilters.push({ key: 'stage', label: 'Stage', value: stageFilter, onRemove: () => { setStageFilter(''); setPage(1); } });
  if (sourceFilter) activeFilters.push({ key: 'source', label: 'Sumber', value: sourceFilter, onRemove: () => { setSourceFilter(''); setPage(1); } });
  if (ownerFilter) {
    const oName = team.find((u) => u.id === ownerFilter)?.name || ownerFilter;
    activeFilters.push({ key: 'owner', label: 'Owner', value: oName, onRemove: () => { setOwnerFilter(''); setPage(1); } });
  }
  if (minValue) activeFilters.push({ key: 'min', label: 'Min Nilai', value: formatCompactNumber(Number(minValue)), onRemove: () => { setMinValue(''); setPage(1); } });

  return (
    <div className="space-y-5">
      <PageHeader
        title="Sales Pipeline"
        description={`Menampilkan ${filteredDeals.length} peluang transaksi lintas stage pipeline.`}
        actions={
          <>
            <div className="flex bg-white border border-zinc-200 rounded-md p-0.5">
              <button
                onClick={() => setViewMode('KANBAN')}
                className={`h-7 px-2.5 rounded text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition ${
                  viewMode === 'KANBAN' ? 'bg-zinc-100 text-zinc-950' : 'text-zinc-500 hover:text-zinc-900'
                }`}
              >
                <Kanban className="w-3.5 h-3.5" /> Board
              </button>
              <button
                onClick={() => setViewMode('TABLE')}
                className={`h-7 px-2.5 rounded text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition ${
                  viewMode === 'TABLE' ? 'bg-zinc-100 text-zinc-950' : 'text-zinc-500 hover:text-zinc-900'
                }`}
              >
                <Table2 className="w-3.5 h-3.5" /> Table
              </button>
            </div>
            <Link
              href="/crm/deals/new"
              className="h-8 px-3 rounded-md bg-indigo-600 hover:bg-indigo-700 text-xs font-medium text-white inline-flex items-center gap-1.5 transition"
            >
              <Plus className="w-3.5 h-3.5" />
              Deal Baru
            </Link>
          </>
        }
      />

      {/* 4 Forecast KPI MetricTiles */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <MetricTile
          label="Active Pipeline"
          value={formatIDR(activePipelineValue)}
          delta={`${activeDeals.length} deals`}
          icon={<Briefcase className="w-4 h-4" />}
        />
        <MetricTile
          label="Weighted Forecast"
          value={formatIDR(weightedForecast)}
          subtext="Berdasarkan probabilitas tiap stage"
          icon={<TrendingUp className="w-4 h-4" />}
        />
        <MetricTile
          label="Closed Won"
          value={formatIDR(wonValue)}
          delta={`${wonDeals.length} won`}
          deltaTone="positive"
          icon={<Trophy className="w-4 h-4" />}
        />
        <MetricTile
          label="Win Rate"
          value={`${winRate}%`}
          subtext={`Dari ${closedCount} deals selesai`}
          icon={<Target className="w-4 h-4" />}
        />
      </div>

      {/* Filter Bar */}
      <div className="space-y-2">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Cari deal, kontak, perusahaan..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              className="w-full h-8 bg-white border border-zinc-200 rounded-md pl-8 pr-3 text-[12px] text-zinc-900"
            />
          </div>
          <select
            value={stageFilter}
            onChange={(e) => { setStageFilter(e.target.value); setPage(1); }}
            className="h-8 bg-white border border-zinc-200 rounded-md px-2.5 text-[12px] text-zinc-700"
          >
            <option value="">Semua Stage</option>
            {STAGES.map((s) => (
              <option key={s.key} value={s.key}>{s.label}</option>
            ))}
          </select>
          <select
            value={sourceFilter}
            onChange={(e) => { setSourceFilter(e.target.value); setPage(1); }}
            className="h-8 bg-white border border-zinc-200 rounded-md px-2.5 text-[12px] text-zinc-700"
          >
            <option value="">Semua Sumber Lead</option>
            {uniqueSources.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <SearchableSelect
            compact
            options={team.map((u) => ({ value: u.id, label: u.name }))}
            value={ownerFilter}
            onChange={(val) => { setOwnerFilter(val); setPage(1); }}
            emptyOptionLabel="Semua Owner"
            searchPlaceholder="Cari owner..."
          />
          <input
            type="number"
            min={0}
            placeholder="Min Nilai Deal (IDR)"
            value={minValue}
            onChange={(e) => { setMinValue(e.target.value); setPage(1); }}
            className="h-8 bg-white border border-zinc-200 rounded-md px-2.5 text-[12px] text-zinc-900 font-mono"
          />
        </div>
        <ActiveFilterChips
          filters={activeFilters}
          onClearAll={() => {
            setSearch('');
            setStageFilter('');
            setSourceFilter('');
            setOwnerFilter('');
            setMinValue('');
            setPage(1);
          }}
        />
      </div>

      {viewMode === 'KANBAN' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-6 gap-3 items-start">
          {STAGES.map((stage) => {
            const stageDeals = filteredDeals.filter((d) => d.stage === stage.key);
            const stageTotal = stageDeals.reduce((sum, d) => sum + d.value, 0);

            return (
              <div
                key={stage.key}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (draggedDealId) {
                    moveDeal(draggedDealId, stage.key);
                    setDraggedDealId(null);
                  }
                }}
                className="bg-zinc-100/70 border border-zinc-200/80 rounded-lg p-2.5 min-h-[420px] flex flex-col gap-2.5"
              >
                <div className="px-1 py-1 border-b border-zinc-200 flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <span className={`w-2 h-2 rounded-full ${stage.dot}`} />
                    <span className="text-[11px] font-semibold text-zinc-800">{stage.label}</span>
                    <span className="text-[10px] font-mono text-zinc-500">{stageDeals.length}</span>
                  </div>
                  <span className="text-[10px] font-mono tabular-nums text-zinc-500">
                    {formatCompactNumber(stageTotal)}
                  </span>
                </div>

                <div className="space-y-2 flex-1">
                  {stageDeals.map((deal) => (
                    <div
                      key={deal.id}
                      draggable
                      onDragStart={() => setDraggedDealId(deal.id)}
                      className="bg-white border border-zinc-200 hover:border-zinc-300 rounded-md p-2.5 cursor-grab active:cursor-grabbing space-y-2 transition shadow-2xs"
                    >
                      <div className="flex items-start justify-between gap-1.5">
                        <Link
                          href={`/crm/deals/${deal.id}`}
                          className="text-[12px] font-medium text-zinc-900 hover:text-indigo-600 leading-snug"
                        >
                          {deal.title}
                        </Link>
                        <GripVertical className="w-3.5 h-3.5 text-zinc-300 shrink-0" />
                      </div>
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-mono tabular-nums font-medium text-emerald-600">
                          {formatCompactNumber(deal.value)}
                        </span>
                        <span className="font-mono text-[10px] text-zinc-400">{deal.probability}%</span>
                      </div>
                      <div className="text-[11px] text-zinc-500 truncate">
                        {deal.contact.name} {deal.contact.company ? `· ${deal.contact.company}` : ''}
                      </div>
                      <div className="flex items-center justify-between pt-1.5 border-t border-zinc-100">
                        <span className="text-[10px] font-mono text-zinc-500">{deal.contact.source}</span>
                        <select
                          value={deal.stage}
                          onChange={(e) => moveDeal(deal.id, e.target.value as DealStage)}
                          className="bg-zinc-50 border border-zinc-200 rounded text-[10px] text-zinc-700 px-1 py-0.5"
                        >
                          {STAGES.map((s) => (
                            <option key={s.key} value={s.key}>{s.label}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <Panel className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[12px]">
              <thead className="bg-zinc-50 text-zinc-500 border-b border-zinc-200 uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="px-4 py-2.5">
                    <SortableHeader label="Deal" field="title" currentSort={sortBy} currentOrder={sortOrder} onSort={handleSort} />
                  </th>
                  <th className="px-4 py-2.5 font-medium">Kontak</th>
                  <th className="px-4 py-2.5 font-medium">Owner</th>
                  <th className="px-4 py-2.5 font-medium">Stage</th>
                  <th className="px-4 py-2.5 text-right">
                    <SortableHeader label="Prob" field="probability" currentSort={sortBy} currentOrder={sortOrder} onSort={handleSort} align="right" />
                  </th>
                  <th className="px-4 py-2.5 text-right">
                    <SortableHeader label="Nilai" field="value" currentSort={sortBy} currentOrder={sortOrder} onSort={handleSort} align="right" />
                  </th>
                  <th className="px-4 py-2.5 font-medium text-right">Weighted</th>
                  <th className="px-4 py-2.5 font-medium text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {paginatedDeals.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-10 text-center text-xs text-zinc-400">
                      Tidak ada deal yang sesuai filter.
                    </td>
                  </tr>
                ) : (
                  paginatedDeals.map((d) => (
                    <tr key={d.id} className="hover:bg-zinc-50/80">
                      <td className="px-4 py-2.5 font-medium text-zinc-900">
                        <Link href={`/crm/deals/${d.id}`} className="hover:text-indigo-600 transition">
                          {d.title}
                        </Link>
                      </td>
                      <td className="px-4 py-2.5 text-zinc-600">
                        {d.contact.name} {d.contact.company ? `· ${d.contact.company}` : ''}
                      </td>
                      <td className="px-4 py-2.5 text-zinc-600">{d.owner.name}</td>
                      <td className="px-4 py-2.5">
                        <StatusBadge
                          label={d.stage}
                          tone={d.stage === 'WON' ? 'success' : d.stage === 'LOST' ? 'danger' : 'accent'}
                        />
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums text-zinc-500">{d.probability}%</td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums text-zinc-900">{formatIDR(d.value)}</td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums text-emerald-600 font-medium">
                        {formatIDR(d.value * (d.probability / 100))}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <Link
                          href={`/crm/deals/${d.id}`}
                          className="p-1.5 rounded hover:bg-zinc-100 text-zinc-400 hover:text-zinc-900 inline-flex"
                          title="Kelola deal"
                        >
                          <Settings2 className="w-3.5 h-3.5" />
                        </Link>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <EnterprisePagination
            meta={{ page, pageSize, total: filteredDeals.length, totalPages }}
            onPageChange={(next) => setPage(next)}
            onPageSizeChange={(size) => { setPageSize(size); setPage(1); }}
          />
        </Panel>
      )}
    </div>
  );
}
