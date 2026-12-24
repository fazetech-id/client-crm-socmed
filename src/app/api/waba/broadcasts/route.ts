import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession, hasPermission } from '@/lib/auth';
import { recordAuditLog } from '@/lib/audit';
import { getWabaCredentials, sendMetaWabaTemplate } from '@/lib/waba/meta-client';
import { generateNextTicketNumber } from '@/lib/inbox/ticket';

export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = req.nextUrl;
  const socialAccountId = searchParams.get('socialAccountId')?.trim() || '';
  const page = Math.max(1, Number(searchParams.get('page') || 1));
  const limit = Math.min(50, Math.max(1, Number(searchParams.get('limit') || 10)));
  const search = searchParams.get('search')?.trim() || '';
  const status = searchParams.get('status')?.trim() || '';

  const accountScope =
    socialAccountId && socialAccountId !== 'ALL' ? { socialAccountId } : {};

  const where: Record<string, unknown> = { ...accountScope };
  if (search) {
    where.OR = [
      { name: { contains: search } },
      { targetSummary: { contains: search } },
    ];
  }
  if (status && status !== 'ALL') {
    where.status = status;
  }

  const [total, broadcasts, wabaAccounts, templates] = await Promise.all([
    prisma.wabaBroadcast.count({ where }),
    prisma.wabaBroadcast.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
      include: {
        socialAccount: {
          select: { id: true, displayName: true, handle: true },
        },
        template: {
          select: { id: true, name: true, category: true, language: true },
        },
        createdBy: {
          select: { id: true, name: true },
        },
      },
    }),
    prisma.socialAccount.findMany({
      where: { platform: 'WHATSAPP' },
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        displayName: true,
        handle: true,
        category: true,
        isConnected: true,
      },
    }),
    prisma.wabaTemplate.findMany({
      where: accountScope,
      select: { id: true, status: true },
    }),
  ]);

  const allBroadcasts = await prisma.wabaBroadcast.aggregate({
    where: accountScope,
    _sum: {
      totalRecipients: true,
      sentCount: true,
      deliveredCount: true,
      readCount: true,
      failedCount: true,
    },
  });

  return NextResponse.json({
    data: broadcasts,
    wabaAccounts,
    pagination: {
      page,
      pageSize: limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
    summary: {
      totalBroadcasts: total,
      approvedTemplates: templates.filter((t) => t.status === 'APPROVED').length,
      totalTemplates: templates.length,
      activeWabaChannels: wabaAccounts.filter((a) => a.isConnected).length,
      totalSent: allBroadcasts._sum.sentCount || 0,
      totalDelivered: allBroadcasts._sum.deliveredCount || 0,
      totalRead: allBroadcasts._sum.readCount || 0,
      totalFailed: allBroadcasts._sum.failedCount || 0,
    },
  });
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
    const name = String(body.name || '').trim();
    const templateId = String(body.templateId || '').trim();
    const targetType = String(body.targetType || 'ALL').toUpperCase();
    const targetValue = String(body.targetValue || '').trim();
    const scheduledAtRaw = body.scheduledAt ? String(body.scheduledAt) : null;

    if (!name || !templateId) {
      return NextResponse.json(
        { error: 'Nama campaign dan template WABA wajib dipilih.' },
        { status: 400 }
      );
    }

    const template = await prisma.wabaTemplate.findUnique({ where: { id: templateId } });
    if (!template) {
      return NextResponse.json({ error: 'Template tidak ditemukan.' }, { status: 404 });
    }
    if (template.status !== 'APPROVED') {
      return NextResponse.json(
        { error: 'Hanya template berstatus APPROVED yang dapat digunakan untuk broadcast.' },
        { status: 400 }
      );
    }

    const contactWhere: Record<string, unknown> = {
      phone: { not: null },
      wabaOptInStatus: 'OPT_IN',
    };
    let targetSummary = 'Semua Kontak (dengan nomor WhatsApp)';

    if (targetType === 'STATUS' && targetValue) {
      contactWhere.status = targetValue;
      targetSummary = `Status Lead: ${targetValue}`;
    } else if (targetType === 'SOURCE' && targetValue) {
      contactWhere.source = targetValue;
      targetSummary = `Sumber Channel: ${targetValue}`;
    } else if (targetType === 'TAG' && targetValue) {
      contactWhere.tags = { some: { tagId: targetValue } };
      const tag = await prisma.tag.findUnique({ where: { id: targetValue } });
      targetSummary = `Tag: ${tag?.name || targetValue}`;
    }

    const recipients = await prisma.contact.findMany({
      where: contactWhere,
      select: { id: true, phone: true },
    });
    const recipientCount = recipients.length;
    const isScheduled = Boolean(scheduledAtRaw && new Date(scheduledAtRaw) > new Date());

    let sentCount = 0;
    let failedCount = 0;
    const deliveredCount = 0;
    const readCount = 0;
    let finalStatus = isScheduled ? 'SCHEDULED' : 'COMPLETED';

    if (!isScheduled && recipientCount > 0) {
      const creds = await getWabaCredentials(template.socialAccountId);
      if (!creds?.phoneNumberId || !creds?.accessToken) {
        return NextResponse.json(
          {
            error:
              'Phone Number ID dan System User Permanent Token WABA belum dikonfigurasi di Channels & Adapters.',
          },
          { status: 400 }
        );
      }

      // Send real WhatsApp templates in batches of 10 and log to each contact's Inbox timeline
      const templatePreview =
        [template.headerText, template.bodyText, template.footerText].filter(Boolean).join('\n\n') ||
        `[Broadcast Template: ${template.name}]`;

      for (let i = 0; i < recipients.length; i += 10) {
        const batch = recipients.slice(i, i + 10);
        const results = await Promise.all(
          batch.map(async (c) => {
            const res = c.phone
              ? await sendMetaWabaTemplate({
                  phoneNumberId: creds.phoneNumberId,
                  accessToken: creds.accessToken,
                  to: c.phone,
                  templateName: template.name,
                  languageCode: template.language,
                })
              : { mode: 'LIVE_META_API' as const, ok: false, messageId: undefined, error: 'Nomor kosong' };

            // Record broadcast message directly in the contact's WhatsApp Inbox conversation
            let conv = await prisma.conversation.findFirst({
              where: {
                contactId: c.id,
                channel: 'WHATSAPP',
                OR: [{ socialAccountId: template.socialAccountId }, { socialAccountId: null }],
              },
              orderBy: { updatedAt: 'desc' },
            });
            if (!conv) {
              conv = await prisma.conversation.create({
                data: {
                  ticketNumber: await generateNextTicketNumber(),
                  contactId: c.id,
                  socialAccountId: template.socialAccountId,
                  channel: 'WHATSAPP',
                  status: 'OPEN',
                  unreadCount: 0,
                  lastMessagePreview: `📢 ${templatePreview.slice(0, 120)}`,
                  lastMessageAt: new Date(),
                },
              });
            } else {
              await prisma.conversation.update({
                where: { id: conv.id },
                data: {
                  socialAccountId: template.socialAccountId,
                  lastMessagePreview: `📢 ${templatePreview.slice(0, 120)}`,
                  lastMessageAt: new Date(),
                },
              });
            }

            await prisma.message.create({
              data: {
                conversationId: conv.id,
                direction: 'OUTBOUND',
                body: templatePreview,
                senderName: `Broadcast: ${name}`,
                senderId: session.id,
                externalMessageId: res.messageId || null,
                deliveryStatus: res.ok ? 'SENT' : 'FAILED',
                deliveryError: res.ok ? null : res.error || 'Gagal kirim broadcast',
              },
            });

            return res;
          })
        );
        for (const r of results) {
          if (r.ok) sentCount += 1;
          else failedCount += 1;
        }
      }

      if (sentCount === 0 && failedCount > 0) {
        finalStatus = 'FAILED';
      }
    }

    const broadcast = await prisma.wabaBroadcast.create({
      data: {
        socialAccountId: template.socialAccountId,
        name,
        templateId,
        targetSummary,
        totalRecipients: recipientCount,
        sentCount,
        deliveredCount,
        readCount,
        failedCount,
        status: finalStatus,
        scheduledAt: scheduledAtRaw ? new Date(scheduledAtRaw) : null,
        sentAt: isScheduled ? null : new Date(),
        createdById: session.id,
      },
      include: {
        template: {
          select: { id: true, name: true, category: true, language: true },
        },
        createdBy: {
          select: { id: true, name: true },
        },
      },
    });

    await recordAuditLog({
      userId: session.id,
      userName: session.name,
      action: 'CREATE',
      entityType: 'WABA_BROADCAST',
      entityId: broadcast.id,
      summary: `Meluncurkan broadcast "${broadcast.name}" (${broadcast.totalRecipients} penerima OPT_IN)`,
    });

    return NextResponse.json({ data: broadcast }, { status: 201 });
  } catch (err) {
    console.error('Error creating WABA broadcast:', err);
    return NextResponse.json(
      { error: 'Gagal membuat broadcast WABA.' },
      { status: 500 }
    );
  }
}
