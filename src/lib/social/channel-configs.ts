import { SocialPlatform } from '@prisma/client';

export interface PlatformFieldDef {
  key: string;
  label: string;
  placeholder: string;
  isSecret?: boolean;
  mono?: boolean;
}

export interface PlatformConfigSpec {
  providerName: string;
  authMethod: string;
  portalUrl: string;
  portalLabel: string;
  prerequisites: string[];
  capabilities: string[];
  setupSteps: string[];
  identifierLabel: string;
  identifierPlaceholder: string;
  externalIdLabel: string;
  externalIdPlaceholder: string;
  tokenLabel: string;
  defaultScopes: string;
  extraFields: PlatformFieldDef[];
}

export const PLATFORM_CONFIG_SPECS: Record<SocialPlatform, PlatformConfigSpec> = {
  INSTAGRAM: {
    providerName: 'Meta Graph API (Instagram)',
    authMethod: 'OAuth 2.0 + Page Access Token',
    portalUrl: 'https://developers.facebook.com/apps/',
    portalLabel: 'Buka Meta for Developers',
    prerequisites: [
      'Akun Instagram sudah diubah ke Professional (Business/Creator) di aplikasi IG.',
      'Akun Instagram sudah ditautkan ke salah satu Facebook Page bisnis Anda.',
    ],
    capabilities: ['Omnichannel DM Inbox', 'Follower & Reach Analytics', 'Post Performance'],
    setupSteps: [
      'Ubah akun IG ke akun Bisnis: buka Instagram → Pengaturan → Jenis Akun & Fitur → Beralih ke Akun Profesional, lalu hubungkan ke Facebook Page Anda.',
      'Buka Meta for Developers (klik tombol di atas) → klik "Create App" → pilih tipe "Business" → beri nama aplikasi Anda.',
      'Di dashboard aplikasi Meta, klik "Add Product" → pilih "Instagram" (atau Instagram Graph API) dan "Webhooks".',
      'Masuk ke menu Graph API Explorer / Token Generator → pilih Facebook Page yang terhubung dengan IG → centang izin instagram_basic, instagram_manage_messages, instagram_manage_insights → klik Generate Access Token.',
      'Salin "Meta App ID" & "App Secret" (dari menu App Settings → Basic), "IG Business Account ID", dan "Page Access Token" ke form di sebelah kiri.',
      'Salin "Webhook Endpoint" di atas ke menu Webhooks di Meta, lalu isi "Verify Token" yang sama persis di Meta dan di form sebelah kiri.',
    ],
    identifierLabel: 'Instagram Handle *',
    identifierPlaceholder: '@brand.id',
    externalIdLabel: 'IG Business Account ID',
    externalIdPlaceholder: '17841400000000000',
    tokenLabel: 'Long-Lived Page Access Token',
    defaultScopes: 'instagram_basic,instagram_manage_insights,instagram_manage_messages,pages_read_engagement',
    extraFields: [
      { key: 'metaAppId', label: 'Meta App ID', placeholder: '102938475612345', mono: true },
      { key: 'metaAppSecret', label: 'Meta App Secret', placeholder: '••••••••••••', isSecret: true, mono: true },
      { key: 'webhookVerifyToken', label: 'Webhook Verify Token', placeholder: 'pulsecrm-ig-verify', isSecret: true, mono: true },
    ],
  },
  FACEBOOK: {
    providerName: 'Meta Graph API (Facebook Page)',
    authMethod: 'OAuth 2.0 + Page Access Token',
    portalUrl: 'https://developers.facebook.com/apps/',
    portalLabel: 'Buka Meta for Developers',
    prerequisites: [
      'Anda adalah Admin dari Halaman Facebook (Facebook Page) bisnis.',
      'Memiliki akun Meta for Developers yang sudah terverifikasi.',
    ],
    capabilities: ['Messenger Inbox', 'Page Insights', 'Lead Ads Attribution'],
    setupSteps: [
      'Buka Halaman Facebook Anda → masuk ke menu "About / Tentang" → "Page Transparency" untuk menyalin "Facebook Page ID" (angka 14-15 digit).',
      'Buka Meta for Developers → buat atau pilih aplikasi bisnis Anda → klik "Add Product" → pilih "Messenger".',
      'Di menu Messenger → API Setup → pilih Halaman Facebook Anda → klik "Generate Token" (centang izin pages_messaging dan pages_read_engagement).',
      'Salin "Meta App ID" & "App Secret" (dari App Settings → Basic), "Facebook Page ID", dan "Page Access Token" ke form di sebelah kiri.',
      'Pada bagian Webhooks di menu Messenger, tempel "Webhook Endpoint" dari panel kanan atas dan samakan "Webhook Verify Token".',
    ],
    identifierLabel: 'Page Handle / Slug *',
    identifierPlaceholder: 'BrandCRMPage',
    externalIdLabel: 'Facebook Page ID',
    externalIdPlaceholder: '10492817263544',
    tokenLabel: 'Page Access Token',
    defaultScopes: 'pages_show_list,pages_read_engagement,pages_messaging,read_insights',
    extraFields: [
      { key: 'metaAppId', label: 'Meta App ID', placeholder: '102938475612345', mono: true },
      { key: 'metaAppSecret', label: 'Meta App Secret', placeholder: '••••••••••••', isSecret: true, mono: true },
      { key: 'webhookVerifyToken', label: 'Webhook Verify Token', placeholder: 'pulsecrm-fb-verify', isSecret: true, mono: true },
    ],
  },
  THREADS: {
    providerName: 'Meta Threads API',
    authMethod: 'OAuth 2.0 User Token',
    portalUrl: 'https://developers.facebook.com/apps/',
    portalLabel: 'Buka Meta for Developers',
    prerequisites: [
      'Akun Threads aktif dan sudah terhubung dengan akun Instagram bisnis.',
    ],
    capabilities: ['Threads Replies Inbox', 'Profile & Post Insights'],
    setupSteps: [
      'Buka Meta for Developers → buat aplikasi baru → pilih Use Case "Access the Threads API".',
      'Masuk ke menu Threads API → Settings → tambahkan akun Threads Anda sebagai Tester / Production User dan selesaikan izin OAuth.',
      'Salin "Threads User ID", "Meta App ID", "App Secret", dan "Threads User Access Token" ke form di sebelah kiri.',
    ],
    identifierLabel: 'Threads Handle *',
    identifierPlaceholder: '@brand.id',
    externalIdLabel: 'Threads User ID',
    externalIdPlaceholder: '250000000000000',
    tokenLabel: 'Threads User Access Token',
    defaultScopes: 'threads_basic,threads_manage_insights,threads_manage_replies',
    extraFields: [
      { key: 'metaAppId', label: 'Meta App ID', placeholder: '102938475612345', mono: true },
      { key: 'metaAppSecret', label: 'Meta App Secret', placeholder: '••••••••••••', isSecret: true, mono: true },
    ],
  },
  WHATSAPP: {
    providerName: 'WhatsApp Business Cloud API',
    authMethod: 'System User Token + API Key / WABA ID',
    portalUrl: 'https://business.facebook.com/settings/whatsapp-business-accounts',
    portalLabel: 'Buka Meta Business Suite',
    prerequisites: [
      'Nomor HP khusus WhatsApp Business (belum terdaftar di aplikasi WA biasa, atau siap dimigrasi ke Cloud API).',
      'Akun Meta Business Manager aktif.',
    ],
    capabilities: ['2-Way Messaging Inbox', 'Template Messages', 'Lead Attribution'],
    setupSteps: [
      'Buka Meta Business Suite → masuk ke "Business Settings" → "Accounts" → "WhatsApp Accounts" → salin "WhatsApp Business Account (WABA) ID".',
      'Buka Meta for Developers → pilih aplikasi Anda → klik menu "WhatsApp" → "API Setup". Di sana Anda akan melihat "Phone Number ID" (salin ke kolom Phone Number ID di kiri).',
      'Untuk token permanen (agar tidak kadaluarsa tiap 24 jam): di Business Settings → "Users" → "System Users" → buat user Admin → klik "Generate New Token" dengan izin whatsapp_business_messaging & whatsapp_business_management.',
      'Tempel token tersebut ke kolom "System User Permanent Token" di sebelah kiri, lalu masukkan nomor WA dengan format internasional (+628...).',
      'Terakhir, di menu WhatsApp → "Configuration" pada Meta Developer, tempel "Webhook Endpoint" dari panel kanan atas dan samakan "Webhook Verify Token", lalu klik Verify & Save dan centang subscribe "messages".',
    ],
    identifierLabel: 'Nomor WhatsApp Business *',
    identifierPlaceholder: '+6281234567890',
    externalIdLabel: 'Phone Number ID',
    externalIdPlaceholder: '109283746556473',
    tokenLabel: 'System User Permanent Token',
    defaultScopes: 'whatsapp_business_messaging,whatsapp_business_management',
    extraFields: [
      { key: 'whatsappApiKey', label: 'WhatsApp API Key / BSP Key', placeholder: 'wa_live_key_...', isSecret: true, mono: true },
      { key: 'wabaId', label: 'WhatsApp Business Account (WABA) ID', placeholder: '201928374655432', mono: true },
      { key: 'webhookVerifyToken', label: 'Webhook Verify Token', placeholder: 'pulsecrm-wa-verify', isSecret: true, mono: true },
      { key: 'businessCategory', label: 'Business Vertical', placeholder: 'SaaS / Retail / Services' },
    ],
  },
  TIKTOK: {
    providerName: 'TikTok Business / Display API',
    authMethod: 'OAuth 2.0 Client Key & Secret',
    portalUrl: 'https://developers.tiktok.com/apps/',
    portalLabel: 'Buka TikTok for Developers',
    prerequisites: [
      'Akun TikTok Business atau akun kreator yang aktif.',
    ],
    capabilities: ['Video Performance Analytics', 'Follower Growth', 'DM / Comment Leads'],
    setupSteps: [
      'Login ke TikTok for Developers (klik tombol di atas) → klik "Manage Apps" → "Connect an App".',
      'Aktifkan produk "Login Kit" dan "Display API" (tambahkan scope user.info.basic & video.list).',
      'Setelah aplikasi dibuat, salin "Client Key" dan "Client Secret" dari halaman detail aplikasi.',
      'Lakukan otorisasi OAuth untuk mendapatkan "Access Token" dan "Open ID", lalu tempel semuanya ke form di sebelah kiri.',
    ],
    identifierLabel: 'TikTok Handle *',
    identifierPlaceholder: '@brand.tiktok',
    externalIdLabel: 'TikTok Open ID / Advertiser ID',
    externalIdPlaceholder: '7192837465102938475',
    tokenLabel: 'OAuth Access Token',
    defaultScopes: 'user.info.basic,video.list,research.data.basic',
    extraFields: [
      { key: 'clientKey', label: 'TikTok Client Key', placeholder: 'aw1234567890abcdef', mono: true },
      { key: 'clientSecret', label: 'TikTok Client Secret', placeholder: '••••••••••••', isSecret: true, mono: true },
    ],
  },
  YOUTUBE: {
    providerName: 'YouTube Data & Analytics API v3',
    authMethod: 'Google Cloud API Key + OAuth 2.0',
    portalUrl: 'https://console.cloud.google.com/apis/library',
    portalLabel: 'Buka Google Cloud Console',
    prerequisites: [
      'Akun Google yang mengelola Channel YouTube bisnis Anda.',
    ],
    capabilities: ['Video & Shorts Views', 'Subscriber Growth', 'Channel Analytics'],
    setupSteps: [
      'Buka Google Cloud Console → buat Project baru → masuk ke "APIs & Services" → "Library", lalu cari dan klik "Enable" pada "YouTube Data API v3" dan "YouTube Analytics API".',
      'Masuk ke menu "Credentials" → klik "Create Credentials" → pilih "API Key" (salin ke kolom Google Cloud API Key).',
      'Klik lagi "Create Credentials" → pilih "OAuth Client ID" (tipe Web Application) untuk mendapatkan "Client ID" dan Refresh Token.',
      'Buka YouTube Studio → "Settings" → "Channel" → "Advanced Settings" (atau salin dari URL channel Anda) untuk mendapatkan "YouTube Channel ID" yang berawalan "UC...".',
    ],
    identifierLabel: 'YouTube Handle *',
    identifierPlaceholder: '@BrandChannel',
    externalIdLabel: 'YouTube Channel ID (UC...)',
    externalIdPlaceholder: 'UC_x5XG1OV2P6uZZ5FSM9Ttw',
    tokenLabel: 'Google OAuth Refresh / Access Token',
    defaultScopes: 'youtube.readonly,yt-analytics.readonly',
    extraFields: [
      { key: 'googleApiKey', label: 'Google Cloud API Key', placeholder: 'AIzaSy...', isSecret: true, mono: true },
      { key: 'oauthClientId', label: 'Google OAuth Client ID', placeholder: '12345-abc.apps.googleusercontent.com', mono: true },
    ],
  },
  X: {
    providerName: 'X (Twitter) API v2',
    authMethod: 'Bearer Token + OAuth 2.0',
    portalUrl: 'https://developer.x.com/en/portal/dashboard',
    portalLabel: 'Buka X Developer Portal',
    prerequisites: [
      'Akun X (Twitter) yang sudah mendaftar di X Developer Portal (minimal paket Free/Basic).',
    ],
    capabilities: ['DM Inbox', 'Tweet & Thread Impressions', 'Follower Metrics'],
    setupSteps: [
      'Buka X Developer Portal → masuk ke "Projects & Apps" → pilih atau buat App baru.',
      'Masuk ke tab "User authentication settings" → aktifkan OAuth 2.0 (beri izin Read, Write, dan Direct Message).',
      'Masuk ke tab "Keys and tokens" → salin "Client ID", "API Key Secret", dan "Bearer Token" ke form di sebelah kiri.',
      'Untuk mengetahui "X User ID" (angka), cek profil Anda melalui endpoint /2/users/by/username/:username atau tools lookup ID.',
    ],
    identifierLabel: 'X Handle *',
    identifierPlaceholder: '@brand_id',
    externalIdLabel: 'X User ID',
    externalIdPlaceholder: '1492837465102938',
    tokenLabel: 'App Bearer Token / OAuth2 Token',
    defaultScopes: 'tweet.read,users.read,dm.read,dm.write,offline.access',
    extraFields: [
      { key: 'xClientId', label: 'X OAuth 2.0 Client ID', placeholder: 'bXh2...', mono: true },
      { key: 'xApiSecret', label: 'X API Key Secret', placeholder: '••••••••••••', isSecret: true, mono: true },
    ],
  },
};

export function maskSecretValue(val?: string): string {
  if (!val || val.trim().length === 0) return '';
  const t = val.trim();
  if (t.startsWith('••••')) return t;
  if (t.length <= 6) return '••••••';
  return `••••${t.slice(-4)}`;
}
