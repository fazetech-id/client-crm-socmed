# Panduan Lengkap Membuat & Menghubungkan Akun Social Media dan WhatsApp Business (WABA) untuk Client

Panduan ini ditujukan bagi client/pengguna yang **belum memiliki akun bisnis** atau **baru ingin membuat dari nol**, hingga berhasil menghubungkannya ke **PulseCRM**.

---

## Persiapan Umum Sebelum Mulai

Siapkan 4 hal berikut agar proses pendaftaran di semua platform berjalan lancar:
1. **Email Bisnis Khusus** (contoh: `admin@namabisnis.com` atau `sosmed@namabisnis.com`) — hindari memakai email pribadi karyawan agar akses perusahaan tetap aman.
2. **Nomor HP Khusus untuk WhatsApp Business API (WABA)** — **wajib nomor baru/khusus** yang *belum* terdaftar di aplikasi WhatsApp biasa / WhatsApp Business di HP (atau hapus akun WA di HP terlebih dahulu sebelum didaftarkan ke Cloud API).
3. **Aset Brand**: Logo perusahaan (rasio 1:1, minimal 512×512 px), nama brand konsisten, deskripsi singkat bisnis, alamat kantor, dan link website.
4. **URL PulseCRM yang sudah HTTPS** (contoh: `https://crm.perusahaananda.com`) — dibutuhkan oleh Meta/platform lain untuk mengirim pesan masuk (*Webhook*) dan *Redirect URI OAuth*.

---

## Opsi Cepat: Hubungkan via Login Langsung (1-Click OAuth Social Connect)

PulseCRM mendukung tombol **Login & Hubungkan** di halaman **Workspace → Channels & Adapters → Hubungkan Channel Baru** untuk Facebook, Instagram, WhatsApp Business, Threads, TikTok, YouTube, dan X. Dengan fitur ini, **client tidak perlu menyalin Token/Secret secara manual**—cukup login ke akun sosial media mereka dan klik **Izinkan**.

### A. Untuk Client (Pengguna Akhir)
1. Pastikan Anda sudah memiliki akun bisnis di platform terkait (misalnya Instagram Business yang tertaut ke Facebook Page).
2. Buka **Workspace → Channels & Adapters → Hubungkan Channel Baru**.
3. Pilih platform, lalu klik tombol **Login & Hubungkan {Platform}**.
4. Login dengan akun sosial media bisnis Anda dan klik **Allow / Izinkan** semua izin yang diminta.

### B. Untuk Admin / Penyedia CRM (Setup "App Induk")
Agar tombol *Login & Hubungkan* aktif untuk semua client, admin/developer cukup mendaftarkan **1 App Induk** per ekosistem (Meta, TikTok, Google, X) lalu mengisi variabel berikut di `.env` server:
- **Meta (Facebook, Instagram, WABA, Threads)**: `META_APP_ID`, `META_APP_SECRET`
- **TikTok**: `TIKTOK_CLIENT_KEY`, `TIKTOK_CLIENT_SECRET`
- **YouTube (Google)**: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`
- **X (Twitter)**: `X_CLIENT_ID`, `X_CLIENT_SECRET`

Daftarkan **Redirect URI / Callback URL** berikut di masing-masing Developer Portal:
- `https://domain-crm-anda.com/api/oauth/facebook/callback`
- `https://domain-crm-anda.com/api/oauth/instagram/callback`
- `https://domain-crm-anda.com/api/oauth/whatsapp/callback`
- `https://domain-crm-anda.com/api/oauth/threads/callback`
- `https://domain-crm-anda.com/api/oauth/tiktok/callback`
- `https://domain-crm-anda.com/api/oauth/youtube/callback`
- `https://domain-crm-anda.com/api/oauth/x/callback`

### C. Syarat Menjadi App Induk & Jika Belum Verifikasi Bisnis
- **Syarat App Induk untuk Publik (Production)**:
  1. Domain publik HTTPS + halaman **Privacy Policy** & **Terms of Service**.
  2. Lolos **App Review** di masing-masing portal (melampirkan video demo cara kerja CRM).
  3. **Business Verification** di Meta (menggunakan dokumen legal seperti NIB/SIUP/NPWP/Akta) untuk membuka izin pesan (`pages_messaging`, `instagram_manage_messages`, `whatsapp_business_messaging`) bagi banyak client.
