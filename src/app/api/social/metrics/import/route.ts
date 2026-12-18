import { NextResponse } from 'next/server';
import { MetricSourceType } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { canEditSocial, getSession } from '@/lib/auth';
import { parseSocialMetricsCsv, SOCIAL_CSV_TEMPLATE } from '@/lib/social/csv-importer';

export async function GET() {
  return new NextResponse(SOCIAL_CSV_TEMPLATE, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="social-metrics-template.csv"',
    },
  });
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!canEditSocial(session.role)) {
    return NextResponse.json({ error: 'Forbidden: hanya Admin atau Marketing' }, { status: 403 });
  }

  try {
    const body = await request.json();
    const { accountId, csvContent } = body as { accountId?: string; csvContent?: string };

    if (!accountId || !csvContent) {
      return NextResponse.json({ error: 'accountId dan csvContent wajib diisi' }, { status: 400 });
    }

    const { rows, errors } = parseSocialMetricsCsv(csvContent);
    if (rows.length === 0) {
      return NextResponse.json(
        { error: errors[0] || 'Tidak ada baris CSV yang valid' },
        { status: 400 }
      );
    }

    let importedCount = 0;
    for (const row of rows) {
      const normalizedDate = new Date(row.date);
      normalizedDate.setUTCHours(0, 0, 0, 0);

      await prisma.socialMetricDaily.upsert({
        where: {
          accountId_date: {
            accountId,
            date: normalizedDate,
          },
        },
        update: {
          followers: row.followers,
          followersGained: row.followersGained,
          impressions: row.impressions,
          reach: row.reach,
          engagements: row.engagements,
          profileViews: row.profileViews,
          clicks: row.clicks,
          sourceType: MetricSourceType.CSV,
        },
        create: {
          accountId,
          date: normalizedDate,
          followers: row.followers,
          followersGained: row.followersGained,
          impressions: row.impressions,
          reach: row.reach,
          engagements: row.engagements,
          profileViews: row.profileViews,
          clicks: row.clicks,
          sourceType: MetricSourceType.CSV,
        },
      });
      importedCount++;
    }

    await prisma.socialAccount.update({
      where: { id: accountId },
      data: { lastSyncedAt: new Date() },
    });

    return NextResponse.json({ importedCount, warnings: errors });
  } catch (error) {
    console.error('CSV import error:', error);
    return NextResponse.json({ error: 'Gagal memproses file CSV' }, { status: 500 });
  }
}
