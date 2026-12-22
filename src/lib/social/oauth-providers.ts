import { SocialPlatform } from '@prisma/client';

export interface OAuthProviderConfig {
  platform: SocialPlatform;
  providerLabel: string;
  authUrl: string;
  tokenUrl: string;
  clientIdEnv: string;
  clientSecretEnv: string;
  scopes: string[];
}

export const OAUTH_PROVIDERS: Record<SocialPlatform, OAuthProviderConfig> = {
  FACEBOOK: {
    platform: 'FACEBOOK',
    providerLabel: 'Meta (Facebook Login)',
    authUrl: 'https://www.facebook.com/v21.0/dialog/oauth',
    tokenUrl: 'https://graph.facebook.com/v21.0/oauth/access_token',
    clientIdEnv: 'META_APP_ID',
    clientSecretEnv: 'META_APP_SECRET',
    scopes: ['pages_show_list', 'pages_read_engagement', 'pages_messaging', 'read_insights'],
  },
  INSTAGRAM: {
    platform: 'INSTAGRAM',
    providerLabel: 'Meta (Instagram Business Login)',
    authUrl: 'https://www.facebook.com/v21.0/dialog/oauth',
    tokenUrl: 'https://graph.facebook.com/v21.0/oauth/access_token',
    clientIdEnv: 'META_APP_ID',
    clientSecretEnv: 'META_APP_SECRET',
    scopes: [
      'instagram_basic',
      'instagram_manage_insights',
      'instagram_manage_messages',
      'pages_show_list',
      'pages_read_engagement',
    ],
  },
  WHATSAPP: {
    platform: 'WHATSAPP',
    providerLabel: 'Meta (WhatsApp Business Login)',
    authUrl: 'https://www.facebook.com/v21.0/dialog/oauth',
    tokenUrl: 'https://graph.facebook.com/v21.0/oauth/access_token',
    clientIdEnv: 'META_APP_ID',
    clientSecretEnv: 'META_APP_SECRET',
    scopes: ['whatsapp_business_messaging', 'whatsapp_business_management', 'business_management'],
  },
  THREADS: {
    platform: 'THREADS',
    providerLabel: 'Meta Threads OAuth',
    authUrl: 'https://threads.net/oauth/authorize',
    tokenUrl: 'https://graph.threads.net/oauth/access_token',
    clientIdEnv: 'META_APP_ID',
    clientSecretEnv: 'META_APP_SECRET',
    scopes: ['threads_basic', 'threads_manage_insights', 'threads_manage_replies'],
  },
  TIKTOK: {
    platform: 'TIKTOK',
    providerLabel: 'TikTok Login Kit',
    authUrl: 'https://www.tiktok.com/v2/auth/authorize/',
    tokenUrl: 'https://open.tiktokapis.com/v2/oauth/token/',
    clientIdEnv: 'TIKTOK_CLIENT_KEY',
    clientSecretEnv: 'TIKTOK_CLIENT_SECRET',
    scopes: ['user.info.basic', 'video.list'],
  },
  YOUTUBE: {
    platform: 'YOUTUBE',
    providerLabel: 'Google / YouTube OAuth 2.0',
    authUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
    tokenUrl: 'https://oauth2.googleapis.com/token',
    clientIdEnv: 'GOOGLE_CLIENT_ID',
    clientSecretEnv: 'GOOGLE_CLIENT_SECRET',
    scopes: [
      'https://www.googleapis.com/auth/youtube.readonly',
      'https://www.googleapis.com/auth/yt-analytics.readonly',
    ],
  },
  X: {
    platform: 'X',
    providerLabel: 'X (Twitter) OAuth 2.0',
    authUrl: 'https://twitter.com/i/oauth2/authorize',
    tokenUrl: 'https://api.twitter.com/2/oauth2/token',
    clientIdEnv: 'X_CLIENT_ID',
    clientSecretEnv: 'X_CLIENT_SECRET',
    scopes: ['tweet.read', 'users.read', 'dm.read', 'dm.write', 'offline.access'],
  },
};

export function getOAuthCredentials(platform: SocialPlatform) {
  const cfg = OAUTH_PROVIDERS[platform];
  const clientId = process.env[cfg.clientIdEnv]?.trim() || '';
  const clientSecret = process.env[cfg.clientSecretEnv]?.trim() || '';
  return { cfg, clientId, clientSecret, isConfigured: Boolean(clientId && clientSecret) };
}
