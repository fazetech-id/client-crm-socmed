import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession, hasPermission } from '@/lib/auth';
import { recordAuditLog } from '@/lib/audit';
import { createMetaWabaTemplate, getWabaCredentials } from '@/lib/waba/meta-client';

export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = req.nextUrl;
  const socialAccountId = searchParams.get('socialAccountId')?.trim() || '';
  const search = searchParams.get('search')?.trim() || '';
  const status = searchParams.get('status')?.trim() || '';
  const category = searchParams.get('category')?.trim() || '';

  const where: Record<string, unknown> = {};
  if (socialAccountId && socialAccountId !== 'ALL') {
    where.socialAccountId = socialAccountId;
  }
  if (search) {
    where.OR = [
      { name: { contains: search } },
      { bodyText: { contains: search } },
    ];
  }
  if (status && status !== 'ALL') {
    where.status = status;
  }
  if (category && category !== 'ALL') {
    where.category = category;
  }

  const templates = await prisma.wabaTemplate.findMany({
    where,
    orderBy: { updatedAt: 'desc' },
    include: {
      socialAccount: {
        select: { id: true, displayName: true, handle: true },
      },
      _count: {
        select: { broadcasts: true },
      },
    },
  });

  return NextResponse.json({ data: templates });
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
    let socialAccountId = body.socialAccountId ? String(body.socialAccountId).trim() : '';
    if (!socialAccountId) {
      const firstWaba = await prisma.socialAccount.findFirst({
        where: { platform: 'WHATSAPP' },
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

    const rawName = String(body.name || '').trim().toLowerCase().replace(/[^a-z0-9_]/g, '_');
    const category = String(body.category || 'MARKETING').toUpperCase();
    const language = String(body.language || 'id').toLowerCase();
    const status = String(body.status || 'APPROVED').toUpperCase();
    const isAuth = category === 'AUTHENTICATION';
    const codeExpirationMinutes = body.codeExpirationMinutes
      ? Math.min(90, Math.max(1, Number(body.codeExpirationMinutes) || 10))
      : null;
    const headerFormat = isAuth
      ? 'NONE'
      : String(body.headerFormat || (body.headerText ? 'TEXT' : 'NONE')).toUpperCase();
    const headerText =
      !isAuth && headerFormat === 'TEXT' && body.headerText
        ? String(body.headerText).trim()
        : null;
    const bodyText = isAuth
      ? '{{1}} adalah kode verifikasi Anda. Demi keamanan, jangan bagikan kode ini.'
      : String(body.bodyText || '').trim();
    const footerText = isAuth
      ? codeExpirationMinutes
        ? `Kode ini berlaku selama ${codeExpirationMinutes} menit.`
        : null
      : body.footerText
      ? String(body.footerText).trim()
      : null;
    const buttonLabel = isAuth
      ? String(body.buttonLabel || 'Salin Kode').trim()
      : body.buttonLabel
      ? String(body.buttonLabel).trim()
      : null;
    const buttonType = isAuth ? 'OTP' : buttonLabel ? 'QUICK_REPLY' : 'NONE';

    if (!rawName || !bodyText) {
      return NextResponse.json(
        { error: 'Nama template dan isi pesan wajib diisi.' },
        { status: 400 }
      );
    }

    const existing = await prisma.wabaTemplate.findUnique({
      where: {
        socialAccountId_name: {
          socialAccountId,
          name: rawName,
        },
      },
    });
    if (existing) {
      return NextResponse.json(
        { error: `Template "${rawName}" sudah terdaftar pada akun WABA ini.` },
        { status: 409 }
      );
    }

    let finalStatus = status;
    const creds = await getWabaCredentials(socialAccountId);
    if (creds?.wabaId && creds?.accessToken) {
      const metaRes = await createMetaWabaTemplate(creds.wabaId, creds.accessToken, {
        name: rawName,
        category,
        language,
        headerFormat,
        headerText,
        bodyText,
        footerText,
        buttonType,
        buttonLabel,
        codeExpirationMinutes,
      });
      if (!metaRes.ok) {
        return NextResponse.json(
          { error: `Meta menolak template: ${metaRes.error}` },
          { status: 400 }
        );
      }
      finalStatus = metaRes.status || 'PENDING';
    }

    const template = await prisma.wabaTemplate.create({
      data: {
        socialAccountId,
        name: rawName,
        category,
        language,
        status: finalStatus,
        headerFormat,
        headerText,
        bodyText,
        footerText,
        buttonType,
        buttonLabel,
      },
    });

    await recordAuditLog({
      userId: session.id,
      userName: session.name,
      action: 'CREATE',
      entityType: 'WABA_TEMPLATE',
      entityId: template.id,
      summary: `Membuat template WABA "${template.name}" (${template.category})`,
    });

    return NextResponse.json({ data: template }, { status: 201 });
  } catch (err) {
    console.error('Error creating WABA template:', err);
    return NextResponse.json(
      { error: 'Gagal membuat template WABA.' },
      { status: 500 }
    );
  }
}
