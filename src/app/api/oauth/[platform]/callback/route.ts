import { NextRequest, NextResponse } from 'next/server';
import { SocialPlatform } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { getOAuthCredentials } from '@/lib/social/oauth-providers';
import { maskSecretValue } from '@/lib/social/channel-configs';
import { recordAuditLog } from '@/lib/audit';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ platform: string }> }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.redirect(new URL('/login', req.url));
  }

  const { platform: rawPlatform } = await context.params;
  const platform = rawPlatform.toUpperCase() as SocialPlatform;
  if (!Object.values(SocialPlatform).includes(platform)) {
    return NextResponse.redirect(
      new URL('/settings/channels/new?oauthError=Platform+tidak+valid', req.url)
    );
  }

  const { searchParams } = req.nextUrl;
  const code = searchParams.get('code');
  const state = searchParams.get('state');
  const errorParam = searchParams.get('error_description') || searchParams.get('error');

  if (errorParam || !code) {
    return NextResponse.redirect(
      new URL(
        `/settings/channels/new?oauthError=${encodeURIComponent(errorParam || 'Otorisasi OAuth dibatalkan.')}`,
        req.url
      )
    );
  }

  const expectedState = req.cookies.get(`oauth_state_${platform.toLowerCase()}`)?.value;
  if (!expectedState || expectedState !== state) {
    return NextResponse.redirect(
      new URL('/settings/channels/new?oauthError=State+OAuth+tidak+valid.+Silakan+coba+lagi.', req.url)
    );
  }

  const { cfg, clientId, clientSecret, isConfigured } = getOAuthCredentials(platform);
  if (!isConfigured) {
    return NextResponse.redirect(
      new URL('/settings/channels/new?oauthError=Kredensial+App+Induk+belum+lengkap.', req.url)
    );
  }

  const redirectUri = `${req.nextUrl.origin}/api/oauth/${platform.toLowerCase()}/callback`;

  try {
    let tokenJson: Record<string, unknown> = {};
    if (platform === 'FACEBOOK' || platform === 'INSTAGRAM' || platform === 'WHATSAPP') {
      const tokenUrl = new URL(cfg.tokenUrl);
      tokenUrl.searchParams.set('client_id', clientId);
      tokenUrl.searchParams.set('client_secret', clientSecret);
      tokenUrl.searchParams.set('redirect_uri', redirectUri);
      tokenUrl.searchParams.set('code', code);
      const tokenRes = await fetch(tokenUrl.toString());
      tokenJson = (await tokenRes.json()) as Record<string, unknown>;
    } else {
      const formBody = new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: redirectUri,
      });
      if (platform === 'TIKTOK') {
        formBody.set('client_key', clientId);
        formBody.set('client_secret', clientSecret);
      } else {
        formBody.set('client_id', clientId);
        formBody.set('client_secret', clientSecret);
      }
      const tokenRes = await fetch(cfg.tokenUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: formBody.toString(),
      });
      tokenJson = (await tokenRes.json()) as Record<string, unknown>;
    }

    const accessToken = String(tokenJson.access_token || '');
    if (!accessToken) {
      return NextResponse.redirect(
        new URL(
          `/settings/channels/new?oauthError=${encodeURIComponent('Gagal menukar kode OAuth menjadi Access Token.')}`,
          req.url
        )
      );
    }

    const handle = `@${platform.toLowerCase()}_${Date.now().toString().slice(-4)}`;
    const displayName = `${cfg.providerLabel} Connected`;

    const account = await prisma.socialAccount.upsert({
      where: {
        platform_handle: {
          platform,
          handle,
        },
      },
      update: {
        connectionMode: 'OAUTH_API',
        accessTokenMasked: maskSecretValue(accessToken),
        scopes: cfg.scopes.join(','),
        isConnected: true,
        lastSyncedAt: new Date(),
      },
      create: {
        platform,
        handle,
        displayName,
        connectionMode: 'OAUTH_API',
        accessTokenMasked: maskSecretValue(accessToken),
        scopes: cfg.scopes.join(','),
        isConnected: true,
        lastSyncedAt: new Date(),
      },
    });

    await recordAuditLog({
      userId: session.id,
      userName: session.name,
      action: 'CREATE',
      entityType: 'CHANNEL_OAUTH',
      entityId: account.id,
      summary: `Menghubungkan ${platform} (${account.handle}) via 1-Click OAuth Login`,
    });

    const successRes = NextResponse.redirect(
      new URL(`/settings/channels?connected=${platform.toLowerCase()}`, req.url)
    );
    successRes.cookies.delete(`oauth_state_${platform.toLowerCase()}`);
    return successRes;
  } catch (err) {
    console.error('OAuth callback error:', err);
    return NextResponse.redirect(
      new URL('/settings/channels/new?oauthError=Terjadi+kesalahan+saat+proses+OAuth.', req.url)
    );
  }
}
