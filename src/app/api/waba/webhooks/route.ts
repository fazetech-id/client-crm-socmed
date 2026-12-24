import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession, hasPermission } from '@/lib/auth';

export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const socialAccountId = req.nextUrl.searchParams.get('socialAccountId')?.trim() || '';
  const status = req.nextUrl.searchParams.get('status')?.trim() || 'ALL';

  const where: Record<string, unknown> = {};
  if (socialAccountId && socialAccountId !== 'ALL') {
    where.socialAccountId = socialAccountId;
  }
  if (status !== 'ALL') {
    where.status = status;
  }

  const logs = await prisma.wabaWebhookLog.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    take: 50,
    include: {
      socialAccount: { select: { id: true, displayName: true, handle: true } },
    },
  });

  return NextResponse.json({ data: logs });
}

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (
    !hasPermission(session, 'channels.manage') &&
    !hasPermission(session, 'inbox.reply') &&
    !hasPermission(session, 'crm.contacts.write')
  ) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const socialAccountId = String(body.socialAccountId || '').trim();
    if (!socialAccountId || socialAccountId === 'ALL') {
      return NextResponse.json({ error: 'Pilih akun WABA spesifik.' }, { status: 400 });
    }

    const log = await prisma.wabaWebhookLog.create({
      data: {
        socialAccountId,
        eventType: String(body.eventType || 'MESSAGE_STATUS').toUpperCase(),
        status: String(body.status || 'DELIVERED').toUpperCase(),
        recipientPhone: body.recipientPhone ? String(body.recipientPhone) : '+6281200009999',
        errorCode: body.errorCode ? String(body.errorCode) : null,
        errorMessage: body.errorMessage ? String(body.errorMessage) : null,
        payloadSummary: String(
          body.payloadSummary ||
            `Simulasi webhook Meta Cloud API (${new Date().toLocaleTimeString('id-ID')})`
        ),
      },
      include: {
        socialAccount: { select: { id: true, displayName: true, handle: true } },
      },
    });

    return NextResponse.json({ data: log }, { status: 201 });
  } catch (err) {
    console.error('Error creating webhook log:', err);
    return NextResponse.json({ error: 'Gagal mencatat webhook log.' }, { status: 500 });
  }
}
