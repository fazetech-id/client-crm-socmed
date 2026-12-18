import { NextResponse } from 'next/server';
import { z } from 'zod';
import { TaskPriority } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { canEditCrm, getSession } from '@/lib/auth';

const createTaskSchema = z.object({
  title: z.string().min(1, 'Judul task wajib diisi'),
  dueDate: z.string().optional().nullable(),
  priority: z.nativeEnum(TaskPriority).default(TaskPriority.MEDIUM),
  contactId: z.string().optional().nullable(),
  dealId: z.string().optional().nullable(),
  assigneeId: z.string().optional().nullable(),
});

export async function GET(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const completedParam = searchParams.get('completed');
  const priority = searchParams.get('priority') || '';
  const assigneeId = searchParams.get('assigneeId') || '';
  const search = searchParams.get('search')?.trim() || '';
  const dueWindow = searchParams.get('dueWindow') || '';
  const page = Math.max(Number(searchParams.get('page') || 1), 1);
  const pageSize = Math.min(Math.max(Number(searchParams.get('pageSize') || 25), 1), 100);
  const sortByParam = searchParams.get('sortBy') || 'dueDate';
  const sortOrder = searchParams.get('sortOrder') === 'desc' ? 'desc' : 'asc';

  const now = new Date();
  const startOfToday = new Date(now);
  startOfToday.setUTCHours(0, 0, 0, 0);
  const endOfToday = new Date(now);
  endOfToday.setUTCHours(23, 59, 59, 999);

  const dueFilter =
    dueWindow === 'OVERDUE'
      ? { lt: startOfToday }
      : dueWindow === 'TODAY'
      ? { gte: startOfToday, lte: endOfToday }
      : dueWindow === 'UPCOMING'
      ? { gt: endOfToday }
      : undefined;

  const where = {
    ...(completedParam === 'true' ? { completed: true } : {}),
    ...(completedParam === 'false' ? { completed: false } : {}),
    ...(priority ? { priority: priority as TaskPriority } : {}),
    ...(assigneeId ? { assigneeId } : {}),
    ...(dueFilter ? { dueDate: dueFilter } : {}),
    ...(search ? { title: { contains: search } } : {}),
  };

  const allowedSorts = ['dueDate', 'priority', 'title', 'createdAt'] as const;
  const sortBy = allowedSorts.includes(sortByParam as (typeof allowedSorts)[number])
    ? sortByParam
    : 'dueDate';

  const [total, tasks] = await Promise.all([
    prisma.task.count({ where }),
    prisma.task.findMany({
      where,
      include: {
        assignee: { select: { id: true, name: true } },
        contact: { select: { id: true, name: true, company: true } },
        deal: { select: { id: true, title: true } },
      },
      orderBy: [{ completed: 'asc' }, { [sortBy]: sortOrder }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);

  return NextResponse.json({
    tasks,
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

  const body = await request.json();
  const parsed = createTaskSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid payload' }, { status: 400 });
  }

  const task = await prisma.task.create({
    data: {
      title: parsed.data.title,
      dueDate: parsed.data.dueDate ? new Date(parsed.data.dueDate) : null,
      priority: parsed.data.priority,
      contactId: parsed.data.contactId || null,
      dealId: parsed.data.dealId || null,
      assigneeId: parsed.data.assigneeId || session.id,
    },
    include: {
      assignee: { select: { id: true, name: true } },
      contact: { select: { id: true, name: true, company: true } },
      deal: { select: { id: true, title: true } },
    },
  });

  return NextResponse.json({ task }, { status: 201 });
}
