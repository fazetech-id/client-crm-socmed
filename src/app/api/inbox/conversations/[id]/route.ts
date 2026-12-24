import { NextResponse } from 'next/server';
import { z } from 'zod';
import { ConversationStatus } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';

const updateConversationSchema = z.object({
  status: z.nativeEnum(ConversationStatus).optional(),
  assigneeId: z.string().nullable().optional(),
});

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await params;

  // Mark as read when opened
  const existing = await prisma.conversation.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: 'Percakapan tidak ditemukan' }, { status: 404 });
  }

  if (existing.unreadCount > 0) {
    await prisma.conversation.update({
      where: { id },
      data: { unreadCount: 0 },
    });
  }

  const conversation = await prisma.conversation.findUnique({
    where: { id },
    include: {
      contact: {
        include: {
          tags: { include: { tag: true } },
          deals: { orderBy: { createdAt: 'desc' }, take: 5 },
        },
      },
      socialAccount: {
        select: { id: true, displayName: true, handle: true, platform: true },
      },
      assignee: { select: { id: true, name: true, role: true, avatarUrl: true } },
      messages: {
        include: { sender: { select: { id: true, name: true, avatarUrl: true } } },
        orderBy: { createdAt: 'asc' },
      },
    },
  });

  if (!conversation) {
    return NextResponse.json({ error: 'Percakapan tidak ditemukan' }, { status: 404 });
  }

  let resolvedSocialAccount = conversation.socialAccount;
  if (!resolvedSocialAccount) {
    resolvedSocialAccount = await prisma.socialAccount.findFirst({
      where: { platform: conversation.channel as never },
      orderBy: [{ isConnected: 'desc' }, { createdAt: 'asc' }],
      select: { id: true, displayName: true, handle: true, platform: true },
    });
  }

  return NextResponse.json({
    conversation: {
      ...conversation,
      socialAccount: resolvedSocialAccount,
    },
  });
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await params;
  const body = await request.json();
  const parsed = updateConversationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Data tidak valid' }, { status: 400 });
  }

  const conversation = await prisma.conversation.update({
    where: { id },
    data: parsed.data,
    include: {
      assignee: { select: { id: true, name: true } },
    },
  });

  return NextResponse.json({ conversation });
}
