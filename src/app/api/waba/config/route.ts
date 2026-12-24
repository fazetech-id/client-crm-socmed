import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession, hasPermission } from '@/lib/auth';
import { recordAuditLog } from '@/lib/audit';
import {
  fetchMetaWabaProfileAndHealth,
  getWabaCredentials,
  updateMetaWabaBusinessProfile,
} from '@/lib/waba/meta-client';

export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const socialAccountId = req.nextUrl.searchParams.get('socialAccountId')?.trim() || '';
  if (!socialAccountId || socialAccountId === 'ALL') {
    return NextResponse.json({ data: null });
  }

  const config = await prisma.wabaAccountConfig.findUnique({
    where: { socialAccountId },
  });

  return NextResponse.json({
    data: config || {
      socialAccountId,
      qualityRating: 'GREEN',
      messagingTier: 'TIER_10K',
      isVerifiedBusiness: false,
      about: '',
      businessCategory: '',
      website: '',
      email: '',
      address: '',
      businessHours: '',
      webhookUrl: '',
      webhookVerifyToken: '',
    },
  });
}

export async function PUT(req: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (!hasPermission(session, 'crm.write') && !hasPermission(session, 'channels.write')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const socialAccountId = String(body.socialAccountId || '').trim();
    if (!socialAccountId || socialAccountId === 'ALL') {
      return NextResponse.json({ error: 'Pilih akun WABA spesifik.' }, { status: 400 });
    }

    const data = {
      qualityRating: String(body.qualityRating || 'GREEN').toUpperCase(),
      messagingTier: String(body.messagingTier || 'TIER_10K').toUpperCase(),
      isVerifiedBusiness: Boolean(body.isVerifiedBusiness),
      about: body.about ? String(body.about).trim() : null,
      businessCategory: body.businessCategory ? String(body.businessCategory).trim() : null,
      website: body.website ? String(body.website).trim() : null,
      email: body.email ? String(body.email).trim() : null,
      address: body.address ? String(body.address).trim() : null,
      businessHours: body.businessHours ? String(body.businessHours).trim() : null,
      webhookUrl: body.webhookUrl ? String(body.webhookUrl).trim() : null,
      webhookVerifyToken: body.webhookVerifyToken ? String(body.webhookVerifyToken).trim() : null,
    };

    const creds = await getWabaCredentials(socialAccountId);
    let metaSynced = false;
    if (creds?.phoneNumberId && creds?.accessToken) {
      const pushRes = await updateMetaWabaBusinessProfile(
        creds.phoneNumberId,
        creds.accessToken,
        data
      );
      if (!pushRes.ok) {
        return NextResponse.json(
          { error: `Meta menolak update profil bisnis: ${pushRes.error}` },
          { status: 400 }
        );
      }
      metaSynced = true;
    }

    const config = await prisma.wabaAccountConfig.upsert({
      where: { socialAccountId },
      update: data,
      create: {
        socialAccountId,
        ...data,
      },
    });

    await recordAuditLog({
      userId: session.id,
      userName: session.name,
      action: 'UPDATE',
      entityType: 'WABA_CONFIG',
      entityId: socialAccountId,
      summary: `Memperbarui Profil Bisnis & Webhook WABA (Tier: ${data.messagingTier}, Quality: ${data.qualityRating}${metaSynced ? ', Synced ke Meta' : ''})`,
    });

    return NextResponse.json({ data: config, metaSynced });
  } catch (err) {
    console.error('Error saving WABA config:', err);
    return NextResponse.json({ error: 'Gagal menyimpan konfigurasi WABA.' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (!hasPermission(session, 'crm.write') && !hasPermission(session, 'channels.write')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const socialAccountId = String(body.socialAccountId || '').trim();
    if (!socialAccountId || socialAccountId === 'ALL') {
      return NextResponse.json({ error: 'Pilih akun WABA spesifik.' }, { status: 400 });
    }

    const creds = await getWabaCredentials(socialAccountId);
    if (!creds?.phoneNumberId || !creds?.accessToken) {
      return NextResponse.json(
        {
          error:
            'Phone Number ID dan System User Permanent Token wajib diisi di Channels & Adapters untuk sync profil WABA dari Meta.',
        },
        { status: 400 }
      );
    }

    const meta = await fetchMetaWabaProfileAndHealth(creds.phoneNumberId, creds.accessToken);
    if (!meta.ok) {
      return NextResponse.json(
        { error: meta.error || 'Gagal mengambil profil WABA dari Meta.' },
        { status: 400 }
      );
    }

    const config = await prisma.wabaAccountConfig.upsert({
      where: { socialAccountId },
      update: {
        qualityRating: meta.qualityRating || 'GREEN',
        messagingTier: meta.messagingTier || 'TIER_10K',
        isVerifiedBusiness: Boolean(meta.isVerifiedBusiness),
        about: meta.about || null,
        businessCategory: meta.businessCategory || null,
        address: meta.address || null,
        email: meta.email || null,
        website: meta.website || null,
      },
      create: {
        socialAccountId,
        qualityRating: meta.qualityRating || 'GREEN',
        messagingTier: meta.messagingTier || 'TIER_10K',
        isVerifiedBusiness: Boolean(meta.isVerifiedBusiness),
        about: meta.about || null,
        businessCategory: meta.businessCategory || null,
        address: meta.address || null,
        email: meta.email || null,
        website: meta.website || null,
      },
    });

    return NextResponse.json({ data: config });
  } catch (err) {
    console.error('Error syncing WABA config from Meta:', err);
    return NextResponse.json({ error: 'Gagal sync profil bisnis WABA.' }, { status: 500 });
  }
}
