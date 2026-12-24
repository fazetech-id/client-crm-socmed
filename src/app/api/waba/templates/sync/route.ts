import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession, hasPermission } from '@/lib/auth';
import { getWabaCredentials, syncMetaWabaTemplates } from '@/lib/waba/meta-client';
import { recordAuditLog } from '@/lib/audit';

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
    let socialAccountId = body.socialAccountId ? String(body.socialAccountId).trim() : '';

    if (!socialAccountId || socialAccountId === 'ALL') {
      const firstWaba = await prisma.socialAccount.findFirst({
        where: { platform: 'WHATSAPP' },
        orderBy: [{ isConnected: 'desc' }, { createdAt: 'asc' }],
        select: { id: true },
      });
      if (!firstWaba) {
        return NextResponse.json(
          { error: 'Belum ada akun WhatsApp Business (WABA) yang terhubung.' },
          { status: 400 }
        );
      }
      socialAccountId = firstWaba.id;
    }

    const creds = await getWabaCredentials(socialAccountId);
    if (!creds || !creds.wabaId || !creds.accessToken) {
      return NextResponse.json(
        {
          error:
            'WABA ID dan System User Permanent Token wajib diisi di Channels & Adapters untuk sync template dari Meta.',
        },
        { status: 400 }
      );
    }

    const result = await syncMetaWabaTemplates(creds.wabaId, creds.accessToken);
    if (!result.ok) {
      return NextResponse.json(
        { error: result.error || 'Gagal menarik template dari Meta.' },
        { status: 400 }
      );
    }

    for (const tpl of result.templates) {
      await prisma.wabaTemplate.upsert({
        where: {
          socialAccountId_name: {
            socialAccountId,
            name: tpl.name,
          },
        },
        update: {
          category: tpl.category,
          language: tpl.language,
          status: tpl.status,
          parameterFormat: tpl.parameterFormat,
          headerFormat: tpl.headerFormat,
          headerText: tpl.headerText,
          bodyText: tpl.bodyText,
          footerText: tpl.footerText,
          buttonType: tpl.buttonType,
          buttonLabel: tpl.buttonLabel,
          buttonsJson: tpl.buttonsJson,
        },
        create: {
          socialAccountId,
          name: tpl.name,
          category: tpl.category,
          language: tpl.language,
          status: tpl.status,
          parameterFormat: tpl.parameterFormat,
          headerFormat: tpl.headerFormat,
          headerText: tpl.headerText,
          bodyText: tpl.bodyText,
          footerText: tpl.footerText,
          buttonType: tpl.buttonType,
          buttonLabel: tpl.buttonLabel,
          buttonsJson: tpl.buttonsJson,
        },
      });
    }

    await recordAuditLog({
      userId: session.id,
      userName: session.name,
      action: 'UPDATE',
      entityType: 'WABA_TEMPLATE',
      entityId: socialAccountId,
      summary: `Sinkronisasi ${result.templates.length} template WABA dari Meta Graph API`,
    });

    return NextResponse.json({
      syncedCount: result.templates.length,
      templates: result.templates,
    });
  } catch (err) {
    console.error('Error syncing WABA templates:', err);
    return NextResponse.json(
      { error: 'Terjadi kesalahan saat sinkronisasi template dari Meta.' },
      { status: 500 }
    );
  }
}
