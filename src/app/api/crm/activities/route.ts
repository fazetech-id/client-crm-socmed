import { NextResponse } from 'next/server';
import { z } from 'zod';
import { ActivityType } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { canEditCrm, getSession } from '@/lib/auth';

const createActivitySchema = z.object({
  type: z.nativeEnum(ActivityType).default(ActivityType.NOTE),
  description: z.string().min(1, 'Deskripsi aktivitas wajib diisi'),
  contactId: z.string().optional().nullable(),
  dealId: z.string().optional().nullable(),
});

export async function GET(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const contactId = searchParams.get('contactId');
  const dealId = searchParams.get('dealId');

  const activities = await prisma.activity.findMany({
    where: {
      ...(contactId ? { contactId } : {}),
      ...(dealId ? { dealId } : {}),
    },
    include: {
      user: { select: { id: true, name: true } },
      contact: { select: { id: true, name: true } },
      deal: { select: { id: true, title: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: 50,
  });

  return NextResponse.json({ activities });
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!canEditCrm(session.role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const body = await request.json();
  const parsed = createActivitySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid payload' }, { status: 400 });
  }

  const activity = await prisma.activity.create({
    data: {
      type: parsed.data.type,
      description: parsed.data.description,
      contactId: parsed.data.contactId || null,
      dealId: parsed.data.dealId || null,
      userId: session.id,
    },
    include: {
      user: { select: { id: true, name: true } },
    },
  });

  return NextResponse.json({ activity }, { status: 201 });
}
