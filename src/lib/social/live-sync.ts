import { MetricSourceType, SocialPlatform } from '@prisma/client';
import { prisma } from '@/lib/prisma';

export interface LiveSyncResult {
  mode: 'LIVE_API' | 'FAILED';
  followersSynced: number;
  note: string;
}

/**
 * Fetches real follower/subscriber metrics from the platform API using the
 * stored live token or API key. Never fabricates dummy 1,000-follower rows.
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

  let parsedConfig: Record<string, string> = {};
  try {
    if (account.configJson) parsedConfig = JSON.parse(account.configJson);
  } catch {
    parsedConfig = {};
  }

  const liveToken = parsedConfig._liveToken?.trim() || '';
  const extId = account.externalAccountId?.trim() || '';
  let liveFollowers: number | null = null;
  let errorReason = '';

  try {
    if (account.platform === SocialPlatform.YOUTUBE) {
      const apiKey = parsedConfig.googleApiKey?.trim() || '';
      if (extId && apiKey && !apiKey.startsWith('••••')) {
        const res = await fetch(
          `https://www.googleapis.com/youtube/v3/channels?part=statistics&id=${encodeURIComponent(
            extId
          )}&key=${encodeURIComponent(apiKey)}`,
          { signal: AbortSignal.timeout(8000) }
        );
        const json = (await res.json()) as {
          items?: { statistics?: { subscriberCount?: string } }[];
          error?: { message?: string };
        };
        if (res.ok && json.items?.[0]?.statistics?.subscriberCount) {
          liveFollowers = Number(json.items[0].statistics.subscriberCount);
        } else {
          errorReason = json?.error?.message || 'Channel YouTube tidak ditemukan.';
        }
      } else if (liveToken) {
        const res = await fetch(
          'https://www.googleapis.com/youtube/v3/channels?part=statistics&mine=true',
          {
            headers: { Authorization: `Bearer ${liveToken}` },
            signal: AbortSignal.timeout(8000),
          }
        );
        const json = (await res.json()) as {
          items?: { statistics?: { subscriberCount?: string } }[];
          error?: { message?: string };
        };
        if (res.ok && json.items?.[0]?.statistics?.subscriberCount) {
          liveFollowers = Number(json.items[0].statistics.subscriberCount);
        } else {
          errorReason = json?.error?.message || 'Token YouTube tidak valid.';
        }
      } else {
        errorReason = 'Token / Google API Key belum tersedia.';
      }
    } else if (
      account.platform === SocialPlatform.INSTAGRAM ||
      account.platform === SocialPlatform.FACEBOOK
    ) {
      if (liveToken && extId) {
        const field = account.platform === SocialPlatform.INSTAGRAM ? 'followers_count' : 'fan_count';
        const res = await fetch(
          `https://graph.facebook.com/v21.0/${encodeURIComponent(extId)}?fields=${field}&access_token=${encodeURIComponent(liveToken)}`,
          { signal: AbortSignal.timeout(8000) }
        );
        const json = (await res.json()) as Record<string, unknown> & {
          error?: { message?: string };
        };
        if (res.ok && typeof json[field] === 'number') {
          liveFollowers = Number(json[field]);
        } else {
          errorReason = json?.error?.message || 'Token / Account ID Meta tidak valid.';
        }
      } else {
        errorReason = 'Token atau External Account ID Meta belum tersedia.';
      }
    } else if (account.platform === SocialPlatform.TIKTOK) {
      if (liveToken) {
        const res = await fetch(
          'https://open.tiktokapis.com/v2/user/info/?fields=follower_count',
          {
            headers: { Authorization: `Bearer ${liveToken}` },
            signal: AbortSignal.timeout(8000),
          }
        );
        const json = (await res.json()) as {
          data?: { user?: { follower_count?: number } };
          error?: { message?: string };
        };
        if (res.ok && typeof json.data?.user?.follower_count === 'number') {
          liveFollowers = json.data.user.follower_count;
        } else {
          errorReason = json?.error?.message || 'Token TikTok tidak valid.';
        }
      } else {
        errorReason = 'Token TikTok belum tersedia.';
      }
    } else if (account.platform === SocialPlatform.X) {
      if (liveToken) {
        const res = await fetch(
          'https://api.twitter.com/2/users/me?user.fields=public_metrics',
          {
            headers: { Authorization: `Bearer ${liveToken}` },
            signal: AbortSignal.timeout(8000),
          }
        );
        const json = (await res.json()) as {
          data?: { public_metrics?: { followers_count?: number } };
          detail?: string;
        };
        if (res.ok && typeof json.data?.public_metrics?.followers_count === 'number') {
          liveFollowers = json.data.public_metrics.followers_count;
        } else {
          errorReason = json?.detail || 'Token X tidak valid.';
        }
      } else {
        errorReason = 'Token X belum tersedia.';
      }
    } else {
      errorReason = `Sinkronisasi metrik followers belum didukung untuk ${account.platform}.`;
    }
  } catch {
    errorReason = `Gagal terhubung ke API ${account.platform}.`;
  }

  if (liveFollowers === null || Number.isNaN(liveFollowers)) {
    const nextConfig = { ...parsedConfig, lastError: errorReason || 'Kredensial API tidak valid.' };
    await prisma.socialAccount.update({
      where: { id: account.id },
      data: {
        isConnected: false,
        configJson: JSON.stringify(nextConfig),
      },
    });
    return {
      mode: 'FAILED',
      followersSynced: 0,
      note: errorReason || 'Sinkronisasi gagal: kredensial API tidak valid.',
    };
  }

  const latest = await prisma.socialMetricDaily.findFirst({
    where: { accountId: account.id },
    orderBy: { date: 'desc' },
  });
  const followersGained = latest ? Math.max(0, liveFollowers - latest.followers) : 0;

  await prisma.socialMetricDaily.upsert({
    where: {
      accountId_date: {
        accountId: account.id,
        date: today,
      },
    },
    update: {
      followers: liveFollowers,
      followersGained,
      sourceType: MetricSourceType.API,
    },
    create: {
      accountId: account.id,
      date: today,
      followers: liveFollowers,
      followersGained,
      sourceType: MetricSourceType.API,
    },
  });

  const cleanConfig = { ...parsedConfig };
  delete cleanConfig.lastError;
  await prisma.socialAccount.update({
    where: { id: account.id },
    data: {
      isConnected: true,
      lastSyncedAt: new Date(),
      configJson: Object.keys(cleanConfig).length > 0 ? JSON.stringify(cleanConfig) : null,
    },
  });

  return {
    mode: 'LIVE_API',
    followersSynced: liveFollowers,
    note: 'Sinkronisasi langsung dari API platform berhasil.',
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
  let views = post.views;
  let likes = post.likes;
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
      // Keep existing values
    }
  }

  const totalEngagements = likes + comments + post.shares + post.saves;
  const engagementRate = Number(((totalEngagements / Math.max(views, 1)) * 100).toFixed(2));

  const updated = await prisma.socialPost.update({
    where: { id: post.id },
    data: {
      views,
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
    mode: usedLiveApi ? 'LIVE_API' : 'NO_LIVE_CREDENTIAL',
  };
}
