import { NextResponse } from 'next/server';
import { z } from 'zod';
import { DealStage } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { canEditCrm, getSession } from '@/lib/auth';

const createDealSchema = z.object({
  title: z.string().min(1, 'Judul deal wajib diisi'),
  value: z.coerce.number().min(0).default(0),
  currency: z.string().default('IDR'),
  stage: z.nativeEnum(DealStage).default(DealStage.NEW),
  probability: z.coerce.number().min(0).max(100).default(20),
  expectedCloseDate: z.string().optional().nullable(),
  contactId: z.string().min(1, 'Kontak wajib dipilih'),
  ownerId: z.string().optional().nullable(),
});

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const deals = await prisma.deal.findMany({
    include: {
      contact: { select: { id: true, name: true, company: true, source: true } },
      owner: { select: { id: true, name: true } },
    },
    orderBy: [{ position: 'asc' }, { createdAt: 'desc' }],
  });

  return NextResponse.json({ deals });
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!canEditCrm(session.role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const body = await request.json();
  const parsed = createDealSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid payload' }, { status: 400 });
  }

  const deal = await prisma.deal.create({
    data: {
      title: parsed.data.title,
      value: parsed.data.value,
      currency: parsed.data.currency,
      stage: parsed.data.stage,
      probability: parsed.data.probability,
      expectedCloseDate: parsed.data.expectedCloseDate ? new Date(parsed.data.expectedCloseDate) : null,
      contactId: parsed.data.contactId,
      ownerId: parsed.data.ownerId || session.id,
    },
    include: {
      contact: { select: { id: true, name: true, company: true, source: true } },
      owner: { select: { id: true, name: true } },
    },
  });

  return NextResponse.json({ deal }, { status: 201 });
}
