import { NextResponse } from 'next/server';
import { z } from 'zod';
import { ContactStatus } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { canEditCrm, getSession } from '@/lib/auth';

const createContactSchema = z.object({
  name: z.string().min(1, 'Nama wajib diisi'),
  email: z.string().email().optional().or(z.literal('')),
  phone: z.string().optional().or(z.literal('')),
  company: z.string().optional().or(z.literal('')),
  status: z.nativeEnum(ContactStatus).default(ContactStatus.LEAD),
  source: z.string().default('OTHER'),
  notes: z.string().optional().or(z.literal('')),
  tagIds: z.array(z.string()).optional(),
  ownerId: z.string().optional().nullable(),
});

export async function GET(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const search = searchParams.get('search')?.trim() || '';
  const status = searchParams.get('status') || '';
  const source = searchParams.get('source') || '';
  const tagId = searchParams.get('tagId') || '';
  const dateFrom = searchParams.get('dateFrom') || '';
  const dateTo = searchParams.get('dateTo') || '';

  const page = Math.max(Number(searchParams.get('page') || 1), 1);
  const pageSize = Math.min(Math.max(Number(searchParams.get('pageSize') || 25), 1), 100);
  const sortByParam = searchParams.get('sortBy') || 'createdAt';
  const sortOrder = searchParams.get('sortOrder') === 'asc' ? 'asc' : 'desc';

  const allowedSorts = ['name', 'company', 'status', 'source', 'createdAt'] as const;
  const sortBy = allowedSorts.includes(sortByParam as (typeof allowedSorts)[number])
    ? sortByParam
    : 'createdAt';

  const where = {
    ...(search
      ? {
          OR: [
            { name: { contains: search } },
            { email: { contains: search } },
            { company: { contains: search } },
            { phone: { contains: search } },
          ],
        }
      : {}),
    ...(status ? { status: status as ContactStatus } : {}),
    ...(source ? { source } : {}),
    ...(tagId ? { tags: { some: { tagId } } } : {}),
    ...(dateFrom || dateTo
      ? {
          createdAt: {
            ...(dateFrom ? { gte: new Date(dateFrom) } : {}),
            ...(dateTo ? { lte: new Date(`${dateTo}T23:59:59.999Z`) } : {}),
          },
        }
      : {}),
  };

  const [total, contacts] = await Promise.all([
    prisma.contact.count({ where }),
    prisma.contact.findMany({
      where,
      include: {
        owner: { select: { id: true, name: true, role: true } },
        tags: { include: { tag: true } },
        _count: { select: { deals: true, activities: true, tasks: true } },
      },
      orderBy: { [sortBy]: sortOrder },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);

  return NextResponse.json({
    contacts,
    meta: {
      page,
      pageSize,
      total,
      totalPages: Math.max(Math.ceil(total / pageSize), 1),
    },
  });
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!canEditCrm(session.role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const body = await request.json();
    const parsed = createContactSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid payload' }, { status: 400 });
    }

    const { tagIds, email, phone, company, notes, ownerId, ...rest } = parsed.data;
    const contact = await prisma.contact.create({
      data: {
        ...rest,
        email: email || null,
        phone: phone || null,
        company: company || null,
        notes: notes || null,
        ownerId: ownerId || session.id,
        ...(tagIds && tagIds.length > 0
          ? {
              tags: {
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

    return NextResponse.json({ contact }, { status: 201 });
  } catch (error) {
    console.error('Create contact error:', error);
    return NextResponse.json({ error: 'Gagal membuat kontak' }, { status: 500 });
  }
}
