import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { syncSocialPostDetail } from '@/lib/social/live-sync';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await context.params;
  const post = await prisma.socialPost.findUnique({
    where: { id },
    include: {
      account: {
        select: {
          id: true,
          platform: true,
          handle: true,
          displayName: true,
        },
      },
    },
  });

  if (!post) {
    return NextResponse.json({ error: 'Postingan tidak ditemukan' }, { status: 404 });
  }

  return NextResponse.json({ post });
}

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await context.params;
  const result = await syncSocialPostDetail(id);
  if (!result) {
    return NextResponse.json({ error: 'Postingan tidak ditemukan' }, { status: 404 });
  }

  return NextResponse.json(result);
}
