import { SocialPlatform } from '@prisma/client';

export interface VerifyTokenParams {
  platform: SocialPlatform;
  accessToken?: string | null;
  externalAccountId?: string | null;
  platformConfig?: Record<string, string>;
}

export interface VerifyTokenResult {
  valid: boolean;
  reason?: string;
}

/**
 * Verifies the provided channel credentials against the official platform API
 * so fake or expired tokens cannot be marked as Connected.
 */
export async function verifyPlatformCredentials(
  params: VerifyTokenParams
): Promise<VerifyTokenResult> {
  const token = params.accessToken?.trim() || '';
  const extId = params.externalAccountId?.trim() || '';
  const googleApiKey = params.platformConfig?.googleApiKey?.trim() || '';

  if (params.platform === 'YOUTUBE' && googleApiKey && extId) {
    try {
      const res = await fetch(
        `https://www.googleapis.com/youtube/v3/channels?part=id&id=${encodeURIComponent(
          extId
        )}&key=${encodeURIComponent(googleApiKey)}`,
        { signal: AbortSignal.timeout(8000) }
      );
      const json = (await res.json()) as {
        items?: unknown[];
        error?: { message?: string };
      };
      if (res.ok && Array.isArray(json.items) && json.items.length > 0) {
        return { valid: true };
      }
      return {
        valid: false,
        reason:
          json?.error?.message ||
          'YouTube Channel ID atau Google API Key tidak valid / channel tidak ditemukan.',
      };
    } catch {
      return { valid: false, reason: 'Gagal menghubungi YouTube API untuk verifikasi.' };
    }
  }

  if (!token) {
    return {
      valid: false,
      reason: 'Access Token / API Key wajib diisi dan valid untuk menghubungkan channel.',
    };
  }

  try {
    if (
      params.platform === 'INSTAGRAM' ||
      params.platform === 'FACEBOOK' ||
      params.platform === 'WHATSAPP'
    ) {
      const endpoint =
        params.platform === 'WHATSAPP' && extId
          ? `https://graph.facebook.com/v21.0/${encodeURIComponent(extId)}?fields=id&access_token=${encodeURIComponent(token)}`
          : `https://graph.facebook.com/v21.0/me?fields=id&access_token=${encodeURIComponent(token)}`;

      const res = await fetch(endpoint, { signal: AbortSignal.timeout(8000) });
      const json = (await res.json()) as { id?: string; error?: { message?: string } };
      if (res.ok && json.id) {
        return { valid: true };
      }
      return {
        valid: false,
        reason: `Verifikasi Meta API gagal: ${json?.error?.message || 'Token atau ID tidak valid.'}`,
      };
    }

    if (params.platform === 'THREADS') {
      const res = await fetch(
        `https://graph.threads.net/v1.0/me?fields=id&access_token=${encodeURIComponent(token)}`,
        { signal: AbortSignal.timeout(8000) }
      );
      const json = (await res.json()) as { id?: string; error?: { message?: string } };
      if (res.ok && json.id) {
        return { valid: true };
      }
      return {
        valid: false,
        reason: `Verifikasi Threads API gagal: ${json?.error?.message || 'Token tidak valid.'}`,
      };
    }

    if (params.platform === 'TIKTOK') {
      const res = await fetch(
        'https://open.tiktokapis.com/v2/user/info/?fields=open_id',
        {
          headers: { Authorization: `Bearer ${token}` },
          signal: AbortSignal.timeout(8000),
        }
      );
      const json = (await res.json()) as { error?: { code?: string; message?: string } };
      if (res.ok && (!json.error || json.error.code === 'ok')) {
        return { valid: true };
      }
      return {
        valid: false,
        reason: `Verifikasi TikTok API gagal: ${json?.error?.message || 'Token tidak valid.'}`,
      };
    }

    if (params.platform === 'YOUTUBE') {
      const res = await fetch(
        'https://www.googleapis.com/youtube/v3/channels?part=id&mine=true',
        {
          headers: { Authorization: `Bearer ${token}` },
          signal: AbortSignal.timeout(8000),
        }
      );
      const json = (await res.json()) as { error?: { message?: string } };
      if (res.ok) {
        return { valid: true };
      }
      return {
        valid: false,
        reason: `Verifikasi YouTube API gagal: ${json?.error?.message || 'Token tidak valid.'}`,
      };
    }

    if (params.platform === 'X') {
      const res = await fetch('https://api.twitter.com/2/users/me', {
        headers: { Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(8000),
      });
      const json = (await res.json()) as { data?: { id?: string }; detail?: string; title?: string };
      if (res.ok && json.data?.id) {
        return { valid: true };
      }
      return {
        valid: false,
        reason: `Verifikasi X API gagal: ${json?.detail || json?.title || 'Token tidak valid.'}`,
      };
    }
  } catch {
    return {
      valid: false,
      reason: `Tidak dapat menghubungi server ${params.platform} untuk verifikasi token.`,
    };
  }

  return { valid: false, reason: 'Platform tidak didukung untuk verifikasi.' };
}
