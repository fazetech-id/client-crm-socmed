import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';

const tagSchema = z.object({
  name: z.string().min(1),
  color: z.string().default('#3b82f6'),
});

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const tags = await prisma.tag.findMany({ orderBy: { name: 'asc' } });
  return NextResponse.json({ tags });
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await request.json();
  const parsed = tagSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Nama tag wajib diisi' }, { status: 400 });
  }

  const tag = await prisma.tag.upsert({
    where: { name: parsed.data.name },
    update: { color: parsed.data.color },
    create: parsed.data,
  });

  return NextResponse.json({ tag }, { status: 201 });
}
