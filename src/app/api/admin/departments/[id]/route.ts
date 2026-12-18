import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getSession, hasPermission } from '@/lib/auth';

const updateDeptSchema = z.object({
  name: z.string().min(2).optional(),
  description: z.string().optional().nullable(),
});

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!hasPermission(session, 'team.manage')) {
    return NextResponse.json({ error: 'Akses ditolak: izin team.manage diperlukan' }, { status: 403 });
  }

  const { id } = await params;
  const body = await request.json();
  const parsed = updateDeptSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Data departemen tidak valid' }, { status: 400 });
  }

  const department = await prisma.department.update({
    where: { id },
    data: {
      ...(parsed.data.name ? { name: parsed.data.name.trim() } : {}),
      ...(parsed.data.description !== undefined ? { description: parsed.data.description } : {}),
    },
    include: { _count: { select: { users: true } } },
  });

  if (parsed.data.name) {
    await prisma.user.updateMany({
      where: { departmentId: id },
      data: { department: parsed.data.name.trim() },
    });
  }

  return NextResponse.json({ department });
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!hasPermission(session, 'team.manage')) {
    return NextResponse.json({ error: 'Akses ditolak: izin team.manage diperlukan' }, { status: 403 });
  }

  const { id } = await params;
  await prisma.user.updateMany({
    where: { departmentId: id },
    data: { department: null, departmentId: null },
  });
  await prisma.department.delete({ where: { id } });

  return NextResponse.json({ success: true });
}
