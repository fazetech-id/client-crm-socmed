import { NextResponse } from 'next/server';
import { SocialPlatform } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { verifyPlatformCredentials } from '@/lib/social/verify-token';

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const body = await request.json();
    const platform = String(body.platform || '').toUpperCase() as SocialPlatform;
    if (!Object.values(SocialPlatform).includes(platform)) {
      return NextResponse.json({ valid: false, reason: 'Platform tidak valid.' }, { status: 400 });
    }

    let accessToken = body.accessToken ? String(body.accessToken).trim() : '';
    let platformConfig: Record<string, string> = body.platformConfig || {};

    // If testing an existing account without re-typing a masked token, load stored _liveToken
    if (body.accountId && (!accessToken || accessToken.startsWith('••••'))) {
      const existing = await prisma.socialAccount.findUnique({
        where: { id: String(body.accountId) },
        select: { configJson: true },
      });
      if (existing?.configJson) {
        try {
          const parsed = JSON.parse(existing.configJson) as Record<string, string>;
          if (!accessToken && parsed._liveToken) accessToken = parsed._liveToken;
          platformConfig = { ...parsed, ...platformConfig };
        } catch {
          // ignore
        }
      }
    }

    const result = await verifyPlatformCredentials({
      platform,
      accessToken,
      externalAccountId: body.externalAccountId ? String(body.externalAccountId) : null,
      platformConfig,
    });

    if (body.accountId) {
      const existing = await prisma.socialAccount.findUnique({
        where: { id: String(body.accountId) },
        select: { configJson: true },
      });
      let nextCfg: Record<string, string> = {};
      try {
        if (existing?.configJson) nextCfg = JSON.parse(existing.configJson);
      } catch {
        nextCfg = {};
      }
      if (result.valid) {
        delete nextCfg.lastError;
      } else {
        nextCfg.lastError = result.reason || 'Verifikasi gagal.';
      }
      await prisma.socialAccount.update({
        where: { id: String(body.accountId) },
        data: {
          isConnected: result.valid,
          configJson: Object.keys(nextCfg).length > 0 ? JSON.stringify(nextCfg) : null,
        },
      });
    }

    return NextResponse.json(result);
  } catch (err) {
    console.error('Error testing connection:', err);
    return NextResponse.json(
      { valid: false, reason: 'Terjadi kesalahan saat menguji koneksi.' },
      { status: 500 }
    );
  }
}
