import { NextResponse } from 'next/server';
import { z } from 'zod';
import { MessageDirection } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';

const createMessageSchema = z.object({
  body: z.string().default(''),
  direction: z.nativeEnum(MessageDirection).default(MessageDirection.OUTBOUND),
  isInternalNote: z.boolean().default(false),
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
    include: { contact: { select: { name: true } } },
  });
  if (!conv) {
    return NextResponse.json({ error: 'Percakapan tidak ditemukan' }, { status: 404 });
  }

  const isInbound = parsed.data.direction === 'INBOUND' && !parsed.data.isInternalNote;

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
