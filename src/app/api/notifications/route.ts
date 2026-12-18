import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';

export interface NotificationItem {
  id: string;
  type: 'INBOX' | 'TASK' | 'WABA';
  title: string;
  subtitle: string;
  href: string;
  createdAt: string;
}

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(23, 59, 59, 999);

  const [unreadConvs, dueTasks, failedWaba] = await Promise.all([
    prisma.conversation.findMany({
      where: { unreadCount: { gt: 0 } },
      orderBy: { lastMessageAt: 'desc' },
      take: 5,
      include: { contact: { select: { name: true } } },
    }),
    prisma.task.findMany({
      where: { completed: false, dueDate: { lte: tomorrow } },
      orderBy: { dueDate: 'asc' },
      take: 5,
    }),
    prisma.wabaWebhookLog.findMany({
      where: { status: 'FAILED' },
      orderBy: { createdAt: 'desc' },
      take: 3,
    }),
  ]);

  const items: NotificationItem[] = [
    ...unreadConvs.map((c) => ({
      id: `inbox-${c.id}`,
      type: 'INBOX' as const,
      title: `Pesan baru dari ${c.contact.name}`,
      subtitle: `${c.channel} · ${c.unreadCount} pesan belum dibaca`,
      href: '/inbox',
      createdAt: c.lastMessageAt.toISOString(),
    })),
    ...dueTasks.map((t) => ({
      id: `task-${t.id}`,
      type: 'TASK' as const,
      title: `Follow-up: ${t.title}`,
      subtitle: t.dueDate ? `Jatuh tempo ${t.dueDate.toLocaleDateString('id-ID')}` : 'Prioritas aktif',
      href: '/crm/tasks',
      createdAt: (t.dueDate || t.createdAt).toISOString(),
    })),
    ...failedWaba.map((w) => ({
      id: `waba-${w.id}`,
      type: 'WABA' as const,
      title: `WABA Gagal Kirim (${w.recipientPhone || 'Nomor'})`,
      subtitle: w.errorMessage || w.payloadSummary,
      href: '/waba',
      createdAt: w.createdAt.toISOString(),
    })),
  ];

  return NextResponse.json({
    unreadCount: items.length,
    items: items.slice(0, 10),
  });
}
