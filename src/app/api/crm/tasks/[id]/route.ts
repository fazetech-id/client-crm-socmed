import { NextResponse } from 'next/server';
import { z } from 'zod';
import { TaskPriority } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { canEditCrm, getSession } from '@/lib/auth';

const updateTaskSchema = z.object({
  title: z.string().min(1).optional(),
  completed: z.boolean().optional(),
  priority: z.nativeEnum(TaskPriority).optional(),
  dueDate: z.string().optional().nullable(),
  assigneeId: z.string().optional(),
  contactId: z.string().optional().nullable(),
  dealId: z.string().optional().nullable(),
});

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await params;
  const task = await prisma.task.findUnique({
    where: { id },
    include: {
      assignee: { select: { id: true, name: true, email: true } },
      contact: { select: { id: true, name: true, company: true, email: true } },
      deal: { select: { id: true, title: true, value: true, stage: true } },
    },
  });

  if (!task) {
    return NextResponse.json({ error: 'Task tidak ditemukan' }, { status: 404 });
  }

  return NextResponse.json({ task });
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
  const parsed = updateTaskSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid payload' }, { status: 400 });
  }

  const { dueDate, contactId, dealId, ...rest } = parsed.data;
  const task = await prisma.task.update({
    where: { id },
    data: {
      ...rest,
      ...(dueDate !== undefined ? { dueDate: dueDate ? new Date(dueDate) : null } : {}),
      ...(contactId !== undefined ? { contactId: contactId || null } : {}),
      ...(dealId !== undefined ? { dealId: dealId || null } : {}),
    },
    include: {
      assignee: { select: { id: true, name: true } },
      contact: { select: { id: true, name: true, company: true } },
      deal: { select: { id: true, title: true } },
    },
  });

  return NextResponse.json({ task });
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!canEditCrm(session.role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const { id } = await params;
  await prisma.task.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
