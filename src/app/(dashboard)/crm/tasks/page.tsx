'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  Circle,
  Plus,
  Calendar,
  Search,
  List,
  Columns3,
  AlertTriangle,
  Clock,
  CheckSquare,
  Settings2,
} from 'lucide-react';
import { formatDateShort } from '@/lib/format';
import { MetricTile, PageHeader, Panel, StatusBadge, TableSkeleton } from '@/components/ui/EnterprisePrimitives';
import {
  ActiveFilterChips,
  ActiveFilterItem,
  EnterprisePagination,
  PaginationMeta,
  SortableHeader,
} from '@/components/ui/EnterprisePagination';
import { SearchableSelect } from '@/components/ui/SearchableSelect';

interface TaskItem {
  id: string;
  title: string;
  dueDate: string | null;
  priority: 'LOW' | 'MEDIUM' | 'HIGH';
  completed: boolean;
  assignee: { id: string; name: string };
  contact: { id: string; name: string; company: string | null } | null;
  deal: { id: string; title: string } | null;
}

function getDueStatus(dueDate: string | null, completed: boolean): 'OVERDUE' | 'TODAY' | 'UPCOMING' | 'DONE' {
  if (completed) return 'DONE';
  if (!dueDate) return 'UPCOMING';
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const endOfToday = startOfToday + 86400000 - 1;
  const due = new Date(dueDate).getTime();
  if (due < startOfToday) return 'OVERDUE';
  if (due <= endOfToday) return 'TODAY';
  return 'UPCOMING';
}

