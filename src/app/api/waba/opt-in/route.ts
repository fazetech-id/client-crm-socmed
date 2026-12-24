import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession, hasPermission } from '@/lib/auth';
import { recordAuditLog } from '@/lib/audit';

export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const search = req.nextUrl.searchParams.get('search')?.trim() || '';
  const status = req.nextUrl.searchParams.get('status')?.trim() || 'ALL';

  const where: Record<string, unknown> = {
    phone: { not: null },
  };

  if (search) {
    where.OR = [
      { name: { contains: search } },
      { phone: { contains: search } },
      { company: { contains: search } },
    ];
  }
  if (status !== 'ALL') {
    where.wabaOptInStatus = status;
  }

  const [contacts, optInCount, optOutCount] = await Promise.all([
    prisma.contact.findMany({
      where,
      orderBy: { updatedAt: 'desc' },
      take: 50,
      select: {
        id: true,
        name: true,
        phone: true,
        company: true,
        status: true,
        wabaOptInStatus: true,
        wabaOptInAt: true,
        wabaOptOutAt: true,
      },
    }),
    prisma.contact.count({ where: { phone: { not: null }, wabaOptInStatus: 'OPT_IN' } }),
    prisma.contact.count({ where: { phone: { not: null }, wabaOptInStatus: 'OPT_OUT' } }),
  ]);

  return NextResponse.json({
    data: contacts,
    summary: {
      optInCount,
      optOutCount,
    },
  });
}

export async function PATCH(req: NextRequest) {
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
    const contactId = String(body.contactId || '').trim();
    const nextStatus = String(body.wabaOptInStatus || '').toUpperCase();

    if (!contactId || !['OPT_IN', 'OPT_OUT'].includes(nextStatus)) {
      return NextResponse.json({ error: 'Parameter opt-in tidak valid.' }, { status: 400 });
    }

    const updated = await prisma.contact.update({
      where: { id: contactId },
      data: {
        wabaOptInStatus: nextStatus,
        ...(nextStatus === 'OPT_IN'
          ? { wabaOptInAt: new Date() }
          : { wabaOptOutAt: new Date() }),
      },
      select: {
        id: true,
        name: true,
        phone: true,
        wabaOptInStatus: true,
      },
    });

    await recordAuditLog({
      userId: session.id,
      userName: session.name,
      action: 'UPDATE',
      entityType: 'WABA_OPT_IN',
      entityId: updated.id,
      summary: `Mengubah status WABA kontak ${updated.name} menjadi ${updated.wabaOptInStatus}`,
    });

    return NextResponse.json({ data: updated });
  } catch (err) {
    console.error('Error updating opt-in status:', err);
    return NextResponse.json({ error: 'Gagal memperbarui status opt-in kontak.' }, { status: 500 });
  }
}
