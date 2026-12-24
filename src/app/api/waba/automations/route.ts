import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession, hasPermission } from '@/lib/auth';

export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const socialAccountId = req.nextUrl.searchParams.get('socialAccountId')?.trim() || '';
  const where = socialAccountId && socialAccountId !== 'ALL' ? { socialAccountId } : {};

  const [autoReplies, drips] = await Promise.all([
    prisma.wabaAutoReplyRule.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        socialAccount: { select: { id: true, displayName: true, handle: true } },
      },
    }),
    prisma.wabaDripSequence.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        socialAccount: { select: { id: true, displayName: true, handle: true } },
      },
    }),
  ]);

  return NextResponse.json({ autoReplies, drips });
}

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (
    !hasPermission(session, 'channels.manage') &&
    !hasPermission(session, 'inbox.reply') &&
    !hasPermission(session, 'crm.contacts.write')
  ) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const kind = String(body.kind || 'AUTO_REPLY').toUpperCase();
    const socialAccountId = String(body.socialAccountId || '').trim();
    const name = String(body.name || '').trim();

    if (!socialAccountId || !name) {
      return NextResponse.json(
        { error: 'Akun WABA dan nama aturan wajib diisi.' },
        { status: 400 }
      );
    }

    if (kind === 'DRIP') {
      const triggerEvent = String(body.triggerEvent || 'LEAD_CREATED').toUpperCase();
      const delayHours = Math.max(1, Number(body.delayHours || 24));
      const templateId = String(body.templateId || '').trim();

      if (!templateId) {
        return NextResponse.json({ error: 'Template WABA wajib dipilih untuk drip sequence.' }, { status: 400 });
      }

      const created = await prisma.wabaDripSequence.create({
        data: {
          socialAccountId,
          name,
          triggerEvent,
          delayHours,
          templateId,
          isActive: body.isActive !== false,
        },
      });
      return NextResponse.json({ data: created }, { status: 201 });
    }

    const triggerType = String(body.triggerType || 'KEYWORD').toUpperCase();
    const keywords = body.keywords ? String(body.keywords).trim() : null;
    const replyText = body.replyText ? String(body.replyText).trim() : null;
    const templateId = body.templateId ? String(body.templateId).trim() : null;

    if (!replyText && !templateId) {
      return NextResponse.json(
        { error: 'Isi pesan balasan atau template wajib diisi.' },
        { status: 400 }
      );
    }

    const created = await prisma.wabaAutoReplyRule.create({
      data: {
        socialAccountId,
        name,
        triggerType,
        keywords,
        replyText,
        templateId,
        isActive: body.isActive !== false,
      },
    });
    return NextResponse.json({ data: created }, { status: 201 });
  } catch (err) {
    console.error('Error creating WABA automation:', err);
    return NextResponse.json({ error: 'Gagal membuat aturan otomasi WABA.' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (
    !hasPermission(session, 'channels.manage') &&
    !hasPermission(session, 'inbox.reply') &&
    !hasPermission(session, 'crm.contacts.write')
  ) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const kind = String(body.kind || 'AUTO_REPLY').toUpperCase();
    const id = String(body.id || '').trim();
    const isActive = Boolean(body.isActive);

    if (!id) {
      return NextResponse.json({ error: 'ID wajib diisi.' }, { status: 400 });
    }

    if (kind === 'DRIP') {
      const updated = await prisma.wabaDripSequence.update({
        where: { id },
        data: { isActive },
      });
      return NextResponse.json({ data: updated });
    }

    const updated = await prisma.wabaAutoReplyRule.update({
      where: { id },
      data: { isActive },
    });
    return NextResponse.json({ data: updated });
  } catch (err) {
    console.error('Error toggling WABA automation:', err);
    return NextResponse.json({ error: 'Gagal memperbarui status otomasi.' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (
    !hasPermission(session, 'channels.manage') &&
    !hasPermission(session, 'inbox.reply') &&
    !hasPermission(session, 'crm.contacts.write')
  ) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const kind = req.nextUrl.searchParams.get('kind')?.toUpperCase() || 'AUTO_REPLY';
  const id = req.nextUrl.searchParams.get('id')?.trim() || '';
  if (!id) {
    return NextResponse.json({ error: 'ID wajib diisi.' }, { status: 400 });
  }

  try {
    if (kind === 'DRIP') {
      await prisma.wabaDripSequence.delete({ where: { id } });
    } else {
      await prisma.wabaAutoReplyRule.delete({ where: { id } });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('Error deleting WABA automation:', err);
    return NextResponse.json({ error: 'Gagal menghapus aturan otomasi.' }, { status: 500 });
  }
}
