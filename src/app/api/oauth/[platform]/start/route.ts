import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { SocialPlatform } from '@prisma/client';
import { getSession } from '@/lib/auth';
import { getOAuthCredentials } from '@/lib/social/oauth-providers';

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
      new URL('/settings/channels/new?oauthError=Platform+tidak+dikenali', req.url)
    );
  }

  const { cfg, clientId, isConfigured } = getOAuthCredentials(platform);
  if (!isConfigured) {
    const msg = `App Induk ${cfg.providerLabel} belum dikonfigurasi. Tambahkan ${cfg.clientIdEnv} dan ${cfg.clientSecretEnv} di file .env server.`;
    return NextResponse.redirect(
      new URL(`/settings/channels/new?oauthError=${encodeURIComponent(msg)}`, req.url)
    );
  }

  const state = crypto.randomBytes(16).toString('hex');
  const redirectUri = `${req.nextUrl.origin}/api/oauth/${platform.toLowerCase()}/callback`;

  const authParams = new URLSearchParams({
    redirect_uri: redirectUri,
    response_type: 'code',
    state,
  });

  if (platform === 'TIKTOK') {
    authParams.set('client_key', clientId);
    authParams.set('scope', cfg.scopes.join(','));
  } else {
    authParams.set('client_id', clientId);
    authParams.set('scope', cfg.scopes.join(platform === 'YOUTUBE' || platform === 'X' ? ' ' : ','));
    if (platform === 'YOUTUBE') {
      authParams.set('access_type', 'offline');
      authParams.set('prompt', 'consent');
    }
    if (platform === 'X') {
      authParams.set('code_challenge', 'challenge');
      authParams.set('code_challenge_method', 'plain');
    }
  }

  const res = NextResponse.redirect(`${cfg.authUrl}?${authParams.toString()}`);
  res.cookies.set(`oauth_state_${platform.toLowerCase()}`, state, {
    httpOnly: true,
    sameSite: 'lax',
    maxAge: 600,
    path: '/',
  });
  return res;
}