export default function TasksPage() {
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [team, setTeam] = useState<{ id: string; name: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'TABLE' | 'BOARD'>('TABLE');

  const [filter, setFilter] = useState<'ALL' | 'OPEN' | 'COMPLETED'>('OPEN');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [dueWindow, setDueWindow] = useState('');
  const [assigneeFilter, setAssigneeFilter] = useState('');
  const [search, setSearch] = useState('');

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [meta, setMeta] = useState<PaginationMeta>({ page: 1, pageSize: 10, total: 0, totalPages: 1 });
  const [sortBy, setSortBy] = useState('dueDate');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');

  const loadTasks = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (filter === 'OPEN') params.set('completed', 'false');
    if (filter === 'COMPLETED') params.set('completed', 'true');
    if (priorityFilter) params.set('priority', priorityFilter);
    if (dueWindow) params.set('dueWindow', dueWindow);
    if (assigneeFilter) params.set('assigneeId', assigneeFilter);
    if (search.trim()) params.set('search', search.trim());
    params.set('page', String(viewMode === 'BOARD' ? 1 : page));
    params.set('pageSize', String(viewMode === 'BOARD' ? 100 : pageSize));
    params.set('sortBy', sortBy);
    params.set('sortOrder', sortOrder);

    const [tRes, uRes] = await Promise.all([
      fetch(`/api/crm/tasks?${params.toString()}`),
      fetch('/api/admin/users'),
    ]);
    if (tRes.ok) {
      const data = await tRes.json();
      setTasks(data.tasks);
      if (data.meta) setMeta(data.meta);
    }
    if (uRes.ok) {
      setTeam((await uRes.json()).users || []);
    }
    setLoading(false);
  }, [filter, priorityFilter, dueWindow, assigneeFilter, search, page, pageSize, sortBy, sortOrder, viewMode]);

  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

  async function toggleTask(t: TaskItem) {
    await fetch(`/api/crm/tasks/${t.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ completed: !t.completed }),
    });
    loadTasks();
  }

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
    setFilter('OPEN');
    setPriorityFilter('');
    setDueWindow('');
    setAssigneeFilter('');
    setSearch('');
    setPage(1);
  }

  const activeFilters: ActiveFilterItem[] = [];
  if (search) activeFilters.push({ key: 'search', label: 'Cari', value: search, onRemove: () => { setSearch(''); setPage(1); } });
  if (priorityFilter) activeFilters.push({ key: 'prio', label: 'Prioritas', value: priorityFilter, onRemove: () => { setPriorityFilter(''); setPage(1); } });
  if (dueWindow) activeFilters.push({ key: 'due', label: 'Tenggat', value: dueWindow, onRemove: () => { setDueWindow(''); setPage(1); } });
  if (assigneeFilter) {
    const aName = team.find((u) => u.id === assigneeFilter)?.name || assigneeFilter;
    activeFilters.push({ key: 'assignee', label: 'PIC', value: aName, onRemove: () => { setAssigneeFilter(''); setPage(1); } });
  }

  const overdueCount = tasks.filter((t) => getDueStatus(t.dueDate, t.completed) === 'OVERDUE').length;
  const todayCount = tasks.filter((t) => getDueStatus(t.dueDate, t.completed) === 'TODAY').length;
  const completedCount = tasks.filter((t) => t.completed).length;

  const BOARD_COLUMNS: { key: 'OVERDUE' | 'TODAY' | 'UPCOMING' | 'DONE'; label: string; dot: string }[] = [
    { key: 'OVERDUE', label: 'Terlambat', dot: 'bg-rose-500' },
    { key: 'TODAY', label: 'Hari Ini', dot: 'bg-amber-500' },
    { key: 'UPCOMING', label: 'Mendatang', dot: 'bg-sky-500' },
    { key: 'DONE', label: 'Selesai', dot: 'bg-emerald-500' },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Follow-up Tasks"
        description="Kelola antrean pengingat dan tindak lanjut untuk prospek & deals."
        actions={
          <>
            <div className="flex bg-white border border-zinc-200 rounded-md p-0.5">
              <button
                onClick={() => setViewMode('TABLE')}
                className={`h-7 px-2.5 rounded text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                  viewMode === 'TABLE' ? 'bg-zinc-100 text-zinc-950' : 'text-zinc-500 hover:text-zinc-900'
                }`}
              >
                <List className="w-3.5 h-3.5" /> Table
              </button>
              <button
                onClick={() => setViewMode('BOARD')}
                className={`h-7 px-2.5 rounded text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                  viewMode === 'BOARD' ? 'bg-zinc-100 text-zinc-950' : 'text-zinc-500 hover:text-zinc-900'
                }`}
              >
                <Columns3 className="w-3.5 h-3.5" /> Board
              </button>
            </div>
            <Link
              href="/crm/tasks/new"
              className="h-8 px-3 rounded-md bg-indigo-600 hover:bg-indigo-700 text-xs font-medium text-white inline-flex items-center gap-1.5 transition"
            >
              <Plus className="w-3.5 h-3.5" />
              Buat Task
            </Link>
          </>
        }
      />

      {/* 4 KPI Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <MetricTile label="Total Tasks (Filter)" value={meta.total} icon={<CheckSquare className="w-4 h-4" />} />
        <MetricTile
          label="Terlambat (Overdue)"
          value={overdueCount}
          delta={overdueCount > 0 ? 'Perlu tindakan' : 'Aman'}
          deltaTone={overdueCount > 0 ? 'negative' : 'positive'}
          icon={<AlertTriangle className="w-4 h-4" />}
        />
        <MetricTile label="Jatuh Tempo Hari Ini" value={todayCount} icon={<Clock className="w-4 h-4" />} />
        <MetricTile label="Selesai" value={completedCount} deltaTone="positive" icon={<CheckCircle2 className="w-4 h-4" />} />
      </div>

      {/* Filter Bar */}
      <div className="space-y-2">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
          <div className="flex bg-white border border-zinc-200 rounded-md p-0.5 w-fit">
            {(['OPEN', 'COMPLETED', 'ALL'] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => { setFilter(tab); setPage(1); }}
                className={`h-7 px-3 text-xs font-medium rounded transition cursor-pointer ${
                  filter === tab ? 'bg-zinc-900 text-white' : 'text-zinc-500 hover:text-zinc-900'
                }`}
              >
                {tab === 'OPEN' ? 'Aktif' : tab === 'COMPLETED' ? 'Selesai' : 'Semua'}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 flex-1 lg:max-w-3xl">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Cari judul task..."
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                className="w-full h-8 bg-white border border-zinc-200 rounded-md pl-8 pr-3 text-[12px] text-zinc-900"
              />
            </div>
            <select
              value={priorityFilter}
              onChange={(e) => { setPriorityFilter(e.target.value); setPage(1); }}
              className="h-8 bg-white border border-zinc-200 rounded-md px-2.5 text-[12px] text-zinc-700"
            >
              <option value="">Semua Prioritas</option>
              <option value="HIGH">High Priority</option>
              <option value="MEDIUM">Medium Priority</option>
              <option value="LOW">Low Priority</option>
            </select>
            <select
              value={dueWindow}
              onChange={(e) => { setDueWindow(e.target.value); setPage(1); }}
              className="h-8 bg-white border border-zinc-200 rounded-md px-2.5 text-[12px] text-zinc-700"
            >
              <option value="">Semua Tenggat</option>
              <option value="OVERDUE">Terlambat</option>
              <option value="TODAY">Hari Ini</option>
              <option value="UPCOMING">Mendatang</option>
            </select>
            <SearchableSelect
              compact
              options={team.map((u) => ({ value: u.id, label: u.name }))}
              value={assigneeFilter}
              onChange={(val) => { setAssigneeFilter(val); setPage(1); }}
              emptyOptionLabel="Semua Assignee"
              searchPlaceholder="Cari assignee..."
            />
          </div>
        </div>
        <ActiveFilterChips filters={activeFilters} onClearAll={resetFilters} />
      </div>

      {/* Content */}
      {loading ? (
        <Panel><TableSkeleton rows={5} /></Panel>
      ) : viewMode === 'TABLE' ? (
        <Panel className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[12px]">
              <thead className="bg-zinc-50 text-zinc-500 border-b border-zinc-200 uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="px-4 py-2.5 w-10"></th>
                  <th className="px-4 py-2.5">
                    <SortableHeader label="Judul Task" field="title" currentSort={sortBy} currentOrder={sortOrder} onSort={handleSort} />
                  </th>
                  <th className="px-4 py-2.5 font-medium">Konteks CRM</th>
                  <th className="px-4 py-2.5">
                    <SortableHeader label="Prioritas" field="priority" currentSort={sortBy} currentOrder={sortOrder} onSort={handleSort} />
                  </th>
                  <th className="px-4 py-2.5">
                    <SortableHeader label="Tenggat" field="dueDate" currentSort={sortBy} currentOrder={sortOrder} onSort={handleSort} />
                  </th>
                  <th className="px-4 py-2.5 font-medium">Assignee</th>
                  <th className="px-4 py-2.5 font-medium text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {tasks.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-xs text-zinc-400">
                      Tidak ada task yang sesuai filter.
                    </td>
                  </tr>
                ) : (
                  tasks.map((t) => {
                    const dueState = getDueStatus(t.dueDate, t.completed);
                    return (
                      <tr key={t.id} className="hover:bg-zinc-50/80 transition">
                        <td className="px-4 py-2.5">
                          <button onClick={() => toggleTask(t)} className="cursor-pointer flex items-center">
                            {t.completed ? (
                              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                            ) : (
                              <Circle className="w-4 h-4 text-zinc-300 hover:text-indigo-600" />
                            )}
                          </button>
                        </td>
                        <td className="px-4 py-2.5">
                          <Link
                            href={`/crm/tasks/${t.id}`}
                            className={`font-medium hover:text-indigo-600 transition ${
                              t.completed ? 'line-through text-zinc-400' : 'text-zinc-900'
                            }`}
                          >
                            {t.title}
                          </Link>
                        </td>
                        <td className="px-4 py-2.5 text-[11px] text-zinc-500">
                          {t.contact ? t.contact.name : ''}
                          {t.contact && t.deal ? ' · ' : ''}
                          {t.deal ? t.deal.title : ''}
                          {!t.contact && !t.deal && '—'}
                        </td>
                        <td className="px-4 py-2.5">
                          <StatusBadge
                            label={t.priority}
                            tone={t.priority === 'HIGH' ? 'danger' : t.priority === 'MEDIUM' ? 'warning' : 'neutral'}
                          />
                        </td>
                        <td className="px-4 py-2.5 font-mono text-[11px] tabular-nums">
                          <span
                            className={
                              dueState === 'OVERDUE'
                                ? 'text-rose-600 font-semibold'
                                : dueState === 'TODAY'
                                ? 'text-amber-600 font-semibold'
                                : 'text-zinc-500'
                            }
                          >
                            {formatDateShort(t.dueDate)}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-zinc-600">{t.assignee.name}</td>
                        <td className="px-4 py-2.5 text-right">
                          <Link
                            href={`/crm/tasks/${t.id}`}
                            className="p-1.5 rounded hover:bg-zinc-100 text-zinc-400 hover:text-zinc-900 inline-flex"
                            title="Kelola task"
                          >
                            <Settings2 className="w-3.5 h-3.5" />
                          </Link>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
          <EnterprisePagination
            meta={meta}
            onPageChange={(nextPage) => setPage(nextPage)}
            onPageSizeChange={(nextSize) => { setPageSize(nextSize); setPage(1); }}
          />
        </Panel>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5 items-start">
          {BOARD_COLUMNS.map((col) => {
            const colTasks = tasks.filter((t) => getDueStatus(t.dueDate, t.completed) === col.key);
            return (
              <div
                key={col.key}
                className="bg-zinc-100/70 border border-zinc-200/80 rounded-lg p-2.5 min-h-[380px] flex flex-col gap-2.5"
              >
                <div className="px-1 py-1 border-b border-zinc-200 flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <span className={`w-2 h-2 rounded-full ${col.dot}`} />
                    <span className="text-[11px] font-semibold text-zinc-800">{col.label}</span>
                  </div>
                  <span className="text-[10px] font-mono text-zinc-500">{colTasks.length}</span>
                </div>

                <div className="space-y-2">
                  {colTasks.map((t) => (
                    <div
                      key={t.id}
                      className="bg-white border border-zinc-200 hover:border-zinc-300 rounded-md p-3 space-y-2 shadow-2xs"
                    >
                      <div className="flex items-start gap-2">
                        <button onClick={() => toggleTask(t)} className="mt-0.5 cursor-pointer shrink-0">
                          {t.completed ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                          ) : (
                            <Circle className="w-4 h-4 text-zinc-300 hover:text-indigo-600" />
                          )}
                        </button>
                        <Link
                          href={`/crm/tasks/${t.id}`}
                          className={`text-[12px] font-medium leading-snug hover:text-indigo-600 ${
                            t.completed ? 'line-through text-zinc-400' : 'text-zinc-900'
                          }`}
                        >
                          {t.title}
                        </Link>
                      </div>
                      {(t.contact || t.deal) && (
                        <div className="text-[11px] text-zinc-500 truncate pl-6">
                          {t.contact?.name || t.deal?.title}
                        </div>
                      )}
                      <div className="flex items-center justify-between pt-1.5 border-t border-zinc-100 text-[10px]">
                        <StatusBadge
                          label={t.priority}
                          tone={t.priority === 'HIGH' ? 'danger' : t.priority === 'MEDIUM' ? 'warning' : 'neutral'}
                        />
                        <span className="font-mono text-zinc-500 inline-flex items-center gap-1">
                          <Calendar className="w-3 h-3" /> {formatDateShort(t.dueDate)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
