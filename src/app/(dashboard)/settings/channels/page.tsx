'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import {
  Plus,
  Search,
  Share2,
  Activity,
  Users,
  Database,
  Settings2,
  Trash2,
  RefreshCw,
  ExternalLink,
  Lock,
  KeyRound,
} from 'lucide-react';
import { SocialPlatform } from '@prisma/client';
import { PLATFORM_META } from '@/lib/social/types';
import { formatCompactNumber, formatDateShort } from '@/lib/format';
import {
  MetricTile,
  PageHeader,
  Panel,
  StatusBadge,
  TableSkeleton,
} from '@/components/ui/EnterprisePrimitives';
import {
  ActiveFilterChips,
  ActiveFilterItem,
  EnterprisePagination,
} from '@/components/ui/EnterprisePagination';

interface SocialChannel {
  id: string;
  platform: SocialPlatform;
  handle: string;
  displayName: string;
  profileUrl: string | null;
  category: string;
  connectionMode: 'MANUAL_CSV' | 'OAUTH_API';
  externalAccountId: string | null;
  syncInterval: 'MANUAL' | 'HOURLY' | 'DAILY';
  accessTokenMasked: string | null;
  configJson?: string | null;
  isConnected: boolean;
  lastSyncedAt: string | null;
  metricsDaily: { followers: number; reach: number }[];
  _count: { posts: number; metricsDaily: number };
}

const PLATFORMS: SocialPlatform[] = [
  'INSTAGRAM',
  'TIKTOK',
  'FACEBOOK',
  'YOUTUBE',
  'X',
  'THREADS',
  'WHATSAPP',
];

