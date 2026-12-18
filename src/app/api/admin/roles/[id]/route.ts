import { NextResponse } from 'next/server';
import { z } from 'zod';
import { UserRole } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { getSession, hasPermission } from '@/lib/auth';

const updateRoleSchema = z.object({
  name: z.string().min(2).optional(),
  description: z.string().optional().nullable(),
  permissions: z.array(z.string()).optional(),
});

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!hasPermission(session, 'roles.manage')) {
    return NextResponse.json({ error: 'Akses ditolak: izin roles.manage diperlukan' }, { status: 403 });
  }

  const { id } = await params;
  const existing = await prisma.roleDefinition.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: 'Role tidak ditemukan' }, { status: 404 });
  }

  const body = await request.json();
  const parsed = updateRoleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Data role tidak valid' }, { status: 400 });
  }

  const role = await prisma.roleDefinition.update({
    where: { id },
    data: {
      ...(parsed.data.name && !existing.isSystem
        ? { name: parsed.data.name.trim().toUpperCase().replace(/\s+/g, '_') }
        : {}),
      ...(parsed.data.description !== undefined ? { description: parsed.data.description } : {}),
      ...(parsed.data.permissions !== undefined
        ? { permissionsJson: JSON.stringify(parsed.data.permissions) }
        : {}),
    },
    include: { _count: { select: { users: true } } },
  });

  return NextResponse.json({
    role: {
      ...role,
      permissions: JSON.parse(role.permissionsJson || '[]') as string[],
    },
  });
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!hasPermission(session, 'roles.manage')) {
    return NextResponse.json({ error: 'Akses ditolak: izin roles.manage diperlukan' }, { status: 403 });
  }

  const { id } = await params;
  const existing = await prisma.roleDefinition.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: 'Role tidak ditemukan' }, { status: 404 });
  }
  if (existing.isSystem) {
    return NextResponse.json({ error: 'Role bawaan sistem tidak dapat dihapus' }, { status: 400 });
  }

  await prisma.roleDefinition.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
