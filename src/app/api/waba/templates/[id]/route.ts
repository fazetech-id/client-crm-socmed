import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession, hasPermission } from '@/lib/auth';

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (!hasPermission(session, 'crm.write') && !hasPermission(session, 'channels.write')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const { id } = await context.params;

  try {
    const body = await req.json();
    const updateData: Record<string, unknown> = {};

    if (body.status !== undefined) updateData.status = String(body.status).toUpperCase();
    if (body.category !== undefined) updateData.category = String(body.category).toUpperCase();
    if (body.headerText !== undefined) updateData.headerText = body.headerText ? String(body.headerText).trim() : null;
    if (body.bodyText !== undefined) updateData.bodyText = String(body.bodyText).trim();
    if (body.footerText !== undefined) updateData.footerText = body.footerText ? String(body.footerText).trim() : null;
    if (body.buttonLabel !== undefined) updateData.buttonLabel = body.buttonLabel ? String(body.buttonLabel).trim() : null;

    const updated = await prisma.wabaTemplate.update({
      where: { id },
      data: updateData,
    });

    return NextResponse.json({ data: updated });
  } catch (err) {
    console.error('Error updating WABA template:', err);
    return NextResponse.json(
      { error: 'Gagal memperbarui template WABA.' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (!hasPermission(session, 'crm.write') && !hasPermission(session, 'channels.write')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const { id } = await context.params;

  try {
    await prisma.wabaTemplate.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('Error deleting WABA template:', err);
    return NextResponse.json(
      { error: 'Gagal menghapus template WABA.' },
      { status: 500 }
    );
  }
}
