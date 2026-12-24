import { NextResponse } from 'next/server';
import { z } from 'zod';
import { MessageDirection } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { sendMetaWabaMedia, sendMetaWabaTemplate, sendMetaWabaText } from '@/lib/waba/meta-client';
import { extractTemplateVariables } from '@/lib/waba/template-vars';
import { MediaCategory } from '@/lib/storage';

const createMessageSchema = z.object({
  body: z.string().default(''),
  direction: z.nativeEnum(MessageDirection).default(MessageDirection.OUTBOUND),
  isInternalNote: z.boolean().default(false),
  wabaTemplateId: z.string().optional().nullable(),
  templateVariables: z.record(z.string(), z.string()).optional(),
  mediaUrl: z.string().optional().nullable(),
  mediaType: z.string().optional().nullable(),
  fileName: z.string().optional().nullable(),
  fileSize: z.number().int().optional().nullable(),
});

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await params;
  const body = await request.json();
  const parsed = createMessageSchema.safeParse(body);
  if (!parsed.success || (!parsed.data.body.trim() && !parsed.data.mediaUrl)) {
    return NextResponse.json(
      { error: 'Pesan atau lampiran media tidak boleh kosong' },
      { status: 400 }
    );
  }

  const conv = await prisma.conversation.findUnique({
    where: { id },
    include: {
      contact: { select: { name: true, phone: true } },
      socialAccount: { select: { id: true, externalAccountId: true, configJson: true } },
    },
  });
  if (!conv) {
    return NextResponse.json({ error: 'Percakapan tidak ditemukan' }, { status: 404 });
  }

  const isInbound = parsed.data.direction === 'INBOUND' && !parsed.data.isInternalNote;

  let externalMessageId: string | null = null;
  let deliveryStatus = 'SENT';
  let deliveryError: string | null = null;

  if (!isInbound && !parsed.data.isInternalNote && conv.channel === 'WHATSAPP') {
    if (!conv.contact.phone) {
      deliveryStatus = 'FAILED';
      deliveryError = 'Kontak tidak memiliki nomor WhatsApp.';
    } else {
      const waAccount =
        conv.socialAccount ||
        (await prisma.socialAccount.findFirst({
          where: { platform: 'WHATSAPP' },
          orderBy: [{ isConnected: 'desc' }, { createdAt: 'asc' }],
          select: { id: true, externalAccountId: true, configJson: true },
        }));

      let liveToken = '';
      if (waAccount?.configJson) {
        try {
          liveToken = (JSON.parse(waAccount.configJson) as { _liveToken?: string })._liveToken || '';
        } catch {
          liveToken = '';
        }
      }

      const textToSend =
        parsed.data.body.trim() ||
        (parsed.data.mediaUrl ? `${parsed.data.fileName || 'Lampiran'}: ${parsed.data.mediaUrl}` : '');

      if (
        waAccount?.externalAccountId &&
        liveToken &&
        (textToSend || parsed.data.wabaTemplateId || parsed.data.mediaUrl)
      ) {
        let sendRes;
        const publicMediaUrl = parsed.data.mediaUrl
          ? parsed.data.mediaUrl.startsWith('http')
            ? parsed.data.mediaUrl
            : new URL(parsed.data.mediaUrl, request.url).toString()
          : null;

        if (parsed.data.wabaTemplateId) {
          const tpl = await prisma.wabaTemplate.findUnique({
            where: { id: parsed.data.wabaTemplateId },
          });
          if (tpl && tpl.status === 'APPROVED') {
            const varNames = extractTemplateVariables(tpl.headerText, tpl.bodyText);
            const varMap = parsed.data.templateVariables || {};
            const acceptsHeaderMedia = ['IMAGE', 'VIDEO', 'DOCUMENT'].includes(tpl.headerFormat);
            sendRes = await sendMetaWabaTemplate({
              phoneNumberId: waAccount.externalAccountId,
              accessToken: liveToken,
              to: conv.contact.phone,
              templateName: tpl.name,
              languageCode: tpl.language,
              category: tpl.category,
              buttonType: tpl.buttonType,
              bodyVariables: varNames.map((name) => ({ name, value: varMap[name] ?? '' })),
              headerMedia:
                acceptsHeaderMedia && publicMediaUrl && parsed.data.mediaType
                  ? {
                      mediaUrl: publicMediaUrl,
                      mediaType: parsed.data.mediaType as MediaCategory,
                      fileName: parsed.data.fileName,
                    }
                  : null,
            });
          } else {
            sendRes = {
              mode: 'LIVE_META_API' as const,
              ok: false,
              error: 'Template WABA tidak valid atau belum APPROVED.',
            };
          }
        } else if (publicMediaUrl && parsed.data.mediaType) {
          sendRes = await sendMetaWabaMedia({
            phoneNumberId: waAccount.externalAccountId,
            accessToken: liveToken,
            to: conv.contact.phone,
            mediaUrl: publicMediaUrl,
            mediaType: parsed.data.mediaType as MediaCategory,
            caption: parsed.data.body.trim() || undefined,
            fileName: parsed.data.fileName,
          });
        } else {
          sendRes = await sendMetaWabaText({
            phoneNumberId: waAccount.externalAccountId,
            accessToken: liveToken,
            to: conv.contact.phone,
            body: textToSend,
          });
        }
        if (sendRes.ok) {
          externalMessageId = sendRes.messageId || null;
          deliveryStatus = 'SENT';
        } else {
          deliveryStatus = 'FAILED';
          deliveryError = sendRes.error || 'Gagal mengirim ke Meta Cloud API.';
        }
      } else {
        deliveryStatus = 'PENDING';
        deliveryError = 'Phone Number ID atau System User Token WABA belum lengkap.';
      }
    }
  }

  const message = await prisma.message.create({
    data: {
      conversationId: id,
      direction: parsed.data.direction,
      body: parsed.data.body,
      mediaUrl: parsed.data.mediaUrl || null,
      mediaType: parsed.data.mediaType || null,
      fileName: parsed.data.fileName || null,
      fileSize: parsed.data.fileSize || null,
      isInternalNote: parsed.data.isInternalNote,
      externalMessageId,
      deliveryStatus,
      deliveryError,
      senderName: isInbound ? conv.contact.name : session.name,
      senderId: isInbound ? null : session.id,
    },
    include: {
      sender: { select: { id: true, name: true } },
    },
  });

  const previewText = parsed.data.body.trim()
    ? parsed.data.body.slice(0, 140)
    : parsed.data.fileName
    ? `📎 ${parsed.data.fileName}`
    : 'Media attachment';

  await prisma.conversation.update({
    where: { id },
    data: {
      lastMessageAt: new Date(),
      ...(!parsed.data.isInternalNote
        ? { lastMessagePreview: previewText }
        : {}),
      ...(isInbound ? { unreadCount: { increment: 1 }, status: 'OPEN' } : {}),
    },
  });

  return NextResponse.json({ message }, { status: 201 });
}
