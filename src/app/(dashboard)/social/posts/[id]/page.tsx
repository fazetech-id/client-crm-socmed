'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowLeft,
  Bookmark,
  Clock,
  ExternalLink,
  Eye,
  Heart,
  MousePointerClick,
  RefreshCw,
  TrendingUp,
  Users,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { SocialPlatform } from '@prisma/client';
import { PLATFORM_META } from '@/lib/social/types';
import { formatCompactNumber, formatDateShort, formatNumber } from '@/lib/format';
import {
  MetricTile,
  PageHeader,
  Panel,
  PanelHeader,
  StatusBadge,
} from '@/components/ui/EnterprisePrimitives';

interface PostDetail {
  id: string;
  externalId: string | null;
  titleOrCaption: string;
  postType: string;
  publishedAt: string;
  views: number;
  reach: number;
  impressions: number;
  likes: number;
  comments: number;
  shares: number;
  saves: number;
  clicks: number;
  avgWatchSeconds: number;
  permalink: string | null;
  engagementRate: number;
  account: {
    id: string;
    platform: SocialPlatform;
    handle: string;
    displayName: string;
  };
}

export default function SocialPostDetailPage() {
  const params = useParams<{ id: string }>();
  const [post, setPost] = useState<PostDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [syncMsg, setSyncMsg] = useState('');

  const loadPost = useCallback(async () => {
    if (!params?.id) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/social/posts/${params.id}`);
      if (res.ok) {
        const json = await res.json();
        setPost(json.post || null);
      }
    } finally {
      setLoading(false);
    }
  }, [params?.id]);

  useEffect(() => {
    loadPost();
  }, [loadPost]);

  const handleSyncPost = async () => {
    if (!post) return;
    setSyncing(true);
    setSyncMsg('');
    try {
      const res = await fetch(`/api/social/posts/${post.id}`, { method: 'POST' });
      if (res.ok) {
        const json = await res.json();
        if (json.post) setPost(json.post);
        setSyncMsg(
          json.mode === 'LIVE_API'
            ? 'Statistik postingan berhasil disinkronkan dari API platform.'
            : 'Belum ada kredensial API live untuk memperbarui statistik postingan ini.'
        );
      }
    } finally {
      setSyncing(false);
    }
  };

  if (loading) {
    return (
      <div className="p-8 text-center text-xs text-zinc-500">Memuat detail statistik postingan...</div>
    );
  }

  if (!post) {
    return (
      <div className="space-y-4">
        <Link
          href="/social"
          className="inline-flex items-center gap-1.5 text-xs text-zinc-500 hover:text-zinc-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Kembali ke Social Analytics
        </Link>
        <Panel className="p-8 text-center text-sm text-zinc-600">Postingan tidak ditemukan.</Panel>
      </div>
    );
  }

  const meta = PLATFORM_META[post.account.platform];
  const totalEngagements = post.likes + post.comments + post.shares + post.saves;
  const ctr = post.impressions > 0 ? ((post.clicks / post.impressions) * 100).toFixed(2) : '0.00';

  const breakdownChart = [
    { name: 'Likes', total: post.likes },
    { name: 'Comments', total: post.comments },
    { name: 'Shares', total: post.shares },
    { name: 'Saves', total: post.saves },
    { name: 'Clicks', total: post.clicks },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Link
          href="/social"
          className="inline-flex items-center gap-1.5 text-xs text-zinc-500 hover:text-zinc-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Kembali ke Social Analytics
        </Link>
      </div>

      <PageHeader
        title={post.titleOrCaption}
        description={`${meta.label} (${post.account.handle}) · Tipe: ${post.postType} · Dipublikasikan ${formatDateShort(post.publishedAt)}`}
        actions={
          <div className="flex items-center gap-2">
            {post.permalink && (
              <a
                href={post.permalink}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Buka Postingan
              </a>
            )}
            <button
              type="button"
              disabled={syncing}
              onClick={handleSyncPost}
              className="inline-flex h-8 items-center gap-1.5 rounded-md bg-indigo-600 px-3.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
              {syncing ? 'Menyinkronkan...' : 'Sync Statistik Post'}
            </button>
          </div>
        }
      />

      {syncMsg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-medium text-emerald-700">
          {syncMsg}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricTile
          label="Views / Impressions"
          value={formatCompactNumber(post.views)}
          subtext={`${formatCompactNumber(post.impressions)} total impressions`}
          icon={<Eye className="h-4 w-4 text-indigo-600" />}
        />
        <MetricTile
          label="Unique Reach"
          value={formatCompactNumber(post.reach)}
          subtext="Akun unik yang melihat"
          icon={<Users className="h-4 w-4 text-sky-600" />}
        />
        <MetricTile
          label="Total Engagements"
          value={formatNumber(totalEngagements)}
          subtext="Likes + Comments + Shares + Saves"
          icon={<Heart className="h-4 w-4 text-rose-600" />}
        />
        <MetricTile
          label="Engagement Rate"
          value={`${post.engagementRate}%`}
          subtext={`CTR Link: ${ctr}%`}
          icon={<TrendingUp className="h-4 w-4 text-emerald-600" />}
        />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Panel className="lg:col-span-7">
          <PanelHeader
            title="Distribusi Interaksi Postingan"
            subtitle="Perbandingan jumlah Likes, Comments, Shares, Saves, dan Link Clicks"
          />
          <div className="h-64 p-4">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={breakdownChart} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E4E4E7" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#71717A' }} />
                <YAxis tick={{ fontSize: 11, fill: '#71717A' }} />
                <Tooltip />
                <Bar dataKey="total" fill="#4F46E5" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        <Panel className="lg:col-span-5">
          <PanelHeader
            title="Metrik Detail Konten"
            subtitle="Rincian interaksi mendalam per postingan"
            right={<StatusBadge label={post.postType} tone="info" />}
          />
          <div className="divide-y divide-zinc-100 p-4 text-xs">
            <div className="flex items-center justify-between py-2.5">
              <span className="text-zinc-600">External Post ID</span>
              <code className="rounded bg-zinc-100 px-2 py-0.5 font-mono text-[11px] text-zinc-800">
                {post.externalId || '-'}
              </code>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <span className="flex items-center gap-1.5 text-zinc-600">
                <Bookmark className="h-3.5 w-3.5 text-amber-500" />
                Saves / Bookmarks
              </span>
              <span className="font-mono font-semibold text-zinc-900 tabular-nums">
                {formatNumber(post.saves)}
              </span>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <span className="flex items-center gap-1.5 text-zinc-600">
                <MousePointerClick className="h-3.5 w-3.5 text-indigo-600" />
                Link / Profile Clicks
              </span>
              <span className="font-mono font-semibold text-zinc-900 tabular-nums">
                {formatNumber(post.clicks)} ({ctr}%)
              </span>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <span className="flex items-center gap-1.5 text-zinc-600">
                <Clock className="h-3.5 w-3.5 text-emerald-600" />
                Avg Watch Time
              </span>
              <span className="font-mono font-semibold text-zinc-900 tabular-nums">
                {post.avgWatchSeconds > 0 ? `${post.avgWatchSeconds} detik` : 'N/A (Static Post)'}
              </span>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <span className="text-zinc-600">Likes / Comments / Shares</span>
              <span className="font-mono text-zinc-900 tabular-nums">
                {formatNumber(post.likes)} / {formatNumber(post.comments)} / {formatNumber(post.shares)}
              </span>
            </div>
          </div>
        </Panel>
      </div>
    </div>
  );
}
