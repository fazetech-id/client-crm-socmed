'use client';

import { useCallback, useEffect, useState } from 'react';
import { Download, Search, ShieldCheck } from 'lucide-react';
import {
  PageHeader,
  Panel,
  PanelHeader,
  StatusBadge,
  TableSkeleton,
} from '@/components/ui/EnterprisePrimitives';
import { EnterprisePagination, PaginationMeta } from '@/components/ui/EnterprisePagination';
import { downloadCsv } from '@/lib/csv-export';
import { formatDateShort } from '@/lib/format';

interface AuditLogItem {
  id: string;
  userId: string | null;
  userName: string;
  action: string;
  entityType: string;
  entityId: string | null;
  summary: string;
  createdAt: string;
}

const ACTION_TONE: Record<string, 'success' | 'info' | 'danger' | 'warning' | 'neutral'> = {
  CREATE: 'success',
  UPDATE: 'info',
  DELETE: 'danger',
  EXPORT: 'warning',
  LOGIN: 'neutral',
};

export default function AuditTrailPage() {
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [entityType, setEntityType] = useState('ALL');
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    pageSize: 15,
    total: 0,
    totalPages: 1,
  });

  const fetchLogs = useCallback(
    async (page = 1, pageSize = pagination.pageSize) => {
      setLoading(true);
      try {
        const params = new URLSearchParams({
          page: String(page),
          pageSize: String(pageSize),
          entityType,
        });
        if (search.trim()) params.set('search', search.trim());

        const res = await fetch(`/api/audit-logs?${params.toString()}`);
        if (res.ok) {
          const json = await res.json();
          setLogs(json.data || []);
          if (json.pagination) setPagination(json.pagination);
        }
      } finally {
        setLoading(false);
      }
    },
    [entityType, pagination.pageSize, search]
  );

  useEffect(() => {
    fetchLogs(1);
  }, [fetchLogs]);

  const handleExport = () => {
    downloadCsv(
      `audit-trail-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Waktu', 'User', 'Aksi', 'Entitas', 'Ringkasan'],
      logs.map((l) => [
        formatDateShort(l.createdAt),
        l.userName,
        l.action,
        l.entityType,
        l.summary,
      ])
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Audit Trail & Keamanan"
        description="Rekam jejak aktivitas sensitif pengguna untuk kepatuhan dan keamanan operasional CRM."
        actions={
          <button
            type="button"
            onClick={handleExport}
            disabled={logs.length === 0}
            className="inline-flex items-center gap-2 rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-700 shadow-xs transition hover:bg-zinc-50 disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
        }
      />

      <Panel>
        <PanelHeader
          title="Log Aktivitas Sistem"
          subtitle="Mencatat perubahan konfigurasi, broadcast, template, dan status kepatuhan kontak."
          right={
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari user / aktivitas..."
                  className="h-8 rounded-lg border border-zinc-200 bg-white pr-3 pl-8 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <select
                value={entityType}
                onChange={(e) => setEntityType(e.target.value)}
                className="h-8 rounded-lg border border-zinc-200 bg-white px-2.5 text-xs text-zinc-700 focus:border-indigo-500 focus:outline-none"
              >
                <option value="ALL">Semua Entitas</option>
                <option value="WABA_BROADCAST">WABA_BROADCAST</option>
                <option value="WABA_TEMPLATE">WABA_TEMPLATE</option>
                <option value="WABA_CONFIG">WABA_CONFIG</option>
                <option value="WABA_OPT_IN">WABA_OPT_IN</option>
              </select>
            </div>
          }
        />

        {loading ? (
          <div className="p-4">
            <TableSkeleton rows={6} />
          </div>
        ) : logs.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-14 text-center">
            <ShieldCheck className="mb-2 h-8 w-8 text-zinc-300" />
            <p className="text-sm font-medium text-zinc-800">Belum ada catatan audit</p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-y border-zinc-200 bg-zinc-50/70 text-[11px] font-semibold tracking-wider text-zinc-500 uppercase">
                  <tr>
                    <th className="px-4 py-3">Waktu</th>
                    <th className="px-4 py-3">Pengguna</th>
                    <th className="px-4 py-3">Aksi</th>
                    <th className="px-4 py-3">Entitas</th>
                    <th className="px-4 py-3">Ringkasan Aktivitas</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {logs.map((log) => (
                    <tr key={log.id} className="hover:bg-zinc-50/70">
                      <td className="px-4 py-3 text-zinc-500 tabular-nums">
                        {formatDateShort(log.createdAt)}
                      </td>
                      <td className="px-4 py-3 font-semibold text-zinc-900">{log.userName}</td>
                      <td className="px-4 py-3">
                        <StatusBadge
                          label={log.action}
                          tone={ACTION_TONE[log.action] || 'neutral'}
                        />
                      </td>
                      <td className="px-4 py-3">
                        <code className="rounded bg-zinc-100 px-1.5 py-0.5 text-[11px] text-zinc-700">
                          {log.entityType}
                        </code>
                      </td>
                      <td className="px-4 py-3 text-zinc-700">{log.summary}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="border-t border-zinc-200 px-4 py-3">
              <EnterprisePagination
                meta={pagination}
                onPageChange={(nextPage) => fetchLogs(nextPage)}
                onPageSizeChange={(nextSize) => fetchLogs(1, nextSize)}
              />
            </div>
          </>
        )}
      </Panel>
    </div>
  );
}
