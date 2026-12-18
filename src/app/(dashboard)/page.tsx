import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { formatCompactNumber, formatDateShort, formatIDR } from '@/lib/format';
import {
  Briefcase,
  Trophy,
  Share2,
  ArrowUpRight,
  Sparkles,
  CheckCircle2,
  Inbox,
  CheckSquare,
} from 'lucide-react';
import { PLATFORM_META } from '@/lib/social/types';
import { SocialPlatform } from '@prisma/client';
import {
  MetricTile,
  PageHeader,
  Panel,
  PanelHeader,
  StatusBadge,
} from '@/components/ui/EnterprisePrimitives';

const PIPELINE_STAGES = [
  { key: 'NEW', label: 'New', color: 'bg-sky-500' },
  { key: 'QUALIFIED', label: 'Qualified', color: 'bg-indigo-500' },
  { key: 'PROPOSAL', label: 'Proposal', color: 'bg-amber-500' },
  { key: 'NEGOTIATION', label: 'Negotiation', color: 'bg-purple-500' },
  { key: 'WON', label: 'Won', color: 'bg-emerald-500' },
] as const;

export default async function OverviewDashboardPage() {
  const [
    contactsCount,
    deals,
    openTasks,
    accounts,
    contactsBySource,
    openConversations,
  ] = await Promise.all([
    prisma.contact.count(),
    prisma.deal.findMany(),
    prisma.task.findMany({
      where: { completed: false },
      include: {
        contact: { select: { name: true, company: true } },
        assignee: { select: { name: true } },
      },
      orderBy: { dueDate: 'asc' },
      take: 5,
    }),
    prisma.socialAccount.findMany({
      where: { platform: { not: SocialPlatform.WHATSAPP } },
      include: {
        metricsDaily: {
          orderBy: { date: 'desc' },
          take: 1,
        },
      },
      orderBy: { platform: 'asc' },
    }),
    prisma.contact.groupBy({
      by: ['source'],
      _count: { id: true },
      orderBy: { _count: { id: 'desc' } },
    }),
    prisma.conversation.findMany({
      where: { status: 'OPEN' },
      include: {
        contact: { select: { name: true, company: true } },
      },
      orderBy: { lastMessageAt: 'desc' },
      take: 5,
    }),
  ]);

  const activeDeals = deals.filter((d) => d.stage !== 'WON' && d.stage !== 'LOST');
  const activePipelineValue = activeDeals.reduce((sum, d) => sum + d.value, 0);
  const weightedPipelineValue = activeDeals.reduce(
    (sum, d) => sum + d.value * (d.probability / 100),
    0
  );

  const wonDeals = deals.filter((d) => d.stage === 'WON');
  const wonDealsValue = wonDeals.reduce((sum, d) => sum + d.value, 0);
  const closedCount = wonDeals.length + deals.filter((d) => d.stage === 'LOST').length;
  const winRate = closedCount > 0 ? Math.round((wonDeals.length / closedCount) * 100) : 0;

  const totalFollowers = accounts.reduce(
    (sum, acc) => sum + (acc.metricsDaily[0]?.followers ?? 0),
    0
  );
  const latestDailyGain = accounts.reduce(
    (sum, acc) => sum + (acc.metricsDaily[0]?.followersGained ?? 0),
    0
  );

  const socialSources = new Set(['INSTAGRAM', 'TIKTOK', 'FACEBOOK', 'YOUTUBE', 'X', 'THREADS', 'WHATSAPP']);
  const topSocialSource = contactsBySource.find((g) => socialSources.has(g.source));

  const totalUnread = openConversations.reduce((sum, c) => sum + c.unreadCount, 0);
  const now = Date.now();
  const overdueTasksCount = openTasks.filter(
    (t) => t.dueDate && new Date(t.dueDate).getTime() < now
  ).length;

  const totalStageDealsValue = Math.max(
    PIPELINE_STAGES.reduce(
      (sum, st) =>
        sum + deals.filter((d) => d.stage === st.key).reduce((s, d) => s + d.value, 0),
      0
    ),
    1
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Executive Overview"
        description="Ringkasan performa pipeline pendapatan, Omnichannel Inbox, follow-up tasks, dan jangkauan social media."
        actions={
          <>
            <Link
              href="/inbox"
              className="h-8 px-3 rounded-md bg-white border border-zinc-200 hover:border-zinc-300 text-xs font-medium text-zinc-700 inline-flex items-center gap-1.5 transition"
            >
              Omnichannel Inbox
            </Link>
            <Link
              href="/crm/deals"
              className="h-8 px-3 rounded-md bg-indigo-600 hover:bg-indigo-700 text-xs font-medium text-white inline-flex items-center gap-1.5 transition"
            >
              Buka Pipeline
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </>
        }
      />

      {/* Executive Intelligence Strip */}
      <div className="bg-white border border-zinc-200/90 rounded-lg px-4 py-3 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-start md:items-center gap-2.5 text-[12px] text-zinc-600">
          <Sparkles className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5 md:mt-0" />
          <span>
            <span className="font-semibold text-zinc-950">Intelligence Brief:</span>{' '}
            {topSocialSource
              ? `${topSocialSource.source} menjadi sumber lead terbesar (${topSocialSource._count.id} leads). `
              : ''}
            Weighted pipeline{' '}
            <span className="font-mono text-zinc-950 font-medium tabular-nums">{formatIDR(weightedPipelineValue)}</span>,{' '}
            <span className="font-mono text-zinc-950 font-medium tabular-nums">{totalUnread}</span> chat belum dibaca, dan{' '}
            <span className={`font-mono font-medium tabular-nums ${overdueTasksCount > 0 ? 'text-rose-600' : 'text-zinc-950'}`}>
              {overdueTasksCount}
            </span>{' '}
            task melewati tenggat.
          </span>
        </div>
        <Link
          href="/crm/tasks"
          className="text-[11px] font-medium text-indigo-600 hover:text-indigo-700 shrink-0 inline-flex items-center gap-1"
        >
          Tinjau Tasks <ArrowUpRight className="w-3 h-3" />
        </Link>
      </div>

      {/* 4 Compact MetricTiles */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <MetricTile
          label="Active Pipeline"
          value={formatIDR(activePipelineValue)}
          delta={`${activeDeals.length} deals`}
          subtext={`Weighted forecast: ${formatIDR(weightedPipelineValue)}`}
          icon={<Briefcase className="w-4 h-4" />}
        />
        <MetricTile
          label="Closed Won Revenue"
          value={formatIDR(wonDealsValue)}
          delta={`Win rate ${winRate}%`}
          deltaTone="positive"
          subtext={`${wonDeals.length} deals berhasil ditutup`}
          icon={<Trophy className="w-4 h-4" />}
        />
        <MetricTile
          label="Omnichannel Inbox"
          value={openConversations.length}
          delta={totalUnread > 0 ? `${totalUnread} unread` : 'All read'}
          deltaTone={totalUnread > 0 ? 'negative' : 'positive'}
          subtext={`${contactsCount} total kontak terdaftar`}
          icon={<Inbox className="w-4 h-4" />}
        />
        <MetricTile
          label="Social Audience Base"
          value={formatCompactNumber(totalFollowers)}
          delta={`+${formatCompactNumber(latestDailyGain)}/hr`}
          deltaTone="positive"
          subtext={`Terhubung ke ${accounts.length} platform social`}
          icon={<Share2 className="w-4 h-4" />}
        />
      </div>

      {/* Pipeline Funnel + Lead Attribution */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Panel className="lg:col-span-2">
          <PanelHeader
            title="Distribusi Sales Pipeline"
            subtitle="Nilai transaksi dan jumlah deal per stage aktif"
            right={
              <Link href="/crm/deals" className="text-[11px] font-medium text-indigo-600 hover:text-indigo-700">
                Kanban & Table →
              </Link>
            }
          />
          <div className="p-4 space-y-4">
            <div className="h-2.5 w-full rounded-full bg-zinc-100 overflow-hidden flex">
              {PIPELINE_STAGES.map((st) => {
                const val = deals
                  .filter((d) => d.stage === st.key)
                  .reduce((s, d) => s + d.value, 0);
                const pct = (val / totalStageDealsValue) * 100;
                if (pct <= 0) return null;
                return (
                  <div
                    key={st.key}
                    style={{ width: `${pct}%` }}
                    className={`${st.color} h-full border-r border-white last:border-r-0`}
                    title={`${st.label}: ${formatIDR(val)}`}
                  />
                );
              })}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              {PIPELINE_STAGES.map((st) => {
                const stageDeals = deals.filter((d) => d.stage === st.key);
                const val = stageDeals.reduce((s, d) => s + d.value, 0);
                return (
                  <div
                    key={st.key}
                    className="bg-zinc-50 border border-zinc-200/80 rounded-md p-2.5"
                  >
                    <div className="flex items-center gap-1.5 text-[11px] text-zinc-600">
                      <span className={`w-2 h-2 rounded-full ${st.color}`} />
                      <span>{st.label}</span>
                    </div>
                    <div className="text-[13px] font-semibold text-zinc-950 tabular-nums mt-1">
                      {formatCompactNumber(val)}
                    </div>
                    <div className="text-[10px] font-mono text-zinc-500 mt-0.5">
                      {stageDeals.length} deals
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </Panel>

        <Panel>
          <PanelHeader
            title="Atribusi Sumber Lead"
            subtitle="Asal kanal kontak masuk"
            right={
              <Link href="/crm/contacts" className="text-[11px] font-medium text-indigo-600 hover:text-indigo-700">
                Semua →
              </Link>
            }
          />
          <div className="divide-y divide-zinc-100">
            {contactsBySource.slice(0, 6).map((item) => {
              const pct = Math.round((item._count.id / Math.max(contactsCount, 1)) * 100);
              return (
                <div key={item.source} className="px-4 py-2.5 space-y-1">
                  <div className="flex items-center justify-between text-[12px]">
                    <span className="font-medium text-zinc-700">{item.source}</span>
                    <span className="font-mono font-medium text-zinc-900 tabular-nums">
                      {item._count.id} <span className="text-zinc-400 text-[10px]">({pct}%)</span>
                    </span>
                  </div>
                  <div className="h-1 w-full bg-zinc-100 rounded-full overflow-hidden">
                    <div className="h-full bg-indigo-500 rounded-full" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </Panel>
      </div>

      {/* Social Matrix + Inbox & Priority Follow-ups */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Panel className="lg:col-span-2 overflow-hidden">
          <PanelHeader
            title="Performa Kanal Social Media"
            subtitle="Snapshot followers terbaru lintas 6 platform"
            right={
              <Link href="/social" className="text-[11px] font-medium text-indigo-600 hover:text-indigo-700">
                Detail Analytics →
              </Link>
            }
          />
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[12px]">
              <thead className="bg-zinc-50 text-zinc-500 border-b border-zinc-200 uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Platform</th>
                  <th className="px-4 py-2.5 font-medium">Handle</th>
                  <th className="px-4 py-2.5 font-medium text-right">Followers</th>
                  <th className="px-4 py-2.5 font-medium text-right">Daily Gain</th>
                  <th className="px-4 py-2.5 font-medium text-right">Reach (24h)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {accounts.map((acc) => {
                  const meta = PLATFORM_META[acc.platform as SocialPlatform];
                  const latest = acc.metricsDaily[0];
                  return (
                    <tr key={acc.id} className="hover:bg-zinc-50/80 transition">
                      <td className="px-4 py-2.5 font-medium text-zinc-900">{meta.label}</td>
                      <td className="px-4 py-2.5 font-mono text-[11px] text-zinc-500">{acc.handle}</td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums text-zinc-900">
                        {formatCompactNumber(latest?.followers ?? 0)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums text-emerald-600 font-medium">
                        +{latest?.followersGained ?? 0}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums text-zinc-600">
                        {formatCompactNumber(latest?.reach ?? 0)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Panel>

        <div className="space-y-4">
          <Panel>
            <PanelHeader
              title="Antrean Inbox Aktif"
              right={
                <Link href="/inbox" className="text-[11px] font-medium text-indigo-600 hover:text-indigo-700">
                  Buka Inbox →
                </Link>
              }
            />
            <div className="divide-y divide-zinc-100">
              {openConversations.length === 0 ? (
                <div className="p-4 text-center text-xs text-zinc-400">Tidak ada chat terbuka.</div>
              ) : (
                openConversations.slice(0, 3).map((conv) => (
                  <Link
                    key={conv.id}
                    href="/inbox"
                    className="px-4 py-2.5 flex items-center justify-between gap-2 hover:bg-zinc-50 transition"
                  >
                    <div className="min-w-0">
                      <div className="text-[12px] font-medium text-zinc-900 truncate flex items-center gap-1.5">
                        <span>{conv.contact.name}</span>
                        <span className="text-[10px] font-mono text-zinc-400">({conv.channel})</span>
                      </div>
                      <div className="text-[11px] text-zinc-500 truncate">
                        {conv.lastMessagePreview || 'Pesan baru'}
                      </div>
                    </div>
                    {conv.unreadCount > 0 && (
                      <span className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded-full bg-indigo-600 text-white shrink-0">
                        {conv.unreadCount}
                      </span>
                    )}
                  </Link>
                ))
              )}
            </div>
          </Panel>

          <Panel>
            <PanelHeader
              title="Antrean Follow-up"
              right={
                <Link href="/crm/tasks" className="text-[11px] font-medium text-indigo-600 hover:text-indigo-700 inline-flex items-center gap-1">
                  <CheckSquare className="w-3 h-3" /> Kelola →
                </Link>
              }
            />
            <div className="divide-y divide-zinc-100">
              {openTasks.length === 0 ? (
                <div className="p-5 text-center text-xs text-zinc-400 flex flex-col items-center gap-1.5">
                  <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                  <span>Semua follow-up telah selesai.</span>
                </div>
              ) : (
                openTasks.slice(0, 4).map((t) => (
                  <Link
                    key={t.id}
                    href={`/crm/tasks/${t.id}`}
                    className="px-4 py-2.5 flex items-center justify-between gap-3 hover:bg-zinc-50/80 transition"
                  >
                    <div className="min-w-0">
                      <div className="text-[12px] font-medium text-zinc-900 truncate">{t.title}</div>
                      <div className="text-[11px] text-zinc-500 truncate">
                        {t.contact ? `${t.contact.name} · ` : ''}
                        <span className="font-mono tabular-nums">{formatDateShort(t.dueDate)}</span>
                      </div>
                    </div>
                    <StatusBadge
                      label={t.priority}
                      tone={t.priority === 'HIGH' ? 'danger' : t.priority === 'MEDIUM' ? 'warning' : 'neutral'}
                    />
                  </Link>
                ))
              )}
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
