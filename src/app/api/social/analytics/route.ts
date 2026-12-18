import { NextResponse } from 'next/server';
import { SocialPlatform, SocialPostType } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { aggregateDailyMetrics, calculateGrowthPercent } from '@/lib/social/calculator';

export async function GET(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const platformParam = searchParams.get('platform') || 'ALL';
  const days = Math.min(Math.max(Number(searchParams.get('days') || 30), 7), 90);
  const dateFromParam = searchParams.get('dateFrom') || '';
  const dateToParam = searchParams.get('dateTo') || '';
  const postTypeParam = searchParams.get('postType') || '';
  const search = searchParams.get('search')?.trim() || '';
  const page = Math.max(Number(searchParams.get('page') || 1), 1);
  const pageSize = Math.min(Math.max(Number(searchParams.get('pageSize') || 10), 1), 50);
  const sortByParam = searchParams.get('sortBy') || 'engagementRate';
  const sortOrder = searchParams.get('sortOrder') === 'asc' ? 'asc' : 'desc';

  const since = dateFromParam ? new Date(dateFromParam) : new Date();
  if (!dateFromParam) {
    since.setUTCHours(0, 0, 0, 0);
    since.setUTCDate(since.getUTCDate() - days);
  }
  const until = dateToParam ? new Date(`${dateToParam}T23:59:59.999Z`) : undefined;

  const isSinglePlatform =
    platformParam !== 'ALL' &&
    platformParam !== 'WHATSAPP' &&
    Object.values(SocialPlatform).includes(platformParam as SocialPlatform);

  const dateFilter = {
    gte: since,
    ...(until ? { lte: until } : {}),
  };

  const accounts = await prisma.socialAccount.findMany({
    where: isSinglePlatform
      ? { platform: platformParam as SocialPlatform }
      : { platform: { not: SocialPlatform.WHATSAPP } },
    include: {
      metricsDaily: {
        where: { date: dateFilter },
        orderBy: { date: 'asc' },
      },
    },
  });

  const allDailyRows = accounts.flatMap((a) => a.metricsDaily);
  const timeSeries = aggregateDailyMetrics(allDailyRows);

  const totalFollowers = accounts.reduce((sum, acc) => {
    const latest = acc.metricsDaily[acc.metricsDaily.length - 1];
    return sum + (latest?.followers ?? 0);
  }, 0);

  const startingFollowers = accounts.reduce((sum, acc) => {
    const first = acc.metricsDaily[0];
    return sum + (first ? first.followers - first.followersGained : 0);
  }, 0);

  const followerGrowthPct = calculateGrowthPercent(totalFollowers, startingFollowers);
  const totalReach = allDailyRows.reduce((s, r) => s + r.reach, 0);
  const totalImpressions = allDailyRows.reduce((s, r) => s + r.impressions, 0);
  const totalEngagements = allDailyRows.reduce((s, r) => s + r.engagements, 0);
  const totalClicks = allDailyRows.reduce((s, r) => s + r.clicks, 0);
  const avgEngagementRate = totalReach > 0 ? Number(((totalEngagements / totalReach) * 100).toFixed(2)) : 0;

  const allAccountsForComparison = await prisma.socialAccount.findMany({
    where: { platform: { not: SocialPlatform.WHATSAPP } },
    include: {
      metricsDaily: {
        where: { date: dateFilter },
        orderBy: { date: 'asc' },
      },
    },
    orderBy: { platform: 'asc' },
  });

  const platformComparison = allAccountsForComparison.map((acc) => {
    const latestFollowers = acc.metricsDaily[acc.metricsDaily.length - 1]?.followers ?? 0;
    const reach = acc.metricsDaily.reduce((s, r) => s + r.reach, 0);
    const impressions = acc.metricsDaily.reduce((s, r) => s + r.impressions, 0);
    const engagements = acc.metricsDaily.reduce((s, r) => s + r.engagements, 0);
    const er = reach > 0 ? Number(((engagements / reach) * 100).toFixed(2)) : 0;
    return {
      id: acc.id,
      platform: acc.platform,
      handle: acc.handle,
      followers: latestFollowers,
      reach,
      impressions,
      engagements,
      engagementRate: er,
    };
  });

  const postsWhere = {
    ...(isSinglePlatform
      ? { account: { platform: platformParam as SocialPlatform } }
      : { account: { platform: { not: SocialPlatform.WHATSAPP } } }),
    ...(postTypeParam && Object.values(SocialPostType).includes(postTypeParam as SocialPostType)
      ? { postType: postTypeParam as SocialPostType }
      : {}),
    ...(search ? { titleOrCaption: { contains: search } } : {}),
  };

  const allowedSorts = ['engagementRate', 'views', 'likes', 'publishedAt'] as const;
  const sortBy = allowedSorts.includes(sortByParam as (typeof allowedSorts)[number])
    ? sortByParam
    : 'engagementRate';

  const [postsTotal, topPosts, allMatchingPosts, socialContacts] = await Promise.all([
    prisma.socialPost.count({ where: postsWhere }),
    prisma.socialPost.findMany({
      where: postsWhere,
      include: {
        account: { select: { platform: true, handle: true } },
      },
      orderBy: { [sortBy]: sortOrder },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.socialPost.findMany({
      where: postsWhere,
      select: {
        postType: true,
        publishedAt: true,
        views: true,
        likes: true,
        comments: true,
        shares: true,
        engagementRate: true,
      },
    }),
    prisma.contact.findMany({
      where: {
        source: {
          in: isSinglePlatform
            ? [platformParam]
            : ['INSTAGRAM', 'TIKTOK', 'FACEBOOK', 'YOUTUBE', 'X', 'THREADS'],
        },
      },
      select: {
        source: true,
        deals: {
          select: {
            value: true,
            stage: true,
          },
        },
      },
    }),
  ]);

  // 1. Social-to-CRM Lead & Revenue Attribution
  const attributionMap = new Map<
    string,
    { platform: string; leadsCount: number; dealsCount: number; wonDealsCount: number; pipelineValue: number; wonRevenue: number }
  >();
  for (const c of socialContacts) {
    const key = c.source;
    const entry = attributionMap.get(key) || {
      platform: key,
      leadsCount: 0,
      dealsCount: 0,
      wonDealsCount: 0,
      pipelineValue: 0,
      wonRevenue: 0,
    };
    entry.leadsCount += 1;
    for (const d of c.deals) {
      entry.dealsCount += 1;
      entry.pipelineValue += d.value;
      if (d.stage === 'WON') {
        entry.wonDealsCount += 1;
        entry.wonRevenue += d.value;
      }
    }
    attributionMap.set(key, entry);
  }
  const crmAttribution = Array.from(attributionMap.values())
    .map((item) => ({
      ...item,
      conversionRate:
        item.leadsCount > 0 ? Number(((item.dealsCount / item.leadsCount) * 100).toFixed(1)) : 0,
    }))
    .sort((a, b) => b.pipelineValue - a.pipelineValue);

  // 2. Content Format Breakdown & Best Posting Slots
  const formatMap = new Map<
    string,
    { postType: string; count: number; totalViews: number; totalEr: number; totalEngagements: number }
  >();
  const dayNames = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const slotMap = new Map<string, { label: string; count: number; totalEr: number }>();

  for (const p of allMatchingPosts) {
    const fmt = formatMap.get(p.postType) || {
      postType: p.postType,
      count: 0,
      totalViews: 0,
      totalEr: 0,
      totalEngagements: 0,
    };
    fmt.count += 1;
    fmt.totalViews += p.views;
    fmt.totalEr += p.engagementRate;
    fmt.totalEngagements += p.likes + p.comments + p.shares;
    formatMap.set(p.postType, fmt);

    const dt = new Date(p.publishedAt);
    const dayLabel = dayNames[dt.getUTCDay()];
    const hour = dt.getUTCHours();
    const hourBucket = `${String(hour).padStart(2, '0')}:00`;
    const slotKey = `${dayLabel} · ${hourBucket}`;
    const slot = slotMap.get(slotKey) || { label: slotKey, count: 0, totalEr: 0 };
    slot.count += 1;
    slot.totalEr += p.engagementRate;
    slotMap.set(slotKey, slot);
  }

  const formatBreakdown = Array.from(formatMap.values())
    .map((f) => ({
      postType: f.postType,
      count: f.count,
      avgViews: f.count > 0 ? Math.round(f.totalViews / f.count) : 0,
      avgEngagementRate: f.count > 0 ? Number((f.totalEr / f.count).toFixed(2)) : 0,
      totalEngagements: f.totalEngagements,
    }))
    .sort((a, b) => b.avgEngagementRate - a.avgEngagementRate);

  const bestPostingSlots = Array.from(slotMap.values())
    .map((s) => ({
      label: s.label,
      count: s.count,
      avgEngagementRate: s.count > 0 ? Number((s.totalEr / s.count).toFixed(2)) : 0,
    }))
    .sort((a, b) => b.avgEngagementRate - a.avgEngagementRate)
    .slice(0, 4);

  return NextResponse.json({
    summary: {
      totalFollowers,
      followerGrowthPct,
      totalReach,
      totalImpressions,
      totalEngagements,
      totalClicks,
      avgEngagementRate,
    },
    timeSeries,
    platformComparison,
    crmAttribution,
    formatBreakdown,
    bestPostingSlots,
    topPosts,
    postsMeta: {
      page,
      pageSize,
      total: postsTotal,
      totalPages: Math.max(Math.ceil(postsTotal / pageSize), 1),
    },
  });
}
