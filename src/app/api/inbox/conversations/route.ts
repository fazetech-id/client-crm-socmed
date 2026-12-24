import { NextResponse } from 'next/server';
import { z } from 'zod';
import { ConversationStatus } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { getWabaCredentials, sendMetaWabaTemplate } from '@/lib/waba/meta-client';
import { backfillMissingTicketNumbers, generateNextTicketNumber } from '@/lib/inbox/ticket';
import { extractTemplateVariables, interpolateTemplateText } from '@/lib/waba/template-vars';
import { MediaCategory } from '@/lib/storage';

const createConversationSchema = z.object({
  contactId: z.string().optional().nullable(),
  newContactName: z.string().optional().nullable(),
  newContactTarget: z.string().optional().nullable(),
  channel: z.string().default('WHATSAPP'),
  socialAccountId: z.string().optional().nullable(),
  templateId: z.string().optional().nullable(),
  templateVariables: z.record(z.string(), z.string()).optional(),
  body: z.string().default(''),
  mediaUrl: z.string().optional().nullable(),
  mediaType: z.string().optional().nullable(),
  fileName: z.string().optional().nullable(),
  fileSize: z.number().int().optional().nullable(),
});

export async function GET(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  await backfillMissingTicketNumbers();

  const { searchParams } = new URL(request.url);
  const status = searchParams.get('status') || 'ALL';
  const channel = searchParams.get('channel') || '';
  const socialAccountId = searchParams.get('socialAccountId') || '';
  const search = searchParams.get('search')?.trim() || '';
  const page = Math.max(Number(searchParams.get('page') || 1), 1);
  const pageSize = Math.min(Math.max(Number(searchParams.get('pageSize') || 20), 1), 50);

  const where = {
    ...(status !== 'ALL' ? { status: status as ConversationStatus } : {}),
    ...(channel ? { channel } : {}),
    ...(socialAccountId ? { socialAccountId } : {}),
    ...(search
      ? {
          OR: [
            { ticketNumber: { contains: search } },
            { lastMessagePreview: { contains: search } },
            { contact: { name: { contains: search } } },
            { contact: { company: { contains: search } } },
          ],
        }
      : {}),
  };

  const [total, conversations, socialAccounts] = await Promise.all([
    prisma.conversation.count({ where }),
    prisma.conversation.findMany({
      where,
      include: {
        contact: {
          select: { id: true, name: true, company: true, status: true, source: true, avatarUrl: true },
        },
        socialAccount: {
          select: { id: true, displayName: true, handle: true, platform: true },
        },
        assignee: { select: { id: true, name: true, avatarUrl: true } },
        _count: { select: { messages: true } },
      },
      orderBy: { lastMessageAt: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.socialAccount.findMany({
      orderBy: [{ isConnected: 'desc' }, { createdAt: 'asc' }],
      select: { id: true, displayName: true, handle: true, platform: true },
    }),
  ]);

  const fallbackByPlatform = new Map<
    string,
    { id: string; displayName: string; handle: string; platform: string }
  >();
  for (const acc of socialAccounts) {
    if (!fallbackByPlatform.has(acc.platform)) {
      fallbackByPlatform.set(acc.platform, acc);
    }
  }

  const enrichedConversations = conversations.map((c) => ({
    ...c,
    socialAccount: c.socialAccount || fallbackByPlatform.get(c.channel) || null,
  }));

  return NextResponse.json({
    conversations: enrichedConversations,
    accounts: socialAccounts,
    meta: {
      page,
      pageSize,
      total,
      hasMore: page * pageSize < total,
    },
  });
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await request.json();
  const parsed = createConversationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Payload tidak valid' },
      { status: 400 }
    );
  }

  let contact = parsed.data.contactId
    ? await prisma.contact.findUnique({ where: { id: parsed.data.contactId } })
    : null;

  if (!contact) {
    const rawTarget = parsed.data.newContactTarget?.trim() || '';
    if (!rawTarget) {
      return NextResponse.json(
        { error: 'Pilih kontak CRM atau masukkan nomor/tujuan baru.' },
        { status: 400 }
      );
    }

    if (parsed.data.channel === 'WHATSAPP') {
      let normalizedPhone = rawTarget.replace(/[^0-9+]/g, '');
      if (normalizedPhone.startsWith('0')) {
        normalizedPhone = `+62${normalizedPhone.slice(1)}`;
      } else if (!normalizedPhone.startsWith('+')) {
        normalizedPhone = `+${normalizedPhone}`;
      }

      contact = await prisma.contact.findFirst({
        where: { phone: { contains: normalizedPhone.slice(-8) } },
      });
      if (!contact) {
        contact = await prisma.contact.create({
          data: {
            name: parsed.data.newContactName?.trim() || normalizedPhone,
            phone: normalizedPhone,
            source: 'WHATSAPP',
            ownerId: session.id,
          },
        });
      }
    } else {
      contact = await prisma.contact.create({
        data: {
          name: parsed.data.newContactName?.trim() || rawTarget,
          source: parsed.data.channel,
          notes: `Handle ${parsed.data.channel}: ${rawTarget}`,
          ownerId: session.id,
        },
      });
    }
  }

  let resolvedSocialAccountId: string | null = parsed.data.socialAccountId || null;
  let messageBody = parsed.data.body;
  let externalMessageId: string | null = null;
  let deliveryStatus = 'SENT';

  if (parsed.data.channel === 'WHATSAPP') {
    if (!contact.phone) {
      return NextResponse.json(
        { error: 'Kontak ini belum memiliki nomor WhatsApp.' },
        { status: 400 }
      );
    }
    if (!parsed.data.templateId) {
      return NextResponse.json(
        {
          error:
            'Untuk memulai chat WhatsApp duluan ke client, wajib memilih Template WABA berstatus APPROVED.',
        },
        { status: 400 }
      );
    }

    const template = await prisma.wabaTemplate.findUnique({
      where: { id: parsed.data.templateId },
    });
    if (!template || template.status !== 'APPROVED') {
      return NextResponse.json(
        { error: 'Template WABA tidak ditemukan atau belum berstatus APPROVED.' },
        { status: 400 }
      );
    }

    resolvedSocialAccountId = resolvedSocialAccountId || template.socialAccountId;
    const creds = await getWabaCredentials(resolvedSocialAccountId);
    if (!creds?.phoneNumberId || !creds?.accessToken) {
      return NextResponse.json(
        {
          error:
            'Phone Number ID dan System User Permanent Token WABA belum lengkap di Channels & Adapters.',
        },
        { status: 400 }
      );
    }

    const varNames = extractTemplateVariables(template.headerText, template.bodyText);
    const varMap = parsed.data.templateVariables || {};
    const bodyVariables = varNames.map((name) => ({
      name,
      value: varMap[name] ?? '',
    }));

    let headerMedia: { mediaUrl: string; mediaType: MediaCategory; fileName?: string | null } | null = null;
    if (parsed.data.mediaUrl && parsed.data.mediaType) {
      const publicUrl = parsed.data.mediaUrl.startsWith('http')
        ? parsed.data.mediaUrl
        : new URL(parsed.data.mediaUrl, request.url).toString();
      headerMedia = {
        mediaUrl: publicUrl,
        mediaType: parsed.data.mediaType as MediaCategory,
        fileName: parsed.data.fileName,
      };
    }

    const acceptsHeaderMedia = ['IMAGE', 'VIDEO', 'DOCUMENT'].includes(template.headerFormat);
    const sendRes = await sendMetaWabaTemplate({
      phoneNumberId: creds.phoneNumberId,
      accessToken: creds.accessToken,
      to: contact.phone,
      templateName: template.name,
      languageCode: template.language,
      category: template.category,
      buttonType: template.buttonType,
      bodyVariables,
      headerMedia: acceptsHeaderMedia ? headerMedia : null,
    });
    if (!sendRes.ok) {
      return NextResponse.json(
        { error: sendRes.error || 'Gagal mengirim template WABA ke Meta.' },
        { status: 400 }
      );
    }

    externalMessageId = sendRes.messageId || null;
    deliveryStatus = 'SENT';
    if (!messageBody.trim()) {
      messageBody = [
        interpolateTemplateText(template.headerText, varMap),
        interpolateTemplateText(template.bodyText, varMap),
        template.footerText,
      ]
        .filter(Boolean)
        .join('\n\n');
    }
  }

  const preview = messageBody.trim()
    ? messageBody.slice(0, 140)
    : parsed.data.fileName
    ? `📎 ${parsed.data.fileName}`
    : 'Media attachment';

  const existingConv = await prisma.conversation.findFirst({
    where: {
      contactId: contact.id,
      channel: parsed.data.channel,
      ...(resolvedSocialAccountId
        ? { OR: [{ socialAccountId: resolvedSocialAccountId }, { socialAccountId: null }] }
        : {}),
    },
    orderBy: { updatedAt: 'desc' },
  });

  const conversation = existingConv
    ? await prisma.conversation.update({
        where: { id: existingConv.id },
        data: {
          socialAccountId: resolvedSocialAccountId ?? existingConv.socialAccountId,
          status: ConversationStatus.OPEN,
          lastMessagePreview: preview,
          lastMessageAt: new Date(),
          assigneeId: existingConv.assigneeId || session.id,
          messages: {
            create: {
              direction: 'OUTBOUND',
              body: messageBody,
              mediaUrl: parsed.data.mediaUrl || null,
              mediaType: parsed.data.mediaType || null,
              fileName: parsed.data.fileName || null,
              fileSize: parsed.data.fileSize || null,
              externalMessageId,
              deliveryStatus,
              senderName: session.name,
              senderId: session.id,
            },
          },
        },
        include: {
          contact: {
            select: { id: true, name: true, company: true, status: true, source: true, avatarUrl: true },
          },
          socialAccount: { select: { id: true, displayName: true, handle: true, platform: true } },
          assignee: { select: { id: true, name: true, avatarUrl: true } },
          _count: { select: { messages: true } },
        },
      })
    : await prisma.conversation.create({
        data: {
          ticketNumber: await generateNextTicketNumber(),
          contactId: contact.id,
          socialAccountId: resolvedSocialAccountId,
          channel: parsed.data.channel,
          status: ConversationStatus.OPEN,
          unreadCount: 0,
          lastMessagePreview: preview,
          lastMessageAt: new Date(),
          assigneeId: session.id,
          messages: {
            create: {
              direction: 'OUTBOUND',
              body: messageBody,
              mediaUrl: parsed.data.mediaUrl || null,
              mediaType: parsed.data.mediaType || null,
              fileName: parsed.data.fileName || null,
              fileSize: parsed.data.fileSize || null,
              externalMessageId,
              deliveryStatus,
              senderName: session.name,
              senderId: session.id,
            },
          },
        },
        include: {
          contact: {
            select: { id: true, name: true, company: true, status: true, source: true, avatarUrl: true },
          },
          socialAccount: { select: { id: true, displayName: true, handle: true, platform: true } },
          assignee: { select: { id: true, name: true, avatarUrl: true } },
          _count: { select: { messages: true } },
        },
      });

  return NextResponse.json({ conversation }, { status: 201 });
}
