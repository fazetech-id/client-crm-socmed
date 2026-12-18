import { NextResponse } from 'next/server';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { UserRole } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { getSession, hasPermission } from '@/lib/auth';

const updateUserSchema = z.object({
  name: z.string().min(1).optional(),
  email: z.string().email().optional(),
  role: z.nativeEnum(UserRole).optional(),
  customRoleId: z.string().nullable().optional(),
  jobTitle: z.string().nullable().optional(),
  department: z.string().nullable().optional(),
  departmentId: z.string().nullable().optional(),
  isActive: z.boolean().optional(),
  password: z.string().min(6).optional().or(z.literal('')),
});

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await params;
  const user = await prisma.user.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      customRoleId: true,
      customRole: { select: { id: true, name: true, permissionsJson: true } },
      jobTitle: true,
      department: true,
      departmentId: true,
      isActive: true,
      createdAt: true,
      _count: { select: { contacts: true, deals: true, tasks: true, activities: true } },
    },
  });

  if (!user) {
    return NextResponse.json({ error: 'Pengguna tidak ditemukan' }, { status: 404 });
  }

  return NextResponse.json({ user });
}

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
  const parsed = updateUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Data tidak valid' },
      { status: 400 }
    );
  }

  const updateData: {
    name?: string;
    email?: string;
    role?: UserRole;
    customRoleId?: string | null;
    jobTitle?: string | null;
    department?: string | null;
    departmentId?: string | null;
    isActive?: boolean;
    passwordHash?: string;
  } = {};

  if (parsed.data.name) updateData.name = parsed.data.name;
  if (parsed.data.email) updateData.email = parsed.data.email.toLowerCase();
  if (parsed.data.role) updateData.role = parsed.data.role;
  if (parsed.data.customRoleId !== undefined) {
    updateData.customRoleId = parsed.data.customRoleId || null;
    if (parsed.data.customRoleId) {
      const roleDef = await prisma.roleDefinition.findUnique({
        where: { id: parsed.data.customRoleId },
      });
      if (roleDef) updateData.role = roleDef.baseRole;
    }
  }
  if (parsed.data.jobTitle !== undefined) updateData.jobTitle = parsed.data.jobTitle || null;
  if (parsed.data.department !== undefined) updateData.department = parsed.data.department || null;
  if (parsed.data.departmentId !== undefined) {
    updateData.departmentId = parsed.data.departmentId || null;
    if (parsed.data.departmentId) {
      const dept = await prisma.department.findUnique({ where: { id: parsed.data.departmentId } });
      if (dept) updateData.department = dept.name;
    } else {
      updateData.department = null;
    }
  }
  if (parsed.data.isActive !== undefined) updateData.isActive = parsed.data.isActive;
  if (parsed.data.password && parsed.data.password.length >= 6) {
    updateData.passwordHash = await bcrypt.hash(parsed.data.password, 10);
  }

  const user = await prisma.user.update({
    where: { id },
    data: updateData,
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      customRoleId: true,
      customRole: { select: { id: true, name: true } },
      jobTitle: true,
      department: true,
      departmentId: true,
      isActive: true,
      createdAt: true,
      _count: { select: { contacts: true, deals: true, tasks: true } },
    },
  });

  return NextResponse.json({ user });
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
  if (id === session.id) {
    return NextResponse.json({ error: 'Tidak dapat menghapus akun Anda sendiri' }, { status: 400 });
  }

  await prisma.user.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