export default function SocialChannelsPage() {
  const [channels, setChannels] = useState<SocialChannel[]>([]);
  const [userRole, setUserRole] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [platformFilter, setPlatformFilter] = useState<'ALL' | SocialPlatform>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'CONNECTED' | 'PAUSED'>('ALL');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const loadData = useCallback(async () => {
    setLoading(true);
    const [aRes, meRes] = await Promise.all([
      fetch('/api/social/accounts'),
      fetch('/api/auth/me'),
    ]);
    if (aRes.ok) {
      const data = await aRes.json();
      setChannels(data.accounts);
    }
    if (meRes.ok) {
      const me = await meRes.json();
      setUserRole(me.user.role);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const canEdit = userRole === 'ADMIN' || userRole === 'MARKETING';

  async function toggleStatus(ch: SocialChannel) {
    await fetch(`/api/social/accounts/${ch.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isConnected: !ch.isConnected, syncNow: !ch.isConnected }),
    });
    loadData();
  }

  async function syncChannel(ch: SocialChannel) {
    await fetch(`/api/social/accounts/${ch.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ syncNow: true }),
    });
    loadData();
  }

  async function handleDelete(ch: SocialChannel) {
    if (!confirm(`Putuskan & hapus channel ${ch.displayName} (${ch.handle}) beserta data metriknya?`)) return;
    await fetch(`/api/social/accounts/${ch.id}`, { method: 'DELETE' });
    loadData();
  }

  const filtered = channels.filter((ch) => {
    const matchPlatform = platformFilter === 'ALL' || ch.platform === platformFilter;
    const matchStatus =
      statusFilter === 'ALL' ||
      (statusFilter === 'CONNECTED' && ch.isConnected) ||
      (statusFilter === 'PAUSED' && !ch.isConnected);
    const q = search.trim().toLowerCase();
    const matchSearch =
      !q || ch.displayName.toLowerCase().includes(q) || ch.handle.toLowerCase().includes(q);
    return matchPlatform && matchStatus && matchSearch;
  });

  const totalPages = Math.max(Math.ceil(filtered.length / pageSize), 1);
  const paginatedChannels = filtered.slice((page - 1) * pageSize, page * pageSize);

  const activeFilters: ActiveFilterItem[] = [];
  if (platformFilter !== 'ALL') activeFilters.push({ key: 'platform', label: 'Platform', value: PLATFORM_META[platformFilter].label, onRemove: () => { setPlatformFilter('ALL'); setPage(1); } });
  if (statusFilter !== 'ALL') activeFilters.push({ key: 'status', label: 'Status', value: statusFilter, onRemove: () => { setStatusFilter('ALL'); setPage(1); } });
  if (search) activeFilters.push({ key: 'search', label: 'Cari', value: search, onRemove: () => { setSearch(''); setPage(1); } });

  const activeCount = channels.filter((c) => c.isConnected).length;
  const totalFollowers = channels.reduce((s, c) => s + (c.metricsDaily[0]?.followers ?? 0), 0);
  const totalSnapshots = channels.reduce((s, c) => s + c._count.metricsDaily + c._count.posts, 0);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Channels & Adapters"
        description="Kelola koneksi kanal Social Media & Messaging (WhatsApp Business), kredensial API per platform, dan jadwal sinkronisasi."
        actions={
          canEdit ? (
            <Link
              href="/settings/channels/new"
              className="h-8 px-3 rounded-md bg-indigo-600 hover:bg-indigo-700 text-xs font-medium text-white inline-flex items-center gap-1.5 transition"
            >
              <Plus className="w-3.5 h-3.5" />
              Hubungkan Channel
            </Link>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-[11px] text-zinc-500 bg-white border border-zinc-200 px-2.5 h-8 rounded-md">
              <Lock className="w-3 h-3" /> Read-only (Admin / Marketing)
            </span>
          )
        }
      />

      {/* KPI Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <MetricTile label="Total Channels" value={channels.length} icon={<Share2 className="w-4 h-4" />} />
        <MetricTile
          label="Active Syncing"
          value={activeCount}
          delta={`${channels.length - activeCount} paused`}
          deltaTone={activeCount > 0 ? 'positive' : 'neutral'}
          icon={<Activity className="w-4 h-4" />}
        />
        <MetricTile
          label="Tracked Followers"
          value={formatCompactNumber(totalFollowers)}
          icon={<Users className="w-4 h-4" />}
        />
        <MetricTile
          label="Data Points"
          value={formatCompactNumber(totalSnapshots)}
          subtext="Metrik harian & konten tersimpan"
          icon={<Database className="w-4 h-4" />}
        />
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          <button
            onClick={() => { setPlatformFilter('ALL'); setPage(1); }}
            className={`h-7 px-3 rounded-md text-[11px] font-medium border transition cursor-pointer ${
              platformFilter === 'ALL'
                ? 'bg-zinc-900 border-zinc-900 text-white'
                : 'bg-white border-zinc-200 text-zinc-600 hover:text-zinc-900'
            }`}
          >
            Semua Platform
          </button>
          {PLATFORMS.map((p) => (
            <button
              key={p}
              onClick={() => { setPlatformFilter(p); setPage(1); }}
              className={`h-7 px-3 rounded-md text-[11px] font-medium border transition cursor-pointer ${
                platformFilter === p
                  ? 'bg-zinc-900 border-zinc-900 text-white'
                  : 'bg-white border-zinc-200 text-zinc-600 hover:text-zinc-900'
              }`}
            >
              {PLATFORM_META[p].label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => { setStatusFilter(e.target.value as 'ALL' | 'CONNECTED' | 'PAUSED'); setPage(1); }}
            className="h-8 bg-white border border-zinc-200 rounded-md px-2.5 text-[12px] text-zinc-700"
          >
            <option value="ALL">Semua Status</option>
            <option value="CONNECTED">Connected</option>
            <option value="PAUSED">Paused</option>
          </select>
          <div className="relative w-full sm:w-56">
            <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Cari channel atau handle..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              className="w-full h-8 bg-white border border-zinc-200 rounded-md pl-8 pr-3 text-[12px] text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-indigo-500"
            />
          </div>
        </div>
      </div>

      <ActiveFilterChips
        filters={activeFilters}
        onClearAll={() => {
          setPlatformFilter('ALL');
          setStatusFilter('ALL');
          setSearch('');
          setPage(1);
        }}
      />

      {/* Channels Table */}
      <Panel className="overflow-hidden">
        {loading ? (
          <TableSkeleton rows={6} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[12px]">
              <thead className="bg-zinc-50 text-zinc-500 border-b border-zinc-200 uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Channel</th>
                  <th className="px-4 py-2.5 font-medium">Platform & Tipe</th>
                  <th className="px-4 py-2.5 font-medium">Adapter & Kredensial</th>
                  <th className="px-4 py-2.5 font-medium text-right">Followers</th>
                  <th className="px-4 py-2.5 font-medium">Status</th>
                  <th className="px-4 py-2.5 font-medium">Last Synced</th>
                  <th className="px-4 py-2.5 font-medium text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {paginatedChannels.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-xs text-zinc-400">
                      Tidak ada channel ditemukan.
                    </td>
                  </tr>
                ) : (
                  paginatedChannels.map((ch) => {
                    const meta = PLATFORM_META[ch.platform];
                    const followers = ch.metricsDaily[0]?.followers ?? 0;
                    return (
                      <tr key={ch.id} className="hover:bg-zinc-50/80 transition">
                        <td className="px-4 py-2.5">
                          <div className="font-medium text-zinc-900 flex items-center gap-1.5">
                            <Link href={`/settings/channels/${ch.id}`} className="hover:text-indigo-600 transition">
                              {ch.displayName}
                            </Link>
                            {ch.profileUrl && (
                              <a
                                href={ch.profileUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="text-zinc-400 hover:text-indigo-600"
                              >
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            )}
                          </div>
                          <div className="text-[11px] font-mono text-zinc-500">
                            {ch.handle}
                            {ch.externalAccountId ? ` · ID:${ch.externalAccountId}` : ''}
                          </div>
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="flex items-center gap-1.5">
                            <StatusBadge label={meta.label} tone="neutral" />
                            <StatusBadge
                              label={meta.channelType === 'MESSAGING' ? 'Messaging' : 'Social'}
                              tone={meta.channelType === 'MESSAGING' ? 'success' : 'info'}
                            />
                            <span className="text-[11px] text-zinc-500">{ch.category}</span>
                          </div>
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="text-[11px] font-mono text-zinc-700">
                            Official API
                            <span className="text-zinc-400"> · {ch.syncInterval}</span>
                          </div>
                          {ch.accessTokenMasked && (
                            <div className="text-[10px] font-mono text-zinc-500 flex items-center gap-1 mt-0.5">
                              <KeyRound className="w-2.5 h-2.5" /> Token: {ch.accessTokenMasked}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums text-zinc-900">
                          {meta.channelType === 'MESSAGING' ? '—' : formatCompactNumber(followers)}
                        </td>
                        <td className="px-4 py-2.5">
                          {(() => {
                            let lastError = '';
                            try {
                              if (ch.configJson) {
                                lastError = (JSON.parse(ch.configJson) as { lastError?: string }).lastError || '';
                              }
                            } catch {
                              lastError = '';
                            }
                            return (
                              <div>
                                <button
                                  disabled={!canEdit}
                                  onClick={() => toggleStatus(ch)}
                                  className="cursor-pointer disabled:cursor-default"
                                  title={lastError || undefined}
                                >
                                  <StatusBadge
                                    label={ch.isConnected ? 'Connected' : lastError ? 'Error' : 'Paused'}
                                    tone={ch.isConnected ? 'success' : lastError ? 'danger' : 'warning'}
                                  />
                                </button>
                                {!ch.isConnected && lastError && (
                                  <div className="mt-1 max-w-[200px] truncate text-[10px] text-rose-600" title={lastError}>
                                    {lastError}
                                  </div>
                                )}
                              </div>
                            );
                          })()}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-[11px] text-zinc-500 tabular-nums">
                          {formatDateShort(ch.lastSyncedAt)}
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          {canEdit ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                onClick={() => syncChannel(ch)}
                                title="Sync sekarang"
                                className="p-1.5 rounded hover:bg-zinc-100 text-zinc-400 hover:text-indigo-600 cursor-pointer"
                              >
                                <RefreshCw className="w-3.5 h-3.5" />
                              </button>
                              <Link
                                href={`/settings/channels/${ch.id}`}
                                title="Konfigurasi channel"
                                className="p-1.5 rounded hover:bg-zinc-100 text-zinc-400 hover:text-zinc-900"
                              >
                                <Settings2 className="w-3.5 h-3.5" />
                              </Link>
                              <button
                                onClick={() => handleDelete(ch)}
                                title="Hapus channel"
                                className="p-1.5 rounded hover:bg-rose-50 text-zinc-400 hover:text-rose-600 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <span className="text-[11px] text-zinc-400">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}
        <EnterprisePagination
          meta={{ page, pageSize, total: filtered.length, totalPages }}
          onPageChange={(p) => setPage(p)}
          onPageSizeChange={(s) => { setPageSize(s); setPage(1); }}
        />
      </Panel>
    </div>
  );
}
