import { NextResponse } from 'next/server';
import { z } from 'zod';
import { UserRole } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { getSession, hasPermission } from '@/lib/auth';

const createRoleSchema = z.object({
  name: z.string().min(2, 'Nama role minimal 2 karakter'),
  description: z.string().optional().or(z.literal('')),
  permissions: z.array(z.string()).min(1, 'Pilih minimal 1 permission untuk role baru'),
});

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const roles = await prisma.roleDefinition.findMany({
    include: { _count: { select: { users: true } } },
    orderBy: [{ isSystem: 'desc' }, { name: 'asc' }],
  });

  return NextResponse.json({
    roles: roles.map((r) => ({
      ...r,
      permissions: JSON.parse(r.permissionsJson || '[]') as string[],
    })),
  });
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!hasPermission(session, 'roles.manage')) {
    return NextResponse.json({ error: 'Akses ditolak: izin roles.manage diperlukan' }, { status: 403 });
  }

  const body = await request.json();
  const parsed = createRoleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Data role tidak valid' },
      { status: 400 }
    );
  }

  const normalizedName = parsed.data.name.trim().toUpperCase().replace(/\s+/g, '_');
  const existing = await prisma.roleDefinition.findUnique({ where: { name: normalizedName } });
  if (existing) {
    return NextResponse.json({ error: 'Nama role sudah ada' }, { status: 409 });
  }

  const role = await prisma.roleDefinition.create({
    data: {
      name: normalizedName,
      description: parsed.data.description || null,
      baseRole: UserRole.SALES,
      isSystem: false,
      permissionsJson: JSON.stringify(parsed.data.permissions),
    },
    include: { _count: { select: { users: true } } },
  });

  return NextResponse.json(
    { role: { ...role, permissions: parsed.data.permissions } },
    { status: 201 }
  );
}
