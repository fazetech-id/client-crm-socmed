import { NextResponse } from 'next/server';
import { z } from 'zod';
import { SocialPlatform } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { canEditSocial, getSession } from '@/lib/auth';
import { maskSecretValue, PLATFORM_CONFIG_SPECS } from '@/lib/social/channel-configs';
import { syncSocialAccountLive } from '@/lib/social/live-sync';
import { verifyPlatformCredentials } from '@/lib/social/verify-token';

const updateAccountSchema = z.object({
  platform: z.nativeEnum(SocialPlatform).optional(),
  handle: z.string().min(1).optional(),
  displayName: z.string().min(1).optional(),
  profileUrl: z.string().url().optional().or(z.literal('')).nullable(),
  category: z.string().optional(),
  connectionMode: z.enum(['MANUAL_CSV', 'OAUTH_API']).optional(),
  externalAccountId: z.string().optional().nullable(),
  syncInterval: z.enum(['MANUAL', 'HOURLY', 'DAILY']).optional(),
  accessToken: z.string().optional().or(z.literal('')),
  scopes: z.string().optional().nullable(),
  platformConfig: z.record(z.string(), z.string()).optional(),
  isConnected: z.boolean().optional(),
  syncNow: z.boolean().optional(),
});

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await params;
  const account = await prisma.socialAccount.findUnique({
    where: { id },
    include: {
      metricsDaily: { orderBy: { date: 'desc' }, take: 5 },
      _count: { select: { posts: true, metricsDaily: true } },
    },
  });

  if (!account) {
    return NextResponse.json({ error: 'Channel tidak ditemukan' }, { status: 404 });
  }

  return NextResponse.json({ account });
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!canEditSocial(session.role)) {
    return NextResponse.json(
      { error: 'Hanya Admin atau Marketing yang dapat mengelola channel' },
      { status: 403 }
    );
  }

  const { id } = await params;
  const existing = await prisma.socialAccount.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: 'Channel tidak ditemukan' }, { status: 404 });
  }

  const body = await request.json();
  const parsed = updateAccountSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Data channel tidak valid' }, { status: 400 });
  }

  const { syncNow, profileUrl, accessToken, externalAccountId, scopes, platformConfig, ...rest } =
    parsed.data;

  const effectivePlatform = parsed.data.platform || existing.platform;
  let verificationResult: { valid: boolean; reason?: string } | null = null;

  if (accessToken && accessToken.trim() && !accessToken.trim().startsWith('••••')) {
    verificationResult = await verifyPlatformCredentials({
      platform: effectivePlatform,
      accessToken,
      externalAccountId: externalAccountId ?? existing.externalAccountId,
      platformConfig,
    });
  }

  const masked = accessToken ? maskSecretValue(accessToken) : null;
  let mergedConfigJson: string | undefined;

  if (platformConfig || verificationResult || (accessToken && !accessToken.startsWith('••••'))) {
    const prevConfig: Record<string, string> = existing.configJson
      ? JSON.parse(existing.configJson)
      : {};
    const spec = PLATFORM_CONFIG_SPECS[effectivePlatform];
    const secretKeys = new Set(spec.extraFields.filter((f) => f.isSecret).map((f) => f.key));
    const nextConfig: Record<string, string> = { ...prevConfig };

    if (platformConfig) {
      for (const [k, v] of Object.entries(platformConfig)) {
        if (!v || !v.trim() || k === '_liveToken') continue;
        nextConfig[k] = secretKeys.has(k) ? maskSecretValue(v) : v.trim();
      }
    }
    if (accessToken && accessToken.trim() && !accessToken.trim().startsWith('••••')) {
      nextConfig._liveToken = accessToken.trim();
    }
    if (verificationResult) {
      if (verificationResult.valid) {
        delete nextConfig.lastError;
      } else {
        nextConfig.lastError = verificationResult.reason || 'Kredensial tidak valid.';
      }
    }
    mergedConfigJson = JSON.stringify(nextConfig);
  }

  const account = await prisma.socialAccount.update({
    where: { id },
    data: {
      ...rest,
      ...(verificationResult ? { isConnected: verificationResult.valid } : {}),
      ...(profileUrl !== undefined ? { profileUrl: profileUrl || null } : {}),
      ...(externalAccountId !== undefined ? { externalAccountId: externalAccountId || null } : {}),
      ...(scopes !== undefined ? { scopes: scopes || null } : {}),
      ...(masked ? { accessTokenMasked: masked } : {}),
      ...(mergedConfigJson !== undefined ? { configJson: mergedConfigJson } : {}),
      ...(syncNow ? { lastSyncedAt: new Date() } : {}),
    },
  });

  let syncResult = null;
  if (syncNow) {
    syncResult = await syncSocialAccountLive(account);
  }

  return NextResponse.json({ account, syncResult, verification: verificationResult });
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!canEditSocial(session.role)) {
    return NextResponse.json(
      { error: 'Hanya Admin atau Marketing yang dapat menghapus channel' },
      { status: 403 }
    );
  }

  const { id } = await params;
  await prisma.socialAccount.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
