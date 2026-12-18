import { NextResponse } from 'next/server';
import { z } from 'zod';
import { ContactStatus } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { canDeleteCrm, canEditCrm, getSession } from '@/lib/auth';

const updateContactSchema = z.object({
  name: z.string().min(1).optional(),
  email: z.string().email().optional().or(z.literal('')).nullable(),
  phone: z.string().optional().nullable(),
  company: z.string().optional().nullable(),
  status: z.nativeEnum(ContactStatus).optional(),
  source: z.string().optional(),
  notes: z.string().optional().nullable(),
  tagIds: z.array(z.string()).optional(),
});

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await params;
  const contact = await prisma.contact.findUnique({
    where: { id },
    include: {
      owner: { select: { id: true, name: true, email: true, role: true } },
      tags: { include: { tag: true } },
      deals: { orderBy: { createdAt: 'desc' } },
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

  if (!contact) {
    return NextResponse.json({ error: 'Kontak tidak ditemukan' }, { status: 404 });
  }

  return NextResponse.json({ contact });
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
  const parsed = updateContactSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Data tidak valid' }, { status: 400 });
  }

  const { tagIds, ...data } = parsed.data;

  const contact = await prisma.contact.update({
    where: { id },
    data: {
      ...data,
      ...(tagIds !== undefined
        ? {
            tags: {
              deleteMany: {},
              create: tagIds.map((tagId) => ({ tagId })),
            },
          }
        : {}),
    },
    include: {
      owner: { select: { id: true, name: true, role: true } },
      tags: { include: { tag: true } },
    },
  });

  return NextResponse.json({ contact });
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!canDeleteCrm(session.role)) {
    return NextResponse.json({ error: 'Hanya Admin atau Sales yang dapat menghapus kontak' }, { status: 403 });
  }

  const { id } = await params;
  await prisma.contact.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
