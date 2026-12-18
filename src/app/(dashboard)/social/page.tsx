'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { TrendingUp, Users, Eye, Heart, RefreshCw, Search, Settings2, Download, Clock, Sparkles, DollarSign } from 'lucide-react';
import { SocialPlatform } from '@prisma/client';
import { PLATFORM_META } from '@/lib/social/types';
import { downloadCsv } from '@/lib/csv-export';
import { formatCompactNumber, formatDateShort, formatIDR, formatNumber } from '@/lib/format';
import {
  MetricTile,
  PageHeader,
  Panel,
  PanelHeader,
  StatusBadge,
  TableSkeleton,
} from '@/components/ui/EnterprisePrimitives';
import {
  ActiveFilterChips,
  ActiveFilterItem,
  EnterprisePagination,
  PaginationMeta,
  SortableHeader,
} from '@/components/ui/EnterprisePagination';

interface AnalyticsResponse {
  summary: {
    totalFollowers: number;
    followerGrowthPct: number;
    totalReach: number;
    totalImpressions: number;
    totalEngagements: number;
    totalClicks: number;
    avgEngagementRate: number;
  };
  timeSeries: {
    date: string;
    followers: number;
    followersGained: number;
    reach: number;
    engagements: number;
  }[];
  platformComparison: {
    id: string;
    platform: SocialPlatform;
    handle: string;
    followers: number;
    reach: number;
    impressions: number;
    engagements: number;
    engagementRate: number;
  }[];
  crmAttribution: {
    platform: string;
    leadsCount: number;
    dealsCount: number;
    wonDealsCount: number;
    pipelineValue: number;
    wonRevenue: number;
    conversionRate: number;
  }[];
  formatBreakdown: {
    postType: string;
    count: number;
    avgViews: number;
    avgEngagementRate: number;
    totalEngagements: number;
  }[];
  bestPostingSlots: {
    label: string;
    count: number;
    avgEngagementRate: number;
  }[];
  topPosts: {
    id: string;
    titleOrCaption: string;
    postType: string;
    publishedAt: string;
    views: number;
    likes: number;
    comments: number;
    shares: number;
    engagementRate: number;
    account: { platform: SocialPlatform; handle: string };
  }[];
  postsMeta: PaginationMeta;
}

const PLATFORM_TABS: ('ALL' | SocialPlatform)[] = [
  'ALL',
  'INSTAGRAM',
  'TIKTOK',
  'FACEBOOK',
  'YOUTUBE',
  'X',
  'THREADS',
];

const POST_TYPES = ['REEL', 'VIDEO', 'IMAGE', 'CAROUSEL', 'THREAD', 'SHORT'];

