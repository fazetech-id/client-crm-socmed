import { MetricSourceType, SocialPlatform } from '@prisma/client';
import { prisma } from '@/lib/prisma';

export interface LiveSyncResult {
  mode: 'LIVE_API' | 'SIMULATED';
  followersSynced: number;
  note: string;
}

/**
 * Attempts to fetch live follower/reach metrics from the platform API when
 * an unmasked token & externalAccountId are provided; otherwise refreshes
 * today's daily metric snapshot in local simulation mode.
 */
export async function syncSocialAccountLive(account: {
  id: string;
  platform: SocialPlatform;
  externalAccountId: string | null;
  accessTokenMasked: string | null;
  configJson: string | null;
}): Promise<LiveSyncResult> {
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);

  const latest = await prisma.socialMetricDaily.findFirst({
    where: { accountId: account.id },
    orderBy: { date: 'desc' },
  });

  // If live credentials are available in configJson (e.g., liveAccessToken or googleApiKey)
  let parsedConfig: Record<string, string> = {};
  try {
    if (account.configJson) parsedConfig = JSON.parse(account.configJson);
  } catch {
    parsedConfig = {};
  }

  let liveFollowers: number | null = null;
  let usedLiveApi = false;

  if (
    account.platform === SocialPlatform.YOUTUBE &&
    account.externalAccountId &&
    parsedConfig.googleApiKey &&
    !parsedConfig.googleApiKey.startsWith('••••')
  ) {
    try {
      const res = await fetch(
        `https://www.googleapis.com/youtube/v3/channels?part=statistics&id=${encodeURIComponent(
          account.externalAccountId
        )}&key=${encodeURIComponent(parsedConfig.googleApiKey)}`
      );
      if (res.ok) {
        const json = await res.json();
        const subCount = Number(json?.items?.[0]?.statistics?.subscriberCount);
        if (!Number.isNaN(subCount) && subCount > 0) {
          liveFollowers = subCount;
          usedLiveApi = true;
        }
      }
    } catch {
      // Fallback to local sync
    }
  }

  const baseFollowers = liveFollowers ?? (latest ? latest.followers + 18 : 1000);
  const followersGained = latest ? Math.max(0, baseFollowers - latest.followers) : 18;
  const reach = latest ? Math.round(latest.reach * 1.02) : 2500;
  const impressions = Math.round(reach * 1.32);
  const engagements = Math.round(reach * 0.045);

  await prisma.socialMetricDaily.upsert({
    where: {
      accountId_date: {
        accountId: account.id,
        date: today,
      },
    },
    update: {
      followers: baseFollowers,
      followersGained,
      reach,
      impressions,
      engagements,
      sourceType: usedLiveApi ? MetricSourceType.API : MetricSourceType.MOCK,
    },
    create: {
      accountId: account.id,
      date: today,
      followers: baseFollowers,
      followersGained,
      reach,
      impressions,
      engagements,
      profileViews: Math.round(reach * 0.05),
      clicks: Math.round(reach * 0.025),
      sourceType: usedLiveApi ? MetricSourceType.API : MetricSourceType.MOCK,
    },
  });

  return {
    mode: usedLiveApi ? 'LIVE_API' : 'SIMULATED',
    followersSynced: baseFollowers,
    note: usedLiveApi
      ? 'Sinkronisasi langsung dari API platform berhasil.'
      : 'Sinkronisasi metrik harian diperbarui (mode simulasi lokal).',
  };
}

export async function syncSocialPostDetail(postId: string) {
  const post = await prisma.socialPost.findUnique({
    where: { id: postId },
    include: { account: true },
  });
  if (!post) return null;

  let parsedConfig: Record<string, string> = {};
  try {
    if (post.account.configJson) parsedConfig = JSON.parse(post.account.configJson);
  } catch {
    parsedConfig = {};
  }

  let usedLiveApi = false;
  let views = post.views + 45;
  let likes = post.likes + 3;
  let comments = post.comments;

  if (
    post.account.platform === SocialPlatform.YOUTUBE &&
    post.externalId &&
    parsedConfig.googleApiKey &&
    !parsedConfig.googleApiKey.startsWith('••••')
  ) {
    try {
      const res = await fetch(
        `https://www.googleapis.com/youtube/v3/videos?part=statistics&id=${encodeURIComponent(
          post.externalId
        )}&key=${encodeURIComponent(parsedConfig.googleApiKey)}`
      );
      if (res.ok) {
        const json = await res.json();
        const stats = json?.items?.[0]?.statistics;
        if (stats) {
          views = Number(stats.viewCount ?? views);
          likes = Number(stats.likeCount ?? likes);
          comments = Number(stats.commentCount ?? comments);
          usedLiveApi = true;
        }
      }
    } catch {
      // Fallback to simulated increment
    }
  }

  const reach = Math.max(post.reach, Math.round(views * 0.86));
  const impressions = Math.max(post.impressions, Math.round(views * 1.24));
  const totalEngagements = likes + comments + post.shares + post.saves;
  const engagementRate = Number(((totalEngagements / Math.max(views, 1)) * 100).toFixed(2));

  const updated = await prisma.socialPost.update({
    where: { id: post.id },
    data: {
      views,
      reach,
      impressions,
      likes,
      comments,
      engagementRate,
    },
    include: {
      account: {
        select: { id: true, platform: true, handle: true, displayName: true },
      },
    },
  });

  return {
    post: updated,
    mode: usedLiveApi ? 'LIVE_API' : 'SIMULATED',
  };
}
