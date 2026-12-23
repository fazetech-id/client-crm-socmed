# Panduan Deploy Production — PulseCRM

Dokumen ini menjelaskan langkah-langkah deploy aplikasi **PulseCRM** (Next.js `16.5.3`, Prisma `6.19.3`, React `19.3.1`) ke environment **Production** (VPS Linux dengan PM2 + Nginx, atau Docker).

---

## 1. Prasyarat Server

- **Node.js** `v20.x` atau `v22.x` LTS
- **Database**:
  - **Direkomendasikan untuk Production**: PostgreSQL 15+ (managed RDS, Supabase, Neon, atau PostgreSQL lokal di VPS)
  - **Staging / Skala Kecil**: SQLite (`file:./dev.db` dengan backup berkala)
- **Domain + HTTPS (SSL)**: Wajib jika menggunakan **Meta WhatsApp Cloud API Webhook** (`/api/waba/meta-webhook`)
- **Object Storage (Opsional, Direkomendasikan)**: Amazon S3, Cloudflare R2, atau MinIO untuk lampiran media Omnichannel Inbox (dapat diatur langsung dari UI **Workspace → Media & Storage**)

---

## 2. Konfigurasi Environment Variables (`.env`)

Buat file `.env` di root project pada server production:

```env
# PostgreSQL (direkomendasikan untuk production)
DATABASE_URL="postgresql://USER:PASSWORD@HOST:5432/pulsecrm?schema=public"

# Atau jika tetap menggunakan SQLite untuk staging:
# DATABASE_URL="file:/var/data/pulsecrm/prod.db"

# Wajib diganti dengan random string minimal 32 karakter
# Generate via: openssl rand -base64 32
AUTH_SECRET="ganti-dengan-random-secret-minimal-32-karakter"

NODE_ENV="production"
PORT=3000

# Opsional: App Induk untuk 1-Click OAuth Social Connect (/api/oauth/[platform]/callback)
META_APP_ID=""
META_APP_SECRET=""
TIKTOK_CLIENT_KEY=""
TIKTOK_CLIENT_SECRET=""
GOOGLE_CLIENT_ID=""
GOOGLE_CLIENT_SECRET=""
X_CLIENT_ID=""
X_CLIENT_SECRET=""
```

> [!IMPORTANT]
> Jangan pernah menggunakan `AUTH_SECRET` default di production. Pastikan `AUTH_SECRET` bersifat rahasia dan unik per environment.

---

## 3. Migrasi Database ke PostgreSQL (Otomatis dari `.env`)

Prisma secara bawaan mewajibkan `provider` ditulis literal di `prisma/schema.prisma`, namun di project ini sudah disediakan script `scripts/sync-prisma-provider.mjs` (otomatis jalan saat `npm run build` atau `npm run db:sync`) yang membaca `DB_PROVIDER` / `DATABASE_URL` dari `.env`.

Untuk production menggunakan PostgreSQL, cukup atur di `.env`:
```env
DB_PROVIDER="postgresql"
DATABASE_URL="postgresql://USER:PASSWORD@HOST:5432/pulsecrm?schema=public"
```
Lalu jalankan:
```bash
npm run db:sync
```
*(Perintah di atas otomatis mengubah `provider` di `prisma/schema.prisma` menjadi `postgresql`, menjalankan `npx prisma generate`, dan menyinkronkan schema via `npx prisma db push`.)*
3. **Isi Data Sistem Inti (Tanpa Data Dummy)**:
   ```bash
   npx prisma db seed
   ```
   Secara default, `seed.ts` **hanya** membuat Role & Permission default, Department, Storage Setting, dan 1 akun Admin awal (tanpa kontak, deal, chat, atau metrik dummy). Anda juga bisa menentukan akun admin via env:
   ```bash
   SEED_ADMIN_EMAIL="admin@perusahaan.com" SEED_ADMIN_PASSWORD="PasswordKuat123!" npx prisma db seed
   ```
   *(Jika butuh data demo untuk staging, jalankan `SEED_DEMO_DATA=true npx prisma db seed`.)*

---

## 4. Build & Jalankan di VPS (PM2 + Nginx)

### A. Install Dependencies & Build
```bash
npm ci
npx prisma generate
npm run build
```

### B. Jalankan dengan PM2
```bash
npm install -g pm2
pm2 start npm --name "pulsecrm" -- start
pm2 save
pm2 startup
```

Untuk memantau log dan status:
```bash
pm2 status
pm2 logs pulsecrm
```

### C. Reverse Proxy Nginx + HTTPS (Certbot)
Buat konfigurasi site Nginx (misal `/etc/nginx/sites-available/pulsecrm`):

```nginx
server {
    listen 80;
    server_name crm.domainanda.com;

    client_max_body_size 105M; # Mengakomodasi batas dokumen WABA hingga 100MB

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }
}
```

Aktifkan konfigurasi dan pasang SSL gratis Let's Encrypt:
```bash
sudo ln -s /etc/nginx/sites-available/pulsecrm /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
sudo certbot --nginx -d crm.domainanda.com
```

---

## 5. Alternatif Deploy via Docker

Jika ingin menjalankan aplikasi dalam container, buat `Dockerfile` di root project:

```dockerfile
FROM node:20-alpine AS base
WORKDIR /app

FROM base AS deps
COPY package.json package-lock.json ./
RUN npm ci

FROM base AS builder
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npx prisma generate
RUN npm run build

FROM base AS runner
WORKDIR /app
ENV NODE_ENV=production
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/public ./public
COPY --from=builder /app/prisma ./prisma

EXPOSE 3000
CMD ["npm", "run", "start"]
```

Build & jalankan:
```bash
docker build -t pulsecrm:latest .
docker run -d --name pulsecrm -p 3000:3000 --env-file .env pulsecrm:latest
```

---

## 6. Checklist Pasca-Deploy (Wajib)

1. **Verifikasi Keamanan Akun**:
   - Login ke dashboard dan periksa **Workspace → Team & Access**; ubah password akun bawaan seed.
2. **Konfigurasi Media Storage (S3 / R2)**:
   - Buka **Workspace → Media & Storage**, pilih provider **S3 / Compatible** jika menggunakan container/serverless agar file lampiran Inbox tidak hilang saat redeploy.
3. **Hubungkan Meta WhatsApp Business (WABA) Live**:
   - Masukkan **Phone Number ID** dan **Permanent Access Token** di **Workspace → Channels & Adapters**.
   - Buka **WhatsApp (WABA) → Profil Bisnis**, isi **Webhook Verify Token** lalu simpan.
   - Di **Meta Developer Console → WhatsApp → Configuration**, daftarkan:
     - **Callback URL**: `https://crm.domainanda.com/api/waba/meta-webhook`
     - **Verify Token**: sama dengan token yang disimpan di Profil Bisnis WABA.
     - Subscribe field: `messages`.
4. **Verifikasi Build & Test Sebelum Release**:
   ```bash
   npx tsc --noEmit
   npm test
   ```
