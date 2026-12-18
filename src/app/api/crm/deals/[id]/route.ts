import { NextResponse } from 'next/server';
import { z } from 'zod';
import { DealStage } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { canDeleteCrm, canEditCrm, getSession } from '@/lib/auth';

const updateDealSchema = z.object({
  title: z.string().min(1).optional(),
  value: z.coerce.number().min(0).optional(),
  stage: z.nativeEnum(DealStage).optional(),
  probability: z.coerce.number().min(0).max(100).optional(),
  position: z.coerce.number().int().optional(),
  expectedCloseDate: z.string().optional().nullable(),
  contactId: z.string().optional(),
  ownerId: z.string().optional(),
});

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await params;
  const deal = await prisma.deal.findUnique({
    where: { id },
    include: {
      contact: {
        select: { id: true, name: true, company: true, email: true, phone: true, source: true, status: true },
      },
      owner: { select: { id: true, name: true, email: true } },
      activities: {
        include: { user: { select: { id: true, name: true } } },
        orderBy: { createdAt: 'desc' },
      },
      tasks: {
        include: { assignee: { select: { id: true, name: true } } },
        orderBy: { dueDate: 'asc' },
      },
    },
  });

  if (!deal) {
    return NextResponse.json({ error: 'Deal tidak ditemukan' }, { status: 404 });
  }

  return NextResponse.json({ deal });
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!canEditCrm(session.role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const { id } = await params;
  const body = await request.json();
  const parsed = updateDealSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Data deal tidak valid' }, { status: 400 });
  }

  const { expectedCloseDate, ...rest } = parsed.data;
  const deal = await prisma.deal.update({
    where: { id },
    data: {
      ...rest,
      ...(expectedCloseDate !== undefined
        ? { expectedCloseDate: expectedCloseDate ? new Date(expectedCloseDate) : null }
        : {}),
    },
    include: {
      contact: { select: { id: true, name: true, company: true, source: true } },
      owner: { select: { id: true, name: true } },
    },
  });

  return NextResponse.json({ deal });
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!canDeleteCrm(session.role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const { id } = await params;
  await prisma.deal.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
