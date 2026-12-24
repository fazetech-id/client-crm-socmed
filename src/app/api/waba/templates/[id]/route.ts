import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession, hasPermission } from '@/lib/auth';
import { deleteMetaWabaTemplate, getWabaCredentials } from '@/lib/waba/meta-client';
import { recordAuditLog } from '@/lib/audit';

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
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
  if (
    !hasPermission(session, 'channels.manage') &&
    !hasPermission(session, 'inbox.reply') &&
    !hasPermission(session, 'crm.contacts.write')
  ) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const { id } = await context.params;

  try {
    const existing = await prisma.wabaTemplate.findUnique({
      where: { id },
      select: { id: true, name: true, socialAccountId: true },
    });
    if (!existing) {
      return NextResponse.json({ error: 'Template tidak ditemukan.' }, { status: 404 });
    }

    const creds = await getWabaCredentials(existing.socialAccountId);
    if (creds?.wabaId && creds?.accessToken) {
      const metaDel = await deleteMetaWabaTemplate(creds.wabaId, creds.accessToken, existing.name);
      if (!metaDel.ok) {
        return NextResponse.json(
          { error: `Gagal menghapus template di Meta: ${metaDel.error}` },
          { status: 400 }
        );
      }
    }

    await prisma.wabaTemplate.delete({ where: { id } });

    await recordAuditLog({
      userId: session.id,
      userName: session.name,
      action: 'DELETE',
      entityType: 'WABA_TEMPLATE',
      entityId: existing.id,
      summary: `Menghapus template WABA "${existing.name}"`,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('Error deleting WABA template:', err);
    return NextResponse.json(
      { error: 'Gagal menghapus template WABA.' },
      { status: 500 }
    );
  }
}
