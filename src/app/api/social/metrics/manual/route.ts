import { NextResponse } from 'next/server';
import { z } from 'zod';
import { MetricSourceType } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { canEditSocial, getSession } from '@/lib/auth';

const manualMetricSchema = z.object({
  accountId: z.string().min(1),
  date: z.string().refine((v) => !Number.isNaN(Date.parse(v)), 'Tanggal tidak valid'),
  followers: z.coerce.number().int().min(0),
  followersGained: z.coerce.number().int().default(0),
  impressions: z.coerce.number().int().min(0).default(0),
  reach: z.coerce.number().int().min(0).default(0),
  engagements: z.coerce.number().int().min(0).default(0),
  profileViews: z.coerce.number().int().min(0).default(0),
  clicks: z.coerce.number().int().min(0).default(0),
});

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!canEditSocial(session.role)) {
    return NextResponse.json({ error: 'Forbidden: hanya Admin atau Marketing' }, { status: 403 });
  }

  const body = await request.json();
  const parsed = manualMetricSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid payload' }, { status: 400 });
  }

  const normalizedDate = new Date(parsed.data.date);
  normalizedDate.setUTCHours(0, 0, 0, 0);

  const metric = await prisma.socialMetricDaily.upsert({
    where: {
      accountId_date: {
        accountId: parsed.data.accountId,
        date: normalizedDate,
      },
    },
    update: {
      followers: parsed.data.followers,
      followersGained: parsed.data.followersGained,
      impressions: parsed.data.impressions,
      reach: parsed.data.reach,
      engagements: parsed.data.engagements,
      profileViews: parsed.data.profileViews,
      clicks: parsed.data.clicks,
      sourceType: MetricSourceType.MANUAL,
    },
    create: {
      accountId: parsed.data.accountId,
      date: normalizedDate,
      followers: parsed.data.followers,
      followersGained: parsed.data.followersGained,
      impressions: parsed.data.impressions,
      reach: parsed.data.reach,
      engagements: parsed.data.engagements,
      profileViews: parsed.data.profileViews,
      clicks: parsed.data.clicks,
      sourceType: MetricSourceType.MANUAL,
    },
  });

  await prisma.socialAccount.update({
    where: { id: parsed.data.accountId },
    data: { lastSyncedAt: new Date() },
  });

  return NextResponse.json({ metric }, { status: 201 });
}
