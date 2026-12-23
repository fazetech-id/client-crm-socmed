# Panduan Setup "App Induk" (Parent App) — 1-Click Login Terbuka untuk Semua Client

Dokumen ini khusus untuk **Pemilik / Developer PulseCRM** agar tombol **"Login & Hubungkan"** di menu **Workspace → Channels & Adapters → Hubungkan Channel Baru** dapat digunakan secara bebas oleh **semua client publik** (tanpa perlu didaftarkan sebagai Tester dan tanpa client perlu menyalin Token/Secret manual).

---

## Persiapan Wajib Sebelum Mendaftar (Untuk Semua Platform)

Siapkan 4 hal berikut agar proses *App Review* di semua platform cepat disetujui:
1. **Domain Publik HTTPS** untuk PulseCRM (contoh: `https://crm.perusahaananda.com`).
2. **Halaman Legal Publik (Sudah Tersedia di PulseCRM)**:
   - Privacy Policy: `https://crm.perusahaananda.com/privacy-policy`
   - Terms of Service: `https://crm.perusahaananda.com/terms`
   - Data Deletion Instructions: `https://crm.perusahaananda.com/data-deletion`
3. **Dokumen Legal Bisnis** (NIB, SIUP/TDP, Akta, atau NPWP Perusahaan + email domain perusahaan seperti `admin@perusahaananda.com`) — wajib untuk **Meta Business Verification**.
4. **Video Screencast Demo (30–90 detik)** yang memperlihatkan:
   - User klik tombol **Login & Hubungkan** di PulseCRM → login → menyetujui izin (*Allow*) → akun terhubung di **Channels & Adapters** → data/pesan tampil di **Inbox / Analytics**.

---

## 1. Meta Ecosystem (Facebook, Instagram, WhatsApp WABA, Threads)

Cukup buat **1 App Induk** di Meta for Developers untuk mencakup Facebook Page, Instagram Business, WhatsApp Business, dan Threads.

