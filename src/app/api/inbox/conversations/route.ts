import { NextResponse } from 'next/server';
import { z } from 'zod';
import { ConversationStatus } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';

const createConversationSchema = z.object({
  contactId: z.string().min(1, 'Kontak wajib dipilih'),
  channel: z.string().default('INSTAGRAM'),
  body: z.string().default(''),
  mediaUrl: z.string().optional().nullable(),
  mediaType: z.string().optional().nullable(),
  fileName: z.string().optional().nullable(),
  fileSize: z.number().int().optional().nullable(),
});

export async function GET(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const status = searchParams.get('status') || 'ALL';
  const channel = searchParams.get('channel') || '';
  const search = searchParams.get('search')?.trim() || '';
  const page = Math.max(Number(searchParams.get('page') || 1), 1);
  const pageSize = Math.min(Math.max(Number(searchParams.get('pageSize') || 20), 1), 50);

  const where = {
    ...(status !== 'ALL' ? { status: status as ConversationStatus } : {}),
    ...(channel ? { channel } : {}),
    ...(search
      ? {
          OR: [
            { lastMessagePreview: { contains: search } },
            { contact: { name: { contains: search } } },
            { contact: { company: { contains: search } } },
          ],
        }
      : {}),
  };

  const [total, conversations] = await Promise.all([
    prisma.conversation.count({ where }),
    prisma.conversation.findMany({
      where,
      include: {
        contact: {
          select: { id: true, name: true, company: true, status: true, source: true },
        },
        socialAccount: {
          select: { id: true, displayName: true, handle: true, platform: true },
        },
        assignee: { select: { id: true, name: true } },
        _count: { select: { messages: true } },
      },
      orderBy: { lastMessageAt: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);

  return NextResponse.json({
    conversations,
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

  const contact = await prisma.contact.findUnique({ where: { id: parsed.data.contactId } });
  if (!contact) {
    return NextResponse.json({ error: 'Kontak tidak ditemukan' }, { status: 404 });
  }

  const preview = parsed.data.body.trim()
    ? parsed.data.body.slice(0, 140)
    : parsed.data.fileName
    ? `📎 ${parsed.data.fileName}`
    : 'Media attachment';

  const conversation = await prisma.conversation.create({
    data: {
      contactId: contact.id,
      channel: parsed.data.channel,
      status: ConversationStatus.OPEN,
      unreadCount: 1,
      lastMessagePreview: preview,
      lastMessageAt: new Date(),
      assigneeId: session.id,
      messages: {
        create: {
          direction: 'INBOUND',
          body: parsed.data.body,
          mediaUrl: parsed.data.mediaUrl || null,
          mediaType: parsed.data.mediaType || null,
          fileName: parsed.data.fileName || null,
          fileSize: parsed.data.fileSize || null,
          senderName: contact.name,
        },
      },
    },
    include: {
      contact: {
        select: { id: true, name: true, company: true, status: true, source: true },
      },
      assignee: { select: { id: true, name: true } },
      _count: { select: { messages: true } },
    },
  });

  return NextResponse.json({ conversation }, { status: 201 });
}
