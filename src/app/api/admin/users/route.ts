import { NextResponse } from 'next/server';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { UserRole } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { getSession, hasPermission } from '@/lib/auth';

const createUserSchema = z.object({
  name: z.string().min(1, 'Nama wajib diisi'),
  email: z.string().email('Email tidak valid'),
  password: z.string().min(6, 'Password minimal 6 karakter'),
  role: z.nativeEnum(UserRole).default(UserRole.SALES),
  customRoleId: z.string().optional().nullable(),
  jobTitle: z.string().optional().or(z.literal('')),
  department: z.string().optional().or(z.literal('')),
  departmentId: z.string().optional().nullable(),
  isActive: z.boolean().default(true),
});

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const users = await prisma.user.findMany({
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      customRoleId: true,
      customRole: { select: { id: true, name: true } },
      jobTitle: true,
      department: true,
      isActive: true,
      createdAt: true,
      _count: {
        select: {
          contacts: true,
          deals: true,
          tasks: true,
        },
      },
    },
    orderBy: [{ role: 'asc' }, { createdAt: 'desc' }],
  });

  return NextResponse.json({ users });
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!hasPermission(session, 'team.manage')) {
    return NextResponse.json({ error: 'Akses ditolak: izin team.manage diperlukan' }, { status: 403 });
  }

  try {
    const body = await request.json();
    const parsed = createUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Data anggota tidak valid' },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase();
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json({ error: 'Email sudah terdaftar' }, { status: 409 });
    }

    let resolvedRole = parsed.data.role;
    if (parsed.data.customRoleId) {
      const roleDef = await prisma.roleDefinition.findUnique({
        where: { id: parsed.data.customRoleId },
      });
      if (roleDef) resolvedRole = roleDef.baseRole;
    }

    let resolvedDepartment = parsed.data.department || null;
    if (parsed.data.departmentId) {
      const dept = await prisma.department.findUnique({ where: { id: parsed.data.departmentId } });
      if (dept) resolvedDepartment = dept.name;
    }

    const passwordHash = await bcrypt.hash(parsed.data.password, 10);
    const user = await prisma.user.create({
      data: {
        name: parsed.data.name,
        email,
        passwordHash,
        role: resolvedRole,
        customRoleId: parsed.data.customRoleId || null,
        jobTitle: parsed.data.jobTitle || null,
        department: resolvedDepartment,
        departmentId: parsed.data.departmentId || null,
        isActive: parsed.data.isActive,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        customRoleId: true,
        customRole: { select: { id: true, name: true } },
        jobTitle: true,
        department: true,
        isActive: true,
        createdAt: true,
        _count: { select: { contacts: true, deals: true, tasks: true } },
      },
    });

    return NextResponse.json({ user }, { status: 201 });
  } catch (error) {
    console.error('Create user error:', error);
    return NextResponse.json({ error: 'Gagal membuat akun pengguna' }, { status: 500 });
  }
}