### Langkah Setup Teknis
1. Buka [developers.facebook.com](https://developers.facebook.com/) → **My Apps → Create App → Other → Business**.
2. Masuk ke **App Settings → Basic**:
   - Salin **App ID** → isi ke `META_APP_ID` di `.env`.
   - Salin **App Secret** → isi ke `META_APP_SECRET` di `.env`.
   - Isi **App Domains**, **Privacy Policy URL**, **Terms of Service URL**, dan **User Data Deletion URL**.
3. Tambahkan produk: **Facebook Login for Business**, **Instagram**, **WhatsApp**, **Messenger**, dan **Webhooks**.
4. Di **Facebook Login → Settings → Valid OAuth Redirect URIs**, masukkan keempat URL berikut:
   - `https://crm.perusahaananda.com/api/oauth/facebook/callback`
   - `https://crm.perusahaananda.com/api/oauth/instagram/callback`
   - `https://crm.perusahaananda.com/api/oauth/whatsapp/callback`
   - `https://crm.perusahaananda.com/api/oauth/threads/callback`
5. Di **Webhooks**, daftarkan endpoint `https://crm.perusahaananda.com/api/waba/meta-webhook` (dan `/api/webhooks/instagram`) dengan `META_WEBHOOK_VERIFY_TOKEN` yang sama dengan `.env`.

### Langkah Agar Terbuka untuk Semua Client (Go Live)
1. **Business Verification**: Buka [business.facebook.com/settings/security](https://business.facebook.com/settings/security) → selesaikan verifikasi perusahaan (upload NIB/NPWP/Akta & verifikasi domain/email).
2. **App Review**: Di menu **App Review → Permissions and Features**, ajukan izin berikut beserta video demo:
   - **Facebook**: `pages_show_list`, `pages_read_engagement`, `pages_messaging`, `read_insights`
   - **Instagram**: `instagram_basic`, `instagram_manage_insights`, `instagram_manage_messages`
   - **WhatsApp (WABA)**: `whatsapp_business_messaging`, `whatsapp_business_management`, `business_management`
   - **Threads**: `threads_basic`, `threads_manage_insights`, `threads_manage_replies`
3. **Publish / Switch ke Live Mode**: Setelah disetujui, ubah status App di bagian atas dashboard Meta dari **Development** menjadi **Live**.

> **Biaya**: Pendaftaran App Induk, Business Verification, dan App Review Meta **gratis**. Khusus WABA, Meta mengenakan tarif per percakapan template bisnis (di luar kuota gratis *service conversation*).

---

## 2. Google / YouTube

### Langkah Setup Teknis
1. Buka [console.cloud.google.com](https://console.cloud.google.com/) → buat Project baru (misal: `PulseCRM Connector`).
2. Masuk ke **APIs & Services → Library** → aktifkan **YouTube Data API v3** dan **YouTube Analytics API**.
3. Masuk ke **APIs & Services → OAuth consent screen**:
   - Pilih **User Type: External**.
   - Isi nama app (`PulseCRM`), email support, domain resmi, serta link `/privacy-policy` dan `/terms`.
   - Pada bagian **Scopes**, tambahkan:
     - `https://www.googleapis.com/auth/youtube.readonly`
     - `https://www.googleapis.com/auth/yt-analytics.readonly`
4. Masuk ke **APIs & Services → Credentials → Create Credentials → OAuth client ID** (pilih **Web application**):
   - Masukkan **Authorized redirect URI**: `https://crm.perusahaananda.com/api/oauth/youtube/callback`
   - Salin **Client ID** (`GOOGLE_CLIENT_ID`) dan **Client Secret** (`GOOGLE_CLIENT_SECRET`) ke `.env`.

### Langkah Agar Terbuka untuk Semua Client (Go Live)
1. Di halaman **OAuth consent screen**, klik **Publish App** (dari *Testing* ke *In Production*).
2. Karena scope YouTube termasuk sensitif, ajukan **OAuth App Verification** di halaman yang sama dengan melampirkan video demo YouTube & penjelasan kegunaan tiap scope.

> **Biaya**: **Gratis** (kuota bawaan 10.000 unit/hari per project Google Cloud).

---

## 3. TikTok

### Langkah Setup Teknis
1. Buka [developers.tiktok.com](https://developers.tiktok.com/) → **Manage Apps → Connect an App**.
2. Isi informasi bisnis, website, serta link `/privacy-policy` dan `/terms`.
3. Tambahkan produk **Login Kit** dan **Display API**, lalu centang scope:
   - `user.info.basic`
   - `video.list`
4. Pada **Redirect URI**, masukkan:
   - `https://crm.perusahaananda.com/api/oauth/tiktok/callback`
5. Salin **Client Key** (`TIKTOK_CLIENT_KEY`) dan **Client Secret** (`TIKTOK_CLIENT_SECRET`) ke `.env`.

### Langkah Agar Terbuka untuk Semua Client (Go Live)
1. Klik **Submit for Review** di dashboard TikTok Developer dan lampirkan video demo proses login + tampilan analitik di PulseCRM.
2. Setelah disetujui (*Approved*), semua pengguna TikTok Business/Creator dapat langsung login melalui tombol **Login & Hubungkan TikTok**.

> **Biaya**: **Gratis**.

---

## 4. X (Twitter)

### Langkah Setup Teknis
1. Buka [developer.x.com/en/portal/dashboard](https://developer.x.com/en/portal/dashboard) → buat Project & App.
2. Masuk ke **User authentication settings → Set up**:
   - Aktifkan **OAuth 2.0**.
   - Pilih **Type of App: Web App, Automated App or Bot**.
   - App permissions: **Read, Write, and Direct Messages**.
   - **Callback URI / Redirect URL**: `https://crm.perusahaananda.com/api/oauth/x/callback`
   - **Website URL**, **Privacy Policy**, dan **Terms of Service**.
3. Salin **OAuth 2.0 Client ID** (`X_CLIENT_ID`) dan **Client Secret** (`X_CLIENT_SECRET`) ke `.env`.

> **Catatan Biaya X API**: Paket Free X API memiliki batas kuota baca/DM yang sangat kecil (hanya cocok untuk testing dasar). Untuk menarik analitik & DM banyak client secara produksi, X Developer mewajibkan langganan paket berbayar (**Basic** atau **Pro**).

---

## 5. Konfigurasi Final di `.env` Server PulseCRM

Pastikan seluruh variabel App Induk sudah terisi di file `.env` server Anda, lalu restart server (`npm run build && pm2 restart pulsecrm`):

```env
# Meta (Facebook, Instagram, WABA, Threads)
META_APP_ID="isi_meta_app_id"
META_APP_SECRET="isi_meta_app_secret"
META_WEBHOOK_VERIFY_TOKEN="pulsecrm-verify-2026"

# TikTok
TIKTOK_CLIENT_KEY="isi_tiktok_client_key"
TIKTOK_CLIENT_SECRET="isi_tiktok_client_secret"

# Google / YouTube
GOOGLE_CLIENT_ID="isi_google_client_id"
GOOGLE_CLIENT_SECRET="isi_google_client_secret"

# X (Twitter)
X_CLIENT_ID="isi_x_client_id"
X_CLIENT_SECRET="isi_x_client_secret"
```
