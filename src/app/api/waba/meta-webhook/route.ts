import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import {
  downloadMetaWabaMedia,
  getWabaCredentials,
  sendMetaWabaText,
} from '@/lib/waba/meta-client';
import { MediaCategory } from '@/lib/storage';
import { generateNextTicketNumber } from '@/lib/inbox/ticket';

/**
 * Meta Cloud API Webhook Verification (GET)
 * Checks hub.verify_token against any configured WabaAccountConfig.webhookVerifyToken.
 */
export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl;
  const mode = searchParams.get('hub.mode');
  const token = searchParams.get('hub.verify_token');
  const challenge = searchParams.get('hub.challenge');

  if (mode === 'subscribe' && token && challenge) {
    const envVerifyToken = process.env.META_WEBHOOK_VERIFY_TOKEN?.trim();
    if (envVerifyToken && token === envVerifyToken) {
      return new NextResponse(challenge, {
        status: 200,
        headers: { 'Content-Type': 'text/plain' },
      });
    }

    const matchedConfig = await prisma.wabaAccountConfig.findFirst({
      where: { webhookVerifyToken: token },
      select: { id: true },
    });

    let matchedChannel = false;
    if (!matchedConfig) {
      const waAccounts = await prisma.socialAccount.findMany({
        where: { platform: 'WHATSAPP' },
        select: { configJson: true },
      });
      matchedChannel = waAccounts.some((acc) => {
        if (!acc.configJson) return false;
        try {
          const parsed = JSON.parse(acc.configJson) as Record<string, string>;
          return parsed.webhookVerifyToken === token;
        } catch {
          return false;
        }
      });
    }

    if (matchedConfig || matchedChannel) {
      return new NextResponse(challenge, {
        status: 200,
        headers: { 'Content-Type': 'text/plain' },
      });
    }
  }

  return NextResponse.json({ error: 'Forbidden: invalid verify token' }, { status: 403 });
}

/**
 * Meta Cloud API Webhook Receiver (POST)
 * Processes message delivery statuses and inbound messages (including STOP -> OPT_OUT).
 */
