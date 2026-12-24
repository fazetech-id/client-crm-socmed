import { prisma } from '@/lib/prisma';

export async function generateNextTicketNumber(): Promise<string> {
  const existing = await prisma.conversation.findMany({
    where: { ticketNumber: { not: null } },
    select: { ticketNumber: true },
  });

  let maxNum = 0;
  for (const row of existing) {
    const match = row.ticketNumber?.match(/(\d+)$/);
    if (match) {
      const n = Number(match[1]);
      if (!Number.isNaN(n) && n > maxNum) maxNum = n;
    }
  }

  return `TCK-${String(maxNum + 1).padStart(4, '0')}`;
}

export async function backfillMissingTicketNumbers(): Promise<void> {
  const missing = await prisma.conversation.findMany({
    where: { ticketNumber: null },
    orderBy: { createdAt: 'asc' },
    select: { id: true },
  });
  if (missing.length === 0) return;

  const existing = await prisma.conversation.findMany({
    where: { ticketNumber: { not: null } },
    select: { ticketNumber: true },
  });

  let maxNum = 0;
  for (const row of existing) {
    const match = row.ticketNumber?.match(/(\d+)$/);
    if (match) {
      const n = Number(match[1]);
      if (!Number.isNaN(n) && n > maxNum) maxNum = n;
    }
  }

  for (const conv of missing) {
    maxNum += 1;
    await prisma.conversation.update({
      where: { id: conv.id },
      data: { ticketNumber: `TCK-${String(maxNum).padStart(4, '0')}` },
    });
  }
}
