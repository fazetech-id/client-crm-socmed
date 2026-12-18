import { describe, it, expect } from 'vitest';
import {
  calculateEngagementRate,
  calculateGrowthPercent,
  aggregateDailyMetrics,
} from './calculator';

describe('social calculator', () => {
  it('calculates engagement rate accurately', () => {
    const er = calculateEngagementRate({
      likes: 400,
      comments: 50,
      shares: 30,
      saves: 20,
      reachOrViews: 10000,
    });
    expect(er).toBe(5);
  });

  it('returns 0 engagement rate when reach is 0', () => {
    expect(
      calculateEngagementRate({ likes: 10, comments: 2, shares: 1, reachOrViews: 0 })
    ).toBe(0);
  });

  it('calculates follower growth percentage', () => {
    expect(calculateGrowthPercent(1100, 1000)).toBe(10);
    expect(calculateGrowthPercent(500, 0)).toBe(100);
  });

  it('aggregates daily metrics across multiple accounts by date', () => {
    const d1 = new Date('2026-12-10T00:00:00.000Z');
    const result = aggregateDailyMetrics([
      { date: d1, followers: 1000, followersGained: 20, impressions: 500, reach: 400, engagements: 30, clicks: 5 },
      { date: d1, followers: 2000, followersGained: 40, impressions: 900, reach: 700, engagements: 50, clicks: 10 },
    ]);
    expect(result).toHaveLength(1);
    expect(result[0]).toEqual({
      date: '2026-12-10',
      followers: 3000,
      followersGained: 60,
      impressions: 1400,
      reach: 1100,
      engagements: 80,
      clicks: 15,
    });
  });
});
