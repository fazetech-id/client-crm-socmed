import { SocialPlatform } from '@prisma/client';

export interface DailyMetricInput {
  date: Date;
  followers: number;
  followersGained: number;
  impressions: number;
  reach: number;
  engagements: number;
  profileViews: number;
  clicks: number;
}

export interface SocialProviderAdapter {
  platform: SocialPlatform;
  fetchDailyMetrics(accountId: string, days: number): Promise<DailyMetricInput[]>;
}

export const PLATFORM_META: Record<
  SocialPlatform,
  { label: string; color: string; badgeClass: string; channelType: 'SOCIAL' | 'MESSAGING' }
> = {
  INSTAGRAM: {
    label: 'Instagram',
    color: '#ec4899',
    badgeClass: 'bg-pink-500/15 text-pink-400 border-pink-500/30',
    channelType: 'SOCIAL',
  },
  TIKTOK: {
    label: 'TikTok',
    color: '#06b6d4',
    badgeClass: 'bg-cyan-500/15 text-cyan-400 border-cyan-500/30',
    channelType: 'SOCIAL',
  },
  FACEBOOK: {
    label: 'Facebook Page',
    color: '#3b82f6',
    badgeClass: 'bg-blue-500/15 text-blue-400 border-blue-500/30',
    channelType: 'SOCIAL',
  },
  YOUTUBE: {
    label: 'YouTube',
    color: '#ef4444',
    badgeClass: 'bg-red-500/15 text-red-400 border-red-500/30',
    channelType: 'SOCIAL',
  },
  X: {
    label: 'X (Twitter)',
    color: '#94a3b8',
    badgeClass: 'bg-slate-500/15 text-slate-300 border-slate-500/30',
    channelType: 'SOCIAL',
  },
  THREADS: {
    label: 'Threads',
    color: '#a855f7',
    badgeClass: 'bg-purple-500/15 text-purple-400 border-purple-500/30',
    channelType: 'SOCIAL',
  },
  WHATSAPP: {
    label: 'WhatsApp Business',
    color: '#10b981',
    badgeClass: 'bg-emerald-500/15 text-emerald-600 border-emerald-500/30',
    channelType: 'MESSAGING',
  },
};