- **Bagaimana jika BELUM Verifikasi Bisnis?**
  - **Mode Testing / Internal (BISA)**: Di Meta Developer (mode *Development*), akun client masih bisa dihubungkan asalkan didaftarkan secara manual sebagai **Tester** di menu *App Roles*. Di Google/YouTube mode *Testing*, maksimal 100 *Test Users* dapat langsung login tanpa verifikasi Google.
  - **Mode Publik / Banyak Client Bebas Login (BELUM BISA)**: Tanpa *Business Verification* dan *App Review*, client umum yang tidak terdaftar sebagai Tester akan ditolak oleh sistem OAuth Meta/TikTok/Google. Gunakan cara manual di bawah ini untuk setup awal per akun jika App Induk belum selesai di-review.

---

## 1. WhatsApp Business API (WABA) — dari Nol

> [!IMPORTANT]
> Satu nomor HP hanya bisa dipakai untuk **satu** tempat: aplikasi WA di HP **atau** WhatsApp Business Cloud API (CRM). Jika nomor tersebut sebelumnya dipakai di HP, buka WhatsApp di HP → *Settings → Account → Delete my account* terlebih dahulu (riwayat chat di HP akan terhapus).

### Langkah 1: Buat Meta Business Manager
1. Buka [business.facebook.com](https://business.facebook.com/) dan login dengan akun Facebook pengelola.
2. Klik **Create an account**, isi **Nama Bisnis**, **Nama Anda**, dan **Email Bisnis**.
3. Buka email bisnis Anda dan klik tautan verifikasi dari Meta.

### Langkah 2: Buat Aplikasi di Meta for Developers
1. Buka [developers.facebook.com](https://developers.facebook.com/) → klik **My Apps → Create App**.
2. Pilih **Other** (atau **Business**) → pilih tipe **Business**.
3. Isi nama aplikasi (misal: `PulseCRM WhatsApp`), email kontak, dan pilih **Business Portfolio** yang baru dibuat.
4. Di halaman dashboard app, cari **WhatsApp** lalu klik **Set Up**.

### Langkah 3: Daftarkan Nomor & Ambil ID WABA
1. Di menu kiri Meta Developer, masuk ke **WhatsApp → API Setup**.
2. Klik **Add phone number** di bagian bawah, isi nama tampilan bisnis (*Display Name* sesuai nama brand), kategori bisnis, dan masukkan **nomor HP khusus** (format `+628...`), lalu verifikasi kode OTP (SMS/Telepon).
3. Setelah terverifikasi, catat dua ID penting yang tampil di halaman tersebut:
   - **Phone Number ID** (contoh: `109283746556473`)
   - **WhatsApp Business Account (WABA) ID** (contoh: `201928374655432`)

### Langkah 4: Buat System User Permanent Token
*(Token sementara di halaman API Setup hanya bertahan 24 jam, sehingga wajib membuat token permanen.)*
1. Buka [business.facebook.com/settings](https://business.facebook.com/settings/) → **Users → System Users**.
2. Klik **Add**, beri nama (misal `PulseCRM Bot`), pilih role **Admin**.
3. Klik **Assign Assets** → pilih **Apps** → pilih aplikasi Anda → aktifkan **Full Control**.
4. Klik **Generate New Token** → pilih aplikasi Anda → pilih **Token Expiration: Never** → centang izin:
   - `whatsapp_business_messaging`
   - `whatsapp_business_management`
5. Salin dan simpan **Permanent Access Token** tersebut di tempat aman.

### Langkah 5: Hubungkan ke PulseCRM & Pasang Webhook
1. Login ke PulseCRM → buka **Workspace → Channels & Adapters → Hubungkan Channel Baru**.
2. Pilih **WhatsApp Business (WABA)**.
3. Masukkan:
   - **Nomor WhatsApp Business**: `+628...`
   - **Phone Number ID**: ID dari Langkah 3
   - **System User Permanent Token**: token permanen dari Langkah 4
   - **WABA ID**: ID dari Langkah 3
   - **Webhook Verify Token**: buat kata sandi acak sendiri (misal: `pulsecrm_wa_2026`)
4. Salin **Webhook Endpoint** yang muncul di panel kanan PulseCRM (`https://domain-crm-anda.com/api/waba/meta-webhook`), lalu klik **Simpan & Hubungkan**.
5. Kembali ke **Meta Developer → WhatsApp → Configuration → Webhook → Edit**, tempel **Callback URL** dan **Verify Token** yang sama, klik **Verify and Save**, lalu aktifkan (*Subscribe*) field **`messages`**.

---

## 2. Facebook Page — dari Nol

### Langkah 1: Buat Facebook Page Bisnis
1. Buka [facebook.com/pages/create](https://www.facebook.com/pages/create).
2. Isi **Page Name** (nama brand), **Category** (kategori bisnis), dan **Bio**.
3. Upload foto profil (logo) dan cover, lalu simpan.
4. Buka halaman Page Anda → masuk ke **About → Page Transparency** → catat **Page ID** (14–15 digit angka).

### Langkah 2: Ambil Token Messenger & Insights
1. Buka [developers.facebook.com/apps](https://developers.facebook.com/apps/) → buka app bisnis Anda → klik **Add Product → Messenger → Set Up**.
2. Di **Messenger → API Setup**, klik **Add or Remove Pages** dan pilih Facebook Page yang baru dibuat.
3. Klik **Generate Token** di samping nama Page Anda, lalu salin **Page Access Token**.
4. Catat juga **App ID** dan **App Secret** dari menu **App Settings → Basic**.

### Langkah 3: Hubungkan ke PulseCRM
1. Di PulseCRM → **Workspace → Channels & Adapters → Hubungkan Channel Baru → Facebook Page**.
2. Masukkan **Page Handle/Slug**, **Facebook Page ID**, **Page Access Token**, **Meta App ID**, **App Secret**, dan **Webhook Verify Token**.
3. Tempel **Webhook Endpoint** dari PulseCRM ke menu Webhooks di Messenger Meta Developer, lalu klik **Simpan & Hubungkan**.

---

## 3. Instagram Business — dari Nol

> [!IMPORTANT]
> Instagram **wajib** bertipe **Professional (Business/Creator)** dan **terhubung ke Facebook Page** agar DM dan Analytics dapat ditarik melalui API.

### Langkah 1: Buat & Ubah Akun Instagram ke Business
1. Daftar akun Instagram baru di aplikasi Instagram atau [instagram.com](https://www.instagram.com/) menggunakan email bisnis.
2. Buka profil Instagram di aplikasi HP → ketuk menu **☰ (Settings and activity)** → **Account type and tools** → **Switch to professional account**.
3. Pilih **Business** → pilih kategori bisnis → pada langkah menghubungkan ke Facebook, **hubungkan ke Facebook Page** yang dibuat di Bagian 2.

### Langkah 2: Aktifkan Instagram API & Ambil Token
1. Buka [developers.facebook.com/apps](https://developers.facebook.com/apps/) → tambahkan produk **Instagram** (atau gunakan **Graph API Explorer**).
2. Pilih Facebook Page yang terhubung dengan IG → centang izin:
   - `instagram_basic`
   - `instagram_manage_insights`
   - `instagram_manage_messages`
   - `pages_read_engagement`
3. Klik **Generate Access Token** dan tukar ke *Long-Lived Token* (atau gunakan System User Token).
4. Ambil **IG Business Account ID** (angka 17 digit yang diawali `1784...` melalui Graph API Explorer `me/accounts?fields=instagram_business_account`).

### Langkah 3: Hubungkan ke PulseCRM
1. Di PulseCRM → **Hubungkan Channel Baru → Instagram**.
2. Isi **Instagram Handle** (`@namabrand`), **IG Business Account ID**, **Long-Lived Page Access Token**, **Meta App ID**, **App Secret**, dan **Webhook Verify Token**.
3. Daftarkan Webhook Endpoint dari PulseCRM ke Meta Developer → **Simpan & Hubungkan**.

---

## 4. Threads — dari Nol

### Langkah 1: Aktifkan Akun Threads
1. Unduh aplikasi **Threads** atau buka [threads.net](https://www.threads.net/).
2. Login menggunakan **akun Instagram Business** yang sudah dibuat di Bagian 3.

### Langkah 2: Setup Threads API di Meta Developer
1. Di [developers.facebook.com/apps](https://developers.facebook.com/apps/), buat atau edit App → tambahkan Use Case **Access the Threads API**.
2. Masuk ke **Threads API → Settings**, tambahkan akun Threads Anda, selesaikan otorisasi OAuth untuk mendapatkan **Threads User ID** dan **Threads User Access Token**.

### Langkah 3: Hubungkan ke PulseCRM
1. Di PulseCRM → **Hubungkan Channel Baru → Threads**.
2. Isi **Threads Handle**, **Threads User ID**, **Threads User Access Token**, **Meta App ID**, dan **App Secret** → **Simpan & Hubungkan**.

---

## 5. TikTok Business — dari Nol

### Langkah 1: Buat & Ubah ke TikTok Business Account
1. Daftar akun baru di aplikasi TikTok atau [tiktok.com](https://www.tiktok.com/) menggunakan email bisnis.
2. Buka **Profile → ☰ → Settings and privacy → Account → Switch to Business Account** → pilih kategori bisnis Anda.

### Langkah 2: Daftarkan App di TikTok for Developers
1. Buka [developers.tiktok.com](https://developers.tiktok.com/) dan login.
2. Klik **Manage Apps → Connect an App**, isi detail bisnis dan website Anda.
3. Tambahkan produk **Login Kit** dan **Display API** dengan scope `user.info.basic` dan `video.list`.
4. Setelah app disetujui/aktif, salin **Client Key** dan **Client Secret**, serta lakukan otorisasi OAuth untuk mendapatkan **Access Token** dan **Open ID**.

### Langkah 3: Hubungkan ke PulseCRM
1. Di PulseCRM → **Hubungkan Channel Baru → TikTok**.
2. Isi **TikTok Handle** (`@namabrand`), **TikTok Open ID**, **OAuth Access Token**, **Client Key**, dan **Client Secret** → **Simpan & Hubungkan**.

---

## 6. YouTube Channel — dari Nol

### Langkah 1: Buat Channel YouTube Bisnis
1. Login ke [youtube.com](https://www.youtube.com/) dengan akun Google bisnis.
2. Buka [youtube.com/channel_switcher](https://www.youtube.com/channel_switcher) → klik **Create a channel** → beri nama brand Anda.
3. Buka **YouTube Studio** (`studio.youtube.com`) → **Settings → Channel → Advanced Settings** → salin **Channel ID** (berawalan `UC...`).

### Langkah 2: Aktifkan API di Google Cloud Console
1. Buka [console.cloud.google.com](https://console.cloud.google.com/) → buat **New Project** (misal: `PulseCRM YouTube`).
2. Masuk ke **APIs & Services → Library**, cari lalu klik **Enable** pada:
   - **YouTube Data API v3**
   - **YouTube Analytics API**
3. Masuk ke **APIs & Services → Credentials**:
   - Klik **Create Credentials → API Key** → salin **API Key** (`AIzaSy...`).
   - Klik **Create Credentials → OAuth client ID** (pilih *Web application*) → salin **OAuth Client ID** dan lakukan otorisasi untuk mendapat **Refresh/Access Token**.

### Langkah 3: Hubungkan ke PulseCRM
1. Di PulseCRM → **Hubungkan Channel Baru → YouTube**.
2. Isi **YouTube Handle**, **YouTube Channel ID (`UC...`)**, **Google OAuth Token**, **Google Cloud API Key**, dan **Google OAuth Client ID** → **Simpan & Hubungkan**.

---

## 7. X (Twitter) — dari Nol

### Langkah 1: Buat Akun X Bisnis
1. Daftar akun baru di [x.com](https://x.com/) menggunakan email bisnis.
2. Lengkapi nama profil, bio, foto profil logo, dan link website.

### Langkah 2: Setup X Developer Portal
1. Buka [developer.x.com/en/portal/dashboard](https://developer.x.com/en/portal/dashboard) dan daftar akun developer.
2. Buat Project & App baru.
3. Masuk ke **User authentication settings** → aktifkan **OAuth 2.0** dengan izin *Read, Write, and Direct Messages*.
4. Masuk ke tab **Keys and tokens** → salin **OAuth 2.0 Client ID**, **API Key Secret**, dan **Bearer Token**.
5. Catat **X User ID** (angka ID akun Anda).

### Langkah 3: Hubungkan ke PulseCRM
1. Di PulseCRM → **Hubungkan Channel Baru → X (Twitter)**.
2. Isi **X Handle** (`@namabrand`), **X User ID**, **Bearer / OAuth2 Token**, **Client ID**, dan **API Key Secret** → **Simpan & Hubungkan**.

---

## Checklist Verifikasi Setelah Semua Channel Terhubung

1. Buka **Workspace → Channels & Adapters**: pastikan semua channel berstatus **Connected**.
2. Buka **Intelligence → Social Analytics**, klik tombol **Sync API** untuk memastikan data followers & konten mulai tertarik.
3. Buka **CRM → WhatsApp (WABA)**, pilih akun WABA Anda, lalu buat **Template WABA** pertama dan pastikan status Webhook sudah menerima event.
4. Uji kirim pesan DM/WhatsApp dari akun pribadi ke akun bisnis Anda, lalu pastikan pesan masuk muncul di **CRM → Omnichannel Inbox**.
