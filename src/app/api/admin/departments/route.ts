import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getSession, hasPermission } from '@/lib/auth';

const createDeptSchema = z.object({
  name: z.string().min(2, 'Nama departemen minimal 2 karakter'),
  description: z.string().optional().or(z.literal('')),
});

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const departments = await prisma.department.findMany({
    include: { _count: { select: { users: true } } },
    orderBy: { name: 'asc' },
  });

  return NextResponse.json({ departments });
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!hasPermission(session, 'team.manage')) {
    return NextResponse.json({ error: 'Akses ditolak: izin team.manage diperlukan' }, { status: 403 });
  }

  const body = await request.json();
  const parsed = createDeptSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Data departemen tidak valid' },
      { status: 400 }
    );
  }

  const name = parsed.data.name.trim();
  const existing = await prisma.department.findUnique({ where: { name } });
  if (existing) {
    return NextResponse.json({ error: 'Nama departemen sudah ada' }, { status: 409 });
  }

  const department = await prisma.department.create({
    data: {
      name,
      description: parsed.data.description || null,
    },
    include: { _count: { select: { users: true } } },
  });

  return NextResponse.json({ department }, { status: 201 });
}
