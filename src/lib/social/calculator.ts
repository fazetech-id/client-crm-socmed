export function calculateEngagementRate(params: {
  likes: number;
  comments: number;
  shares: number;
  saves?: number;
  reachOrViews: number;
}): number {
  const { likes, comments, shares, saves = 0, reachOrViews } = params;
  if (reachOrViews <= 0) return 0;
  const totalInteractions = likes + comments + shares + saves;
  return Number(((totalInteractions / reachOrViews) * 100).toFixed(2));
}

export function calculateGrowthPercent(current: number, previous: number): number {
  if (previous <= 0) return current > 0 ? 100 : 0;
  return Number((((current - previous) / previous) * 100).toFixed(2));
}

export interface RawDailyMetric {
  date: Date;
  followers: number;
  followersGained: number;
  impressions: number;
  reach: number;
  engagements: number;
  clicks: number;
}

export interface AggregatedDay {
  date: string;
  followers: number;
  followersGained: number;
  impressions: number;
  reach: number;
  engagements: number;
  clicks: number;
}

export function aggregateDailyMetrics(rows: RawDailyMetric[]): AggregatedDay[] {
  const map = new Map<string, AggregatedDay>();

  for (const row of rows) {
    const dateKey = row.date.toISOString().slice(0, 10);
    const existing = map.get(dateKey);
    if (!existing) {
      map.set(dateKey, {
        date: dateKey,
        followers: row.followers,
        followersGained: row.followersGained,
        impressions: row.impressions,
        reach: row.reach,
        engagements: row.engagements,
        clicks: row.clicks,
      });
    } else {
      existing.followers += row.followers;
      existing.followersGained += row.followersGained;
      existing.impressions += row.impressions;
      existing.reach += row.reach;
      existing.engagements += row.engagements;
      existing.clicks += row.clicks;
    }
  }

  return Array.from(map.values()).sort((a, b) => a.date.localeCompare(b.date));
}