export async function POST(req: NextRequest) {
  try {
    const payload = await req.json();
    const entries = Array.isArray(payload?.entry) ? payload.entry : [];

    for (const entry of entries) {
      const changes = Array.isArray(entry?.changes) ? entry.changes : [];
      for (const change of changes) {
        const value = change?.value;
        if (!value) continue;

        const phoneNumberId = value?.metadata?.phone_number_id
          ? String(value.metadata.phone_number_id)
          : null;

        let wabaAccount = phoneNumberId
          ? await prisma.socialAccount.findFirst({
            where: { platform: 'WHATSAPP', externalAccountId: phoneNumberId },
            select: { id: true },
          })
          : null;

        // Fallback to first connected WHATSAPP account (important for Meta Dashboard "Test" webhooks which use dummy phone_number_id)
        if (!wabaAccount) {
          wabaAccount = await prisma.socialAccount.findFirst({
            where: { platform: 'WHATSAPP' },
            orderBy: { createdAt: 'asc' },
            select: { id: true },
          });
        }

        if (!wabaAccount) {
          await prisma.auditLog.create({
            data: {
              userName: 'Meta Webhook',
              action: 'CREATE',
              entityType: 'WABA_WEBHOOK_UNMATCHED',
              summary: `Webhook diterima (${String(change?.field || 'unknown')}), tetapi belum ada channel WhatsApp di Channels & Adapters.`,
            },
          });
          continue;
        }

        const statuses = Array.isArray(value?.statuses) ? value.statuses : [];
        for (const st of statuses) {
          const firstError = Array.isArray(st?.errors) ? st.errors[0] : null;
          const nextStatus = String(st?.status || 'DELIVERED').toUpperCase();
          await prisma.wabaWebhookLog.create({
            data: {
              socialAccountId: wabaAccount.id,
              eventType: 'MESSAGE_STATUS',
              status: nextStatus,
              recipientPhone: st?.recipient_id ? String(st.recipient_id) : null,
              errorCode: firstError?.code ? String(firstError.code) : null,
              errorMessage: firstError?.title ? String(firstError.title) : null,
              payloadSummary: `Meta Webhook Status: ${st?.status || 'unknown'} (${st?.id || 'wamid'})`,
            },
          });

          if (st?.id) {
            await prisma.message.updateMany({
              where: { externalMessageId: String(st.id) },
              data: {
                deliveryStatus: nextStatus,
                ...(firstError?.title ? { deliveryError: String(firstError.title) } : {}),
              },
            });
          }
        }

        const messages = Array.isArray(value?.messages) ? value.messages : [];
        const waContacts = Array.isArray(value?.contacts) ? value.contacts : [];
        for (const msg of messages) {
          const from = msg?.from ? String(msg.from) : '';
          const msgType = String(msg?.type || 'text').toLowerCase();
          const mediaPayload = msg?.[msgType] as
            | { id?: string; caption?: string; filename?: string }
            | undefined;

          const textBody = msg?.text?.body
            ? String(msg.text.body)
            : msg?.button?.text
              ? String(msg.button.text)
              : mediaPayload?.caption
                ? String(mediaPayload.caption)
                : msgType === 'text'
                  ? ''
                  : `[${msgType}]`;

          // Download inbound media (image, video, audio, document/pdf) from Meta Graph API
          let savedMedia: {
            mediaUrl: string;
            mediaType: MediaCategory;
            fileName: string;
            fileSize: number;
          } | null = null;
          if (
            mediaPayload?.id &&
            ['image', 'video', 'audio', 'document', 'sticker'].includes(msgType)
          ) {
            const creds = await getWabaCredentials(wabaAccount.id);
            if (creds?.accessToken) {
              const expectedType: MediaCategory =
                msgType === 'video'
                  ? 'VIDEO'
                  : msgType === 'audio'
                    ? 'AUDIO'
                    : msgType === 'document'
                      ? 'DOCUMENT'
                      : 'IMAGE';
              savedMedia = await downloadMetaWabaMedia(
                String(mediaPayload.id),
                creds.accessToken,
                mediaPayload.filename,
                expectedType
              );
            }
          }

          const previewText =
            textBody && !textBody.startsWith('[')
              ? textBody.slice(0, 140)
              : savedMedia
                ? `📎 ${savedMedia.fileName}`
                : textBody.slice(0, 140);

          await prisma.wabaWebhookLog.create({
            data: {
              socialAccountId: wabaAccount.id,
              eventType: 'INBOUND_MESSAGE',
              status: 'RECEIVED',
              recipientPhone: from || null,
              payloadSummary: `Pesan masuk: "${previewText.slice(0, 120)}"`,
            },
          });

          // Auto-create or update Contact + Omnichannel Inbox Conversation & Message
          if (from) {
            const profileName =
              waContacts.find((c: { wa_id?: string; profile?: { name?: string } }) => c?.wa_id === from)
                ?.profile?.name || from;

            let contact = await prisma.contact.findFirst({
              where: { phone: { contains: from.slice(-8) } },
            });
            if (!contact) {
              const fallbackOwner = await prisma.user.findFirst({
                where: { isActive: true },
                orderBy: { createdAt: 'asc' },
                select: { id: true },
              });
              if (fallbackOwner) {
                contact = await prisma.contact.create({
                  data: {
                    name: profileName,
                    phone: from.startsWith('+') ? from : `+${from}`,
                    source: 'WHATSAPP',
                    ownerId: fallbackOwner.id,
                  },
                });
              }
            }

            if (contact) {
              let conv = await prisma.conversation.findFirst({
                where: {
                  contactId: contact.id,
                  channel: 'WHATSAPP',
                  OR: [{ socialAccountId: wabaAccount.id }, { socialAccountId: null }],
                },
                orderBy: { updatedAt: 'desc' },
              });
              if (!conv) {
                conv = await prisma.conversation.create({
                  data: {
                    ticketNumber: await generateNextTicketNumber(),
                    contactId: contact.id,
                    socialAccountId: wabaAccount.id,
                    channel: 'WHATSAPP',
                    status: 'OPEN',
                    unreadCount: 1,
                    lastMessagePreview: previewText,
                    lastMessageAt: new Date(),
                  },
                });
              } else {
                await prisma.conversation.update({
                  where: { id: conv.id },
                  data: {
                    socialAccountId: wabaAccount.id,
                    status: 'OPEN',
                    unreadCount: { increment: 1 },
                    lastMessagePreview: previewText,
                    lastMessageAt: new Date(),
                  },
                });
              }

              await prisma.message.create({
                data: {
                  conversationId: conv.id,
                  direction: 'INBOUND',
                  body: savedMedia && textBody === `[${msgType}]` ? '' : textBody,
                  mediaUrl: savedMedia?.mediaUrl || null,
                  mediaType: savedMedia?.mediaType || null,
                  fileName: savedMedia?.fileName || null,
                  fileSize: savedMedia?.fileSize || null,
                  senderName: profileName,
                },
              });
            }
          }

          // Auto OPT_OUT when contact replies STOP or UNSUBSCRIBE
          if (from && /\b(stop|unsubscribe|berhenti)\b/i.test(textBody)) {
            await prisma.contact.updateMany({
              where: { phone: { contains: from.slice(-8) } },
              data: { wabaOptInStatus: 'OPT_OUT', wabaOptOutAt: new Date() },
            });
          } else if (from && textBody) {
            // Execute active WabaAutoReplyRule (KEYWORD first, then WELCOME)
            const activeRules = await prisma.wabaAutoReplyRule.findMany({
              where: { socialAccountId: wabaAccount.id, isActive: true },
              orderBy: { createdAt: 'asc' },
            });
            const lowerBody = textBody.toLowerCase();
            let matchedRule = activeRules.find((r) => {
              if (r.triggerType !== 'KEYWORD' || !r.keywords) return false;
              return r.keywords
                .split(',')
                .map((k) => k.trim().toLowerCase())
                .filter(Boolean)
                .some((kw) => lowerBody.includes(kw));
            });

            if (!matchedRule) {
              const welcomeRule = activeRules.find((r) => r.triggerType === 'WELCOME');
              if (welcomeRule) {
                const msgCount = await prisma.message.count({
                  where: { conversation: { contact: { phone: { contains: from.slice(-8) } }, channel: 'WHATSAPP' } },
                });
                if (msgCount <= 1) matchedRule = welcomeRule;
              }
            }

            if (matchedRule?.replyText) {
              const creds = await getWabaCredentials(wabaAccount.id);
              if (creds?.phoneNumberId && creds?.accessToken) {
                const autoRes = await sendMetaWabaText({
                  phoneNumberId: creds.phoneNumberId,
                  accessToken: creds.accessToken,
                  to: from,
                  body: matchedRule.replyText,
                });
                if (autoRes.ok) {
                  await prisma.wabaAutoReplyRule.update({
                    where: { id: matchedRule.id },
                    data: { hitCount: { increment: 1 } },
                  });
                  const conv = await prisma.conversation.findFirst({
                    where: { contact: { phone: { contains: from.slice(-8) } }, channel: 'WHATSAPP' },
                    orderBy: { updatedAt: 'desc' },
                  });
                  if (conv) {
                    await prisma.message.create({
                      data: {
                        conversationId: conv.id,
                        direction: 'OUTBOUND',
                        body: matchedRule.replyText,
                        senderName: `Auto-Reply (${matchedRule.name})`,
                        externalMessageId: autoRes.messageId || null,
                        deliveryStatus: 'SENT',
                      },
                    });
                  }
                }
              }
            }
          }
        }

        // Handle Meta WhatsApp Calling Webhook events (field: calls)
        const calls = Array.isArray(value?.calls) ? value.calls : [];
        for (const call of calls) {
          const from = call?.from ? String(call.from) : '';
          const callEvent = String(call?.event || call?.status || 'CALL').toUpperCase();
          const durationSec = Number(call?.duration || 0);
          const summaryText =
            durationSec > 0
              ? `📞 Panggilan WhatsApp (${callEvent}, ${durationSec} detik)`
              : `📞 Panggilan WhatsApp (${callEvent})`;

          await prisma.wabaWebhookLog.create({
            data: {
              socialAccountId: wabaAccount.id,
              eventType: 'WHATSAPP_CALL',
              status: callEvent,
              recipientPhone: from || null,
              payloadSummary: `${summaryText} dari ${from || 'Unknown'}`,
            },
          });

          if (from) {
            const profileName =
              waContacts.find((c: { wa_id?: string; profile?: { name?: string } }) => c?.wa_id === from)
                ?.profile?.name || from;

            let contact = await prisma.contact.findFirst({
              where: { phone: { contains: from.slice(-8) } },
            });
            if (!contact) {
              const fallbackOwner = await prisma.user.findFirst({
                where: { isActive: true },
                orderBy: { createdAt: 'asc' },
                select: { id: true },
              });
              if (fallbackOwner) {
                contact = await prisma.contact.create({
                  data: {
                    name: profileName,
                    phone: from.startsWith('+') ? from : `+${from}`,
                    source: 'WHATSAPP',
                    ownerId: fallbackOwner.id,
                  },
                });
              }
            }

            if (contact) {
              let conv = await prisma.conversation.findFirst({
                where: {
                  contactId: contact.id,
                  channel: 'WHATSAPP',
                  OR: [{ socialAccountId: wabaAccount.id }, { socialAccountId: null }],
                },
                orderBy: { updatedAt: 'desc' },
              });
              if (!conv) {
                conv = await prisma.conversation.create({
                  data: {
                    ticketNumber: await generateNextTicketNumber(),
                    contactId: contact.id,
                    socialAccountId: wabaAccount.id,
                    channel: 'WHATSAPP',
                    status: 'OPEN',
                    unreadCount: 1,
                    lastMessagePreview: summaryText,
                    lastMessageAt: new Date(),
                  },
                });
              } else {
                await prisma.conversation.update({
                  where: { id: conv.id },
                  data: {
                    socialAccountId: wabaAccount.id,
                    status: 'OPEN',
                    unreadCount: { increment: 1 },
                    lastMessagePreview: summaryText,
                    lastMessageAt: new Date(),
                  },
                });
              }

              await prisma.message.create({
                data: {
                  conversationId: conv.id,
                  direction: 'INBOUND',
                  body: summaryText,
                  senderName: profileName,
                },
              });

              await prisma.activity.create({
                data: {
                  type: 'CALL',
                  description: `${summaryText} (${from})`,
                  contactId: contact.id,
                  userId: contact.ownerId,
                },
              });
            }
          }
        }

        // Handle Template Status & Category Updates from Meta
        const fieldName = String(change?.field || '');
        if (fieldName === 'message_template_status_update' && value?.message_template_name) {
          const tplName = String(value.message_template_name);
          const nextStatus = String(value.event || 'PENDING').toUpperCase();
          await prisma.wabaTemplate.updateMany({
            where: { socialAccountId: wabaAccount.id, name: tplName },
            data: { status: nextStatus },
          });
          await prisma.wabaWebhookLog.create({
            data: {
              socialAccountId: wabaAccount.id,
              eventType: 'TEMPLATE_STATUS_UPDATE',
              status: nextStatus,
              payloadSummary: `Status template "${tplName}" diperbarui Meta menjadi ${nextStatus}`,
            },
          });
        } else if (fieldName === 'message_template_category_update' && value?.message_template_name) {
          const tplName = String(value.message_template_name);
          const nextCategory = String(value.new_category || 'MARKETING').toUpperCase();
          await prisma.wabaTemplate.updateMany({
            where: { socialAccountId: wabaAccount.id, name: tplName },
            data: { category: nextCategory },
          });
          await prisma.wabaWebhookLog.create({
            data: {
              socialAccountId: wabaAccount.id,
              eventType: 'TEMPLATE_CATEGORY_UPDATE',
              status: nextCategory,
              payloadSummary: `Kategori template "${tplName}" diubah Meta menjadi ${nextCategory}`,
            },
          });
        } else if (statuses.length === 0 && messages.length === 0 && calls.length === 0) {
          await prisma.wabaWebhookLog.create({
            data: {
              socialAccountId: wabaAccount.id,
              eventType: String(change?.field || 'META_EVENT').toUpperCase(),
              status: 'RECEIVED',
              payloadSummary: `Meta Test/Event (${String(change?.field || 'webhook')}): ${JSON.stringify(value).slice(0, 180)}`,
            },
          });
        }
      }
    }

    return NextResponse.json({ received: true });
  } catch (err) {
    console.error('Error processing Meta WABA webhook:', err);
    return NextResponse.json({ error: 'Invalid webhook payload' }, { status: 400 });
  }
}
