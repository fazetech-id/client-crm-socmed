import { NextResponse } from 'next/server';
import { z } from 'zod';
import { MetricSourceType, SocialPlatform } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { canEditSocial, getSession } from '@/lib/auth';
import { maskSecretValue, PLATFORM_CONFIG_SPECS } from '@/lib/social/channel-configs';
import { verifyPlatformCredentials } from '@/lib/social/verify-token';

const createAccountSchema = z.object({
  platform: z.nativeEnum(SocialPlatform),
  handle: z.string().min(1, 'Handle / Nomor wajib diisi'),
  displayName: z.string().min(1, 'Display name wajib diisi'),
  profileUrl: z.string().url('URL profil tidak valid').optional().or(z.literal('')),
  category: z.string().default('Brand Official'),
  connectionMode: z.enum(['MANUAL_CSV', 'OAUTH_API']).default('MANUAL_CSV'),
  externalAccountId: z.string().optional().or(z.literal('')),
  syncInterval: z.enum(['MANUAL', 'HOURLY', 'DAILY']).default('DAILY'),
  accessToken: z.string().optional().or(z.literal('')),
  scopes: z.string().optional().or(z.literal('')),
  platformConfig: z.record(z.string(), z.string()).optional(),
  initialFollowers: z.coerce.number().int().min(0).optional(),
});

function sanitizePlatformConfig(
  platform: SocialPlatform,
  rawConfig?: Record<string, string>,
  liveToken?: string,
  lastError?: string
): string | null {
  const spec = PLATFORM_CONFIG_SPECS[platform];
  const secretKeys = new Set(spec.extraFields.filter((f) => f.isSecret).map((f) => f.key));
  const cleaned: Record<string, string> = {};

  if (rawConfig) {
    for (const [k, v] of Object.entries(rawConfig)) {
      if (!v || !v.trim() || k === '_liveToken') continue;
      cleaned[k] = secretKeys.has(k) ? maskSecretValue(v) : v.trim();
    }
  }
  if (liveToken && liveToken.trim()) {
    cleaned._liveToken = liveToken.trim();
  }
  if (lastError) {
    cleaned.lastError = lastError;
  }

  return Object.keys(cleaned).length > 0 ? JSON.stringify(cleaned) : null;
}

function stripPrivateConfig(configJson: string | null): string | null {
  if (!configJson) return null;
  try {
    const parsed = JSON.parse(configJson) as Record<string, string>;
    delete parsed._liveToken;
    return Object.keys(parsed).length > 0 ? JSON.stringify(parsed) : null;
  } catch {
    return configJson;
  }
}

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const accounts = await prisma.socialAccount.findMany({
    orderBy: { platform: 'asc' },
    include: {
      metricsDaily: {
        orderBy: { date: 'desc' },
        take: 1,
      },
      _count: { select: { posts: true, metricsDaily: true } },
    },
  });

  return NextResponse.json({
    accounts: accounts.map((acc) => ({
      ...acc,
      configJson: stripPrivateConfig(acc.configJson),
    })),
  });
}

export async function POST(request: Request) {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (!canEditSocial(session.role)) {
      return NextResponse.json(
        { error: 'Hanya Admin atau Marketing yang dapat menambah channel' },
        { status: 403 }
      );
    }

    const body = await request.json();
    const parsed = createAccountSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Data channel tidak valid' },
        { status: 400 }
      );
    }

    const verify = await verifyPlatformCredentials({
      platform: parsed.data.platform,
      accessToken: parsed.data.accessToken,
      externalAccountId: parsed.data.externalAccountId,
      platformConfig: parsed.data.platformConfig,
    });

    const masked = parsed.data.accessToken ? maskSecretValue(parsed.data.accessToken) : null;
    const configJson = sanitizePlatformConfig(
      parsed.data.platform,
      parsed.data.platformConfig,
      parsed.data.accessToken,
      verify.valid ? undefined : verify.reason
    );

    const account = await prisma.socialAccount.upsert({
      where: {
        platform_handle: {
          platform: parsed.data.platform,
          handle: parsed.data.handle,
        },
      },
      update: {
        displayName: parsed.data.displayName,
        profileUrl: parsed.data.profileUrl || null,
        category: parsed.data.category,
        connectionMode: parsed.data.connectionMode,
        externalAccountId: parsed.data.externalAccountId || null,
        syncInterval: parsed.data.syncInterval,
        isConnected: verify.valid,
        ...(masked ? { accessTokenMasked: masked } : {}),
        scopes: parsed.data.scopes || null,
        ...(configJson ? { configJson } : {}),
        lastSyncedAt: verify.valid ? new Date() : null,
      },
      create: {
        platform: parsed.data.platform,
        handle: parsed.data.handle,
        displayName: parsed.data.displayName,
        profileUrl: parsed.data.profileUrl || null,
        category: parsed.data.category,
        connectionMode: parsed.data.connectionMode,
        externalAccountId: parsed.data.externalAccountId || null,
        syncInterval: parsed.data.syncInterval,
        isConnected: verify.valid,
        accessTokenMasked: masked,
        scopes: parsed.data.scopes || null,
        configJson,
        lastSyncedAt: verify.valid ? new Date() : null,
      },
    });

    if (parsed.data.initialFollowers && parsed.data.initialFollowers > 0) {
      const today = new Date();
      today.setUTCHours(0, 0, 0, 0);
      await prisma.socialMetricDaily.upsert({
        where: { accountId_date: { accountId: account.id, date: today } },
        update: { followers: parsed.data.initialFollowers },
        create: {
          accountId: account.id,
          date: today,
          followers: parsed.data.initialFollowers,
          sourceType: MetricSourceType.MANUAL,
        },
      });
    }

    return NextResponse.json(
      {
        account: { ...account, configJson: stripPrivateConfig(account.configJson) },
        verification: verify,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error('Error creating/updating social account:', err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? `Gagal menyimpan channel: ${err.message}`
            : 'Terjadi kesalahan server saat menyimpan channel.',
      },
      { status: 500 }
    );
  }
}