export default function SocialAnalyticsPage() {
  const [platform, setPlatform] = useState<'ALL' | SocialPlatform>('ALL');
  const [rangeMode, setRangeMode] = useState<'7' | '30' | '90' | 'CUSTOM'>('30');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [chartMode, setChartMode] = useState<'REACH' | 'FOLLOWERS'>('REACH');

  const [postTypeFilter, setPostTypeFilter] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [sortBy, setSortBy] = useState('engagementRate');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  const [data, setData] = useState<AnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);

  const fetchAnalytics = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    params.set('platform', platform);
    if (rangeMode === 'CUSTOM') {
      if (dateFrom) params.set('dateFrom', dateFrom);
      if (dateTo) params.set('dateTo', dateTo);
    } else {
      params.set('days', rangeMode);
    }
    if (postTypeFilter) params.set('postType', postTypeFilter);
    if (search.trim()) params.set('search', search.trim());
    params.set('page', String(page));
    params.set('pageSize', String(pageSize));
    params.set('sortBy', sortBy);
    params.set('sortOrder', sortOrder);

    const res = await fetch(`/api/social/analytics?${params.toString()}`);
    if (res.ok) {
      const json: AnalyticsResponse = await res.json();
      setData(json);
    }
    setLoading(false);
  }, [platform, rangeMode, dateFrom, dateTo, postTypeFilter, search, page, pageSize, sortBy, sortOrder]);

  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics]);

  async function handleSyncAll() {
    if (!data) return;
    setSyncing(true);
    await Promise.all(
      data.platformComparison.map((acc) =>
        fetch(`/api/social/accounts/${acc.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ syncNow: true }),
        })
      )
    );
    await fetchAnalytics();
    setSyncing(false);
  }

  function handleSort(field: string) {
    if (sortBy === field) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(field);
      setSortOrder('desc');
    }
    setPage(1);
  }

  const activeFilters: ActiveFilterItem[] = [];
  if (platform !== 'ALL') {
    activeFilters.push({
      key: 'platform',
      label: 'Platform',
      value: PLATFORM_META[platform].label,
      onRemove: () => { setPlatform('ALL'); setPage(1); },
    });
  }
  if (postTypeFilter) {
    activeFilters.push({
      key: 'postType',
      label: 'Tipe',
      value: postTypeFilter,
      onRemove: () => { setPostTypeFilter(''); setPage(1); },
    });
  }
  if (search) {
    activeFilters.push({
      key: 'search',
      label: 'Cari',
      value: search,
      onRemove: () => { setSearch(''); setPage(1); },
    });
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Social Media Analytics"
        description="Pemantauan metrik API lintas Instagram, TikTok, Facebook Page, YouTube, X, dan Threads."
        actions={
          <>
            <select
              value={rangeMode}
              onChange={(e) => setRangeMode(e.target.value as '7' | '30' | '90' | 'CUSTOM')}
              className="h-8 bg-white border border-zinc-200 rounded-md px-2.5 text-xs text-zinc-700"
            >
              <option value="7">7 Hari</option>
              <option value="30">30 Hari</option>
              <option value="90">90 Hari</option>
              <option value="CUSTOM">Custom Range</option>
            </select>
            <button
              type="button"
              disabled={!data || data.platformComparison.length === 0}
              onClick={() => {
                if (!data) return;
                downloadCsv(
                  `social-analytics-${new Date().toISOString().slice(0, 10)}.csv`,
                  ['Platform', 'Handle', 'Followers', 'Reach', 'Impressions', 'Engagements', 'ER %'],
                  data.platformComparison.map((r) => [
                    PLATFORM_META[r.platform].label,
                    r.handle,
                    r.followers,
                    r.reach,
                    r.impressions,
                    r.engagements,
                    `${r.engagementRate}%`,
                  ])
                );
              }}
              className="h-8 px-3 rounded-md bg-white border border-zinc-200 hover:border-zinc-300 text-xs font-medium text-zinc-700 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
            <button
              type="button"
              disabled={syncing}
              onClick={handleSyncAll}
              className="h-8 px-3 rounded-md bg-white border border-zinc-200 hover:border-zinc-300 text-xs font-medium text-zinc-700 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
              {syncing ? 'Syncing...' : 'Sync API'}
            </button>
            <Link
              href="/settings/channels"
              className="h-8 px-3 rounded-md bg-indigo-600 hover:bg-indigo-700 text-xs font-medium text-white inline-flex items-center gap-1.5 transition"
            >
              <Settings2 className="w-3.5 h-3.5" />
              Kelola Channels
            </Link>
          </>
        }
      />

      {rangeMode === 'CUSTOM' && (
        <div className="bg-white border border-zinc-200 rounded-lg p-3 flex flex-wrap items-center gap-3 text-xs">
          <span className="text-zinc-500 font-medium">Rentang Tanggal:</span>
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="h-8 bg-zinc-50 border border-zinc-200 rounded px-2.5 text-zinc-800"
          />
          <span className="text-zinc-400">s/d</span>
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="h-8 bg-zinc-50 border border-zinc-200 rounded px-2.5 text-zinc-800"
          />
        </div>
      )}

      {/* Segmented Platform Bar */}
      <div className="flex flex-wrap gap-1.5">
        {PLATFORM_TABS.map((tab) => {
          const active = platform === tab;
          const label = tab === 'ALL' ? 'Semua Platform' : PLATFORM_META[tab].label;
          return (
            <button
              key={tab}
              onClick={() => { setPlatform(tab); setPage(1); }}
              className={`h-7 px-3 rounded-md text-[11px] font-medium border transition cursor-pointer ${
                active
                  ? 'bg-zinc-900 border-zinc-900 text-white'
                  : 'bg-white border-zinc-200 text-zinc-600 hover:text-zinc-900 hover:border-zinc-300'
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>

      {loading || !data ? (
        <Panel><TableSkeleton rows={6} /></Panel>
      ) : (
        <>
          {/* 4 KPI MetricTiles */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <MetricTile
              label="Total Followers"
              value={formatCompactNumber(data.summary.totalFollowers)}
              delta={`+${data.summary.followerGrowthPct}%`}
              deltaTone="positive"
              subtext={rangeMode === 'CUSTOM' ? 'Rentang kustom' : `Periode ${rangeMode} hari terakhir`}
              icon={<Users className="w-4 h-4" />}
            />
            <MetricTile
              label="Total Reach"
              value={formatCompactNumber(data.summary.totalReach)}
              subtext={`Impressions: ${formatCompactNumber(data.summary.totalImpressions)}`}
              icon={<Eye className="w-4 h-4" />}
            />
            <MetricTile
              label="Total Engagements"
              value={formatCompactNumber(data.summary.totalEngagements)}
              subtext={`Link clicks: ${formatCompactNumber(data.summary.totalClicks)}`}
              icon={<Heart className="w-4 h-4" />}
            />
            <MetricTile
              label="Avg Engagement Rate"
              value={`${data.summary.avgEngagementRate}%`}
              delta="Reach-weighted"
              subtext="Rasio interaksi terhadap reach"
              icon={<TrendingUp className="w-4 h-4" />}
            />
          </div>

          {/* Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <Panel className="lg:col-span-2">
              <PanelHeader
                title={chartMode === 'REACH' ? 'Tren Reach & Engagements Harian' : 'Tren Pertumbuhan Followers Harian'}
                subtitle="Klik switcher untuk mengubah metrik grafik"
                right={
                  <div className="flex bg-zinc-100 border border-zinc-200 rounded-md p-0.5">
                    <button
                      type="button"
                      onClick={() => setChartMode('REACH')}
                      className={`px-2 py-1 text-[10px] font-medium rounded cursor-pointer ${
                        chartMode === 'REACH' ? 'bg-white text-zinc-900 shadow-2xs' : 'text-zinc-500'
                      }`}
                    >
                      Reach & ER
                    </button>
                    <button
                      type="button"
                      onClick={() => setChartMode('FOLLOWERS')}
                      className={`px-2 py-1 text-[10px] font-medium rounded cursor-pointer ${
                        chartMode === 'FOLLOWERS' ? 'bg-white text-zinc-900 shadow-2xs' : 'text-zinc-500'
                      }`}
                    >
                      Followers +
                    </button>
                  </div>
                }
              />
              <div className="p-4 h-72">
                <ResponsiveContainer width="100%" height="100%">
                  {chartMode === 'REACH' ? (
                    <AreaChart data={data.timeSeries}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.06)" vertical={false} />
                      <XAxis
                        dataKey="date"
                        stroke="#71717a"
                        fontSize={11}
                        tickLine={false}
                        axisLine={false}
                        tickFormatter={(v) => String(v).slice(5)}
                      />
                      <YAxis stroke="#71717a" fontSize={11} tickLine={false} axisLine={false} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#ffffff',
                          borderColor: '#e4e4e7',
                          borderRadius: '8px',
                          fontSize: '12px',
                          color: '#09090b',
                          boxShadow: '0 4px 12px rgba(0,0,0,0.06)',
                        }}
                      />
                      <Area type="monotone" dataKey="reach" stroke="#0284c7" fill="#0284c7" fillOpacity={0.1} strokeWidth={1.75} name="Reach" />
                      <Area type="monotone" dataKey="engagements" stroke="#4f46e5" fill="#4f46e5" fillOpacity={0.14} strokeWidth={1.75} name="Engagements" />
                    </AreaChart>
                  ) : (
                    <AreaChart data={data.timeSeries}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.06)" vertical={false} />
                      <XAxis
                        dataKey="date"
                        stroke="#71717a"
                        fontSize={11}
                        tickLine={false}
                        axisLine={false}
                        tickFormatter={(v) => String(v).slice(5)}
                      />
                      <YAxis stroke="#71717a" fontSize={11} tickLine={false} axisLine={false} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#ffffff',
                          borderColor: '#e4e4e7',
                          borderRadius: '8px',
                          fontSize: '12px',
                          color: '#09090b',
                          boxShadow: '0 4px 12px rgba(0,0,0,0.06)',
                        }}
                      />
                      <Area type="monotone" dataKey="followersGained" stroke="#10b981" fill="#10b981" fillOpacity={0.15} strokeWidth={1.75} name="Followers Gained" />
                    </AreaChart>
                  )}
                </ResponsiveContainer>
              </div>
            </Panel>

            <Panel>
              <PanelHeader title="Engagement Rate per Platform" subtitle="Perbandingan antar kanal (%)" />
              <div className="p-4 h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.platformComparison} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.06)" horizontal={false} />
                    <XAxis type="number" stroke="#71717a" fontSize={11} tickLine={false} axisLine={false} />
                    <YAxis dataKey="platform" type="category" stroke="#52525b" fontSize={11} width={78} tickLine={false} axisLine={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#ffffff',
                        borderColor: '#e4e4e7',
                        borderRadius: '8px',
                        fontSize: '12px',
                        color: '#09090b',
                        boxShadow: '0 4px 12px rgba(0,0,0,0.06)',
                      }}
                    />
                    <Bar dataKey="engagementRate" fill="#4f46e5" radius={[0, 4, 4, 0]} name="ER (%)" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Panel>
          </div>

          {/* Platform Performance Matrix */}
          <Panel className="overflow-hidden">
            <PanelHeader
              title="Matriks Performa Platform"
              subtitle="Klik baris platform untuk memfilter dashboard dan konten"
            />
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[12px]">
                <thead className="bg-zinc-50 text-zinc-500 border-b border-zinc-200 uppercase text-[10px] tracking-wider">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Platform</th>
                    <th className="px-4 py-2.5 font-medium">Handle</th>
                    <th className="px-4 py-2.5 font-medium text-right">Followers</th>
                    <th className="px-4 py-2.5 font-medium text-right">Reach</th>
                    <th className="px-4 py-2.5 font-medium text-right">Impressions</th>
                    <th className="px-4 py-2.5 font-medium text-right">Engagements</th>
                    <th className="px-4 py-2.5 font-medium text-right">Avg ER %</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {data.platformComparison.map((row) => {
                    const meta = PLATFORM_META[row.platform];
                    const selected = platform === row.platform;
                    return (
                      <tr
                        key={row.id}
                        onClick={() => { setPlatform(selected ? 'ALL' : row.platform); setPage(1); }}
                        className={`cursor-pointer transition ${
                          selected ? 'bg-indigo-50/60' : 'hover:bg-zinc-50/80'
                        }`}
                      >
                        <td className="px-4 py-2.5">
                          <StatusBadge label={meta.label} tone={selected ? 'accent' : 'neutral'} />
                        </td>
                        <td className="px-4 py-2.5 font-mono text-[11px] text-zinc-500">{row.handle}</td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums text-zinc-900">{formatNumber(row.followers)}</td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums text-zinc-700">{formatCompactNumber(row.reach)}</td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums text-zinc-500">{formatCompactNumber(row.impressions)}</td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums text-zinc-700">{formatCompactNumber(row.engagements)}</td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums font-semibold text-emerald-600">{row.engagementRate}%</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Panel>

          {/* Social-to-CRM Attribution & Content Format Breakdown */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <Panel className="lg:col-span-7 overflow-hidden">
              <PanelHeader
                title="Social-to-CRM Attribution"
                subtitle="Kontribusi Leads, Deals, dan Revenue dari setiap kanal social media"
                right={<DollarSign className="w-4 h-4 text-emerald-600" />}
              />
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-zinc-200 bg-zinc-50 text-[11px] uppercase tracking-wider text-zinc-500">
                      <th className="px-4 py-2.5 font-medium">Sumber Platform</th>
                      <th className="px-4 py-2.5 font-medium text-right">Leads</th>
                      <th className="px-4 py-2.5 font-medium text-right">Deals</th>
                      <th className="px-4 py-2.5 font-medium text-right">Pipeline Value</th>
                      <th className="px-4 py-2.5 font-medium text-right">Won Revenue</th>
                      <th className="px-4 py-2.5 font-medium text-right">Conv %</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100 text-[12px]">
                    {data.crmAttribution.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-4 py-8 text-center text-xs text-zinc-400">
                          Belum ada leads CRM yang terhubung dari platform ini.
                        </td>
                      </tr>
                    ) : (
                      data.crmAttribution.map((attr) => {
                        const pMeta = PLATFORM_META[attr.platform as SocialPlatform];
                        return (
                          <tr key={attr.platform} className="hover:bg-zinc-50/80">
                            <td className="px-4 py-2.5 font-medium text-zinc-900">
                              {pMeta ? pMeta.label : attr.platform}
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono tabular-nums text-zinc-700">
                              {formatNumber(attr.leadsCount)}
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono tabular-nums text-zinc-700">
                              {formatNumber(attr.dealsCount)}
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono tabular-nums text-zinc-900">
                              {formatIDR(attr.pipelineValue)}
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono tabular-nums font-semibold text-emerald-600">
                              {formatIDR(attr.wonRevenue)}
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono tabular-nums text-indigo-600 font-semibold">
                              {attr.conversionRate}%
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </Panel>

            <Panel className="lg:col-span-5">
              <PanelHeader
                title="Format Konten & Best Time"
                subtitle="Performa per tipe konten dan rekomendasi jam posting terbaik"
                right={<Sparkles className="w-4 h-4 text-indigo-600" />}
              />
              <div className="p-4 space-y-4">
                <div className="space-y-2">
                  {data.formatBreakdown.length === 0 ? (
                    <div className="text-xs text-zinc-400 text-center py-4">Belum ada data konten.</div>
                  ) : (
                    data.formatBreakdown.map((fmt) => (
                      <div
                        key={fmt.postType}
                        className="flex items-center justify-between rounded-lg border border-zinc-200 bg-zinc-50/70 px-3 py-2 text-xs"
                      >
                        <div>
                          <span className="font-semibold text-zinc-900">{fmt.postType}</span>
                          <span className="ml-2 text-[11px] text-zinc-500">
                            ({fmt.count} post · avg {formatCompactNumber(fmt.avgViews)} views)
                          </span>
                        </div>
                        <span className="font-mono font-semibold text-emerald-600 tabular-nums">
                          {fmt.avgEngagementRate}% ER
                        </span>
                      </div>
                    ))
                  )}
                </div>

                {data.bestPostingSlots.length > 0 && (
                  <div className="border-t border-zinc-100 pt-3">
                    <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold text-zinc-700">
                      <Clock className="w-3.5 h-3.5 text-amber-500" />
                      Rekomendasi Waktu Posting (Berdasarkan ER Tertinggi)
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {data.bestPostingSlots.map((slot) => (
                        <div
                          key={slot.label}
                          className="rounded-md border border-zinc-200 bg-white px-2.5 py-1.5 text-[11px] flex items-center justify-between"
                        >
                          <span className="text-zinc-700 font-medium">{slot.label}</span>
                          <span className="font-mono font-semibold text-indigo-600 tabular-nums">
                            {slot.avgEngagementRate}%
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </Panel>
          </div>

          {/* Top Performing Content Leaderboard with Filters & Pagination */}
          <Panel className="overflow-hidden">
            <PanelHeader
              title="Top Performing Content"
              subtitle="Leaderboard konten dengan filter tipe, pencarian caption, sorting, dan paginasi"
              right={
                <div className="flex items-center gap-2 flex-wrap">
                  <div className="relative w-48">
                    <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-2" />
                    <input
                      type="text"
                      placeholder="Cari judul/caption..."
                      value={search}
                      onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                      className="w-full h-7 bg-zinc-50 border border-zinc-200 rounded-md pl-8 pr-2 text-[11px] text-zinc-900"
                    />
                  </div>
                  <select
                    value={postTypeFilter}
                    onChange={(e) => { setPostTypeFilter(e.target.value); setPage(1); }}
                    className="h-7 bg-zinc-50 border border-zinc-200 rounded-md px-2 text-[11px] text-zinc-700"
                  >
                    <option value="">Semua Tipe</option>
                    {POST_TYPES.map((pt) => (
                      <option key={pt} value={pt}>{pt}</option>
                    ))}
                  </select>
                </div>
              }
            />

            {activeFilters.length > 0 && (
              <div className="px-4 py-2 border-b border-zinc-100 bg-zinc-50/40">
                <ActiveFilterChips
                  filters={activeFilters}
                  onClearAll={() => {
                    setPlatform('ALL');
                    setPostTypeFilter('');
                    setSearch('');
                    setPage(1);
                  }}
                />
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-left text-[12px]">
                <thead className="bg-zinc-50 text-zinc-500 border-b border-zinc-200 uppercase text-[10px] tracking-wider">
                  <tr>
                    <th className="px-4 py-2.5">
                      <SortableHeader label="Konten & Tanggal" field="publishedAt" currentSort={sortBy} currentOrder={sortOrder} onSort={handleSort} />
                    </th>
                    <th className="px-4 py-2.5 font-medium">Platform</th>
                    <th className="px-4 py-2.5 font-medium">Tipe</th>
                    <th className="px-4 py-2.5 text-right">
                      <SortableHeader label="Views" field="views" currentSort={sortBy} currentOrder={sortOrder} onSort={handleSort} align="right" />
                    </th>
                    <th className="px-4 py-2.5 text-right">
                      <SortableHeader label="Likes" field="likes" currentSort={sortBy} currentOrder={sortOrder} onSort={handleSort} align="right" />
                    </th>
                    <th className="px-4 py-2.5 font-medium text-right">Comments / Shares</th>
                    <th className="px-4 py-2.5 text-right">
                      <SortableHeader label="ER %" field="engagementRate" currentSort={sortBy} currentOrder={sortOrder} onSort={handleSort} align="right" />
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {data.topPosts.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-10 text-center text-xs text-zinc-400">
                        Tidak ada konten yang sesuai filter.
                      </td>
                    </tr>
                  ) : (
                    data.topPosts.map((post) => {
                      const meta = PLATFORM_META[post.account.platform];
                      return (
                        <tr key={post.id} className="hover:bg-zinc-50/80 transition">
                          <td className="px-4 py-2.5">
                            <Link
                              href={`/social/posts/${post.id}`}
                              className="font-medium text-zinc-900 hover:text-indigo-600 hover:underline"
                            >
                              {post.titleOrCaption}
                            </Link>
                            <div className="text-[11px] font-mono text-zinc-400">{formatDateShort(post.publishedAt)}</div>
                          </td>
                          <td className="px-4 py-2.5">
                            <StatusBadge label={meta.label} tone="neutral" />
                          </td>
                          <td className="px-4 py-2.5 font-mono text-[11px] text-zinc-500">{post.postType}</td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums text-zinc-800">{formatNumber(post.views)}</td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums text-zinc-800">{formatNumber(post.likes)}</td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums text-zinc-500 text-[11px]">
                            {formatNumber(post.comments)} / {formatNumber(post.shares)}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums font-semibold text-emerald-600">
                            {post.engagementRate}%
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
            <EnterprisePagination
              meta={data.postsMeta}
              onPageChange={(p) => setPage(p)}
              onPageSizeChange={(s) => { setPageSize(s); setPage(1); }}
            />
          </Panel>
        </>
      )}
    </div>
  );
}
