'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  Check,
  Copy,
  KeyRound,
  ShieldCheck,
  Webhook,
  ExternalLink,
  ListChecks,
  LogIn,
} from 'lucide-react';
import { SocialPlatform } from '@prisma/client';
import { PLATFORM_META } from '@/lib/social/types';
import { PLATFORM_CONFIG_SPECS } from '@/lib/social/channel-configs';
import { PageHeader, Panel, PanelHeader, StatusBadge } from '@/components/ui/EnterprisePrimitives';

const PLATFORMS: SocialPlatform[] = [
  'WHATSAPP',
  'INSTAGRAM',
  'TIKTOK',
  'FACEBOOK',
  'YOUTUBE',
  'X',
  'THREADS',
];

export default function NewChannelPage() {
  const router = useRouter();
  const [selectedPlatform, setSelectedPlatform] = useState<SocialPlatform>('WHATSAPP');
  const [copiedWebhook, setCopiedWebhook] = useState(false);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ valid: boolean; reason?: string } | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [oauthError, setOauthError] = useState('');

  const [form, setForm] = useState({
    handle: '',
    displayName: '',
    profileUrl: '',
    category: 'Brand Official',
    connectionMode: 'OAUTH_API' as const,
    externalAccountId: '',
    syncInterval: 'DAILY' as 'MANUAL' | 'HOURLY' | 'DAILY',
    accessToken: '',
    scopes: PLATFORM_CONFIG_SPECS.WHATSAPP.defaultScopes,
    platformConfig: {} as Record<string, string>,
  });

  const spec = PLATFORM_CONFIG_SPECS[selectedPlatform];
  const meta = PLATFORM_META[selectedPlatform];
  const isMessaging = meta.channelType === 'MESSAGING';
  const [origin, setOrigin] = useState('https://crm.domainanda.com');

  useEffect(() => {
    setOrigin(window.location.origin);
    const err = new URLSearchParams(window.location.search).get('oauthError');
    if (err) setOauthError(err);
  }, []);

  const webhookUrl =
    selectedPlatform === 'WHATSAPP'
      ? `${origin}/api/waba/meta-webhook`
      : `${origin}/api/webhooks/${selectedPlatform.toLowerCase()}`;

  function handleSelectPlatform(p: SocialPlatform) {
    setSelectedPlatform(p);
    setTestResult(null);
    setForm((prev) => ({
      ...prev,
      scopes: PLATFORM_CONFIG_SPECS[p].defaultScopes,
      platformConfig: {},
    }));
  }

  async function handleTestConnection() {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await fetch('/api/social/accounts/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          platform: selectedPlatform,
          accessToken: form.accessToken,
          externalAccountId: form.externalAccountId,
          platformConfig: form.platformConfig,
        }),
      });
      const json = (await res.json()) as { valid: boolean; reason?: string };
      setTestResult(json);
    } catch {
      setTestResult({ valid: false, reason: 'Gagal menghubungi server untuk uji koneksi.' });
    } finally {
      setTesting(false);
    }
  }

  function copyWebhook() {
    navigator.clipboard.writeText(webhookUrl);
    setCopiedWebhook(true);
    setTimeout(() => setCopiedWebhook(false), 1800);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg('');
    setSaving(true);

    try {
      const res = await fetch('/api/social/accounts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          platform: selectedPlatform,
          ...form,
        }),
      });

      const rawText = await res.text();
      let json: { error?: string } = {};
      try {
        json = rawText ? JSON.parse(rawText) : {};
      } catch {
        json = { error: `Server error (${res.status}): respons bukan JSON valid.` };
      }

      setSaving(false);

      if (!res.ok) {
        setErrorMsg(json.error || `Gagal menghubungkan channel (HTTP ${res.status})`);
        return;
      }

      router.push('/settings/channels');
      router.refresh();
    } catch {
      setSaving(false);
      setErrorMsg('Terjadi kesalahan jaringan saat menghubungi server.');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Link
          href="/settings/channels"
          className="inline-flex items-center gap-1.5 text-xs text-zinc-500 hover:text-zinc-900"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Kembali ke Channels & Adapters
        </Link>
      </div>

      <PageHeader
        title="Hubungkan Channel Baru"
        description="Pilih platform integrasi, masukkan API Key / Token khusus platform, dan konfigurasi sinkronisasi."
      />

      {/* Step 1: Integration Catalog */}
      <div className="space-y-2.5">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
          1. Pilih Platform Integrasi
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {PLATFORMS.map((p) => {
            const pMeta = PLATFORM_META[p];
            const pSpec = PLATFORM_CONFIG_SPECS[p];
            const active = selectedPlatform === p;
            return (
              <button
                key={p}
                type="button"
                onClick={() => handleSelectPlatform(p)}
                className={`text-left p-3.5 rounded-lg border transition cursor-pointer flex flex-col justify-between gap-2 ${
                  active
                    ? 'bg-indigo-50/60 border-indigo-500 ring-1 ring-indigo-500/30'
                    : 'bg-white border-zinc-200 hover:border-zinc-300'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-semibold text-zinc-950">{pMeta.label}</span>
                  <StatusBadge
                    label={pMeta.channelType === 'MESSAGING' ? 'Messaging' : 'Social'}
                    tone={pMeta.channelType === 'MESSAGING' ? 'success' : 'info'}
                  />
                </div>
                <div className="text-[11px] text-zinc-500">{pSpec.providerName}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Step 2: 2-Column Enterprise Configuration */}
      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
        <div className="lg:col-span-2 space-y-5">
          {oauthError && (
            <div className="bg-amber-50 border border-amber-200 text-amber-800 text-xs rounded-lg p-3.5">
              <strong>Info OAuth Login:</strong> {oauthError}
            </div>
          )}

          {errorMsg && (
            <div className="bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-md p-3">
              {errorMsg}
            </div>
          )}

          {/* 1-Click OAuth Login Card */}
          <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <div className="text-xs font-semibold text-indigo-950">
                Hubungkan Cepat via Login ({meta.label})
              </div>
              <p className="text-[11px] text-indigo-800/80 mt-0.5">
                Client cukup login & klik Izinkan tanpa perlu salin Token/Secret manual (memerlukan App Induk di `.env`).
              </p>
            </div>
            <a
              href={`/api/oauth/${selectedPlatform.toLowerCase()}/start`}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-indigo-700 transition"
            >
              <LogIn className="w-3.5 h-3.5" />
              Login & Hubungkan {meta.label}
            </a>
          </div>

          {/* Card 1: Identitas */}
          <Panel>
            <PanelHeader
              title={`Identitas ${meta.label}`}
              subtitle={spec.providerName}
              right={<StatusBadge label={isMessaging ? 'Messaging' : 'Social Media'} tone={isMessaging ? 'success' : 'info'} />}
            />
            <div className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-medium text-zinc-600 mb-1.5">
                    {spec.identifierLabel}
                  </label>
                  <input
                    required
                    placeholder={spec.identifierPlaceholder}
                    value={form.handle}
                    onChange={(e) => setForm({ ...form, handle: e.target.value })}
                    className="w-full h-9 bg-white border border-zinc-200 rounded-md px-3 text-[13px] text-zinc-900 font-mono focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-zinc-600 mb-1.5">
                    Display Name *
                  </label>
                  <input
                    required
                    placeholder={isMessaging ? 'CS WhatsApp Official' : 'Brand Official Account'}
                    value={form.displayName}
                    onChange={(e) => setForm({ ...form, displayName: e.target.value })}
                    className="w-full h-9 bg-white border border-zinc-200 rounded-md px-3 text-[13px] text-zinc-900 focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-medium text-zinc-600 mb-1.5">
                    Kategori Channel
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="w-full h-9 bg-white border border-zinc-200 rounded-md px-3 text-[13px] text-zinc-900"
                  >
                    <option value="Brand Official">Brand Official</option>
                    <option value="Customer Support">Customer Support</option>
                    <option value="Sales Outbound">Sales Outbound</option>
                    <option value="Campaign">Campaign / Ads</option>
                    <option value="Regional">Regional Account</option>
                  </select>
                </div>

                {!isMessaging ? (
                  <div>
                    <label className="block text-[11px] font-medium text-zinc-600 mb-1.5">
                      Profile URL
                    </label>
                    <input
                      type="url"
                      placeholder="https://..."
                      value={form.profileUrl}
                      onChange={(e) => setForm({ ...form, profileUrl: e.target.value })}
                      className="w-full h-9 bg-white border border-zinc-200 rounded-md px-3 text-[13px] text-zinc-900"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="block text-[11px] font-medium text-zinc-600 mb-1.5">
                      {spec.externalIdLabel}
                    </label>
                    <input
                      placeholder={spec.externalIdPlaceholder}
                      value={form.externalAccountId}
                      onChange={(e) => setForm({ ...form, externalAccountId: e.target.value })}
                      className="w-full h-9 bg-white border border-zinc-200 rounded-md px-3 text-[13px] text-zinc-900 font-mono"
                    />
                  </div>
                )}
              </div>
            </div>
          </Panel>

          {/* Card 2: API Credentials & Adapter */}
          <Panel>
            <PanelHeader
              title="Kredensial API & Konfigurasi Adapter"
              subtitle={`Metode autentikasi: ${spec.authMethod}`}
              right={<KeyRound className="w-4 h-4 text-zinc-400" />}
            />
            <div className="p-5 space-y-4">
              {!isMessaging ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] font-medium text-zinc-600 mb-1.5">Frekuensi Sync Metrik</label>
                    <select
                      value={form.syncInterval}
                      onChange={(e) =>
                        setForm({ ...form, syncInterval: e.target.value as 'MANUAL' | 'HOURLY' | 'DAILY' })
                      }
                      className="w-full h-9 bg-white border border-zinc-200 rounded-md px-3 text-[13px] text-zinc-900"
                    >
                      <option value="HOURLY">Hourly (Realtime)</option>
                      <option value="DAILY">Daily</option>
                      <option value="MANUAL">On-Demand (Sync Button)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-zinc-600 mb-1.5">
                      {spec.externalIdLabel}
                    </label>
                    <input
                      placeholder={spec.externalIdPlaceholder}
                      value={form.externalAccountId}
                      onChange={(e) => setForm({ ...form, externalAccountId: e.target.value })}
                      className="w-full h-9 bg-white border border-zinc-200 rounded-md px-3 text-[13px] text-zinc-900 font-mono"
                    />
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between bg-emerald-50 border border-emerald-200 rounded-md px-3.5 py-2.5 text-[12px] text-emerald-900">
                  <span>Mode Penerimaan Pesan: <strong className="font-semibold">Real-time Webhook</strong> (tanpa jadwal polling)</span>
                </div>
              )}

              <div className="bg-zinc-50 border border-zinc-200 rounded-lg p-4 space-y-4">
                <div>
                  <label className="block text-[11px] font-medium text-zinc-700 mb-1.5">
                    {spec.tokenLabel}
                  </label>
                  <input
                    type="password"
                    placeholder="Paste API Access Token..."
                    value={form.accessToken}
                    onChange={(e) => setForm({ ...form, accessToken: e.target.value })}
                    className="w-full h-9 bg-white border border-zinc-200 rounded-md px-3 text-[13px] text-zinc-900 font-mono"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {spec.extraFields.map((field) => (
                    <div key={field.key}>
                      <label className="block text-[11px] font-medium text-zinc-700 mb-1.5">
                        {field.label}
                      </label>
                      <input
                        type={field.isSecret ? 'password' : 'text'}
                        placeholder={field.placeholder}
                        value={form.platformConfig[field.key] || ''}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            platformConfig: {
                              ...form.platformConfig,
                              [field.key]: e.target.value,
                            },
                          })
                        }
                        className={`w-full h-9 bg-white border border-zinc-200 rounded-md px-3 text-[13px] text-zinc-900 ${
                          field.mono ? 'font-mono' : ''
                        }`}
                      />
                    </div>
                  ))}
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-zinc-700 mb-1.5">
                    Permission Scopes
                  </label>
                  <input
                    value={form.scopes}
                    onChange={(e) => setForm({ ...form, scopes: e.target.value })}
                    className="w-full h-9 bg-white border border-zinc-200 rounded-md px-3 text-[12px] text-zinc-700 font-mono"
                  />
                </div>
              </div>
            </div>
          </Panel>

          {testResult && (
            <div
              className={`rounded-md border p-3 text-xs ${
                testResult.valid
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-rose-200 bg-rose-50 text-rose-700'
              }`}
            >
              {testResult.valid
                ? `Koneksi API ${meta.label} berhasil diverifikasi (Valid).`
                : `Koneksi Gagal: ${testResult.reason || 'Kredensial tidak valid.'}`}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-3">
            <Link
              href="/settings/channels"
              className="h-9 px-4 rounded-md border border-zinc-200 bg-white text-xs font-medium text-zinc-700 inline-flex items-center"
            >
              Batal
            </Link>
            <button
              type="button"
              disabled={testing}
              onClick={handleTestConnection}
              className="h-9 px-4 rounded-md border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 disabled:opacity-50 text-xs font-medium text-indigo-700 cursor-pointer"
            >
              {testing ? 'Menguji Koneksi...' : 'Test Connection'}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-9 px-5 rounded-md bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-xs font-medium text-white cursor-pointer"
            >
              {saving ? 'Menyimpan...' : `Simpan & Hubungkan ${meta.label}`}
            </button>
          </div>
        </div>

        {/* Right Column: Setup Guide & Webhook Info */}
        <div className="space-y-4">
          <Panel>
            <PanelHeader
              title="Webhook Endpoint"
              subtitle="Daftarkan URL ini di developer console"
              right={<Webhook className="w-4 h-4 text-zinc-400" />}
            />
            <div className="p-4 space-y-2.5">
              <div className="flex items-center gap-2 bg-zinc-50 border border-zinc-200 rounded-md p-2">
                <code className="text-[11px] font-mono text-zinc-700 truncate flex-1">{webhookUrl}</code>
                <button
                  type="button"
                  onClick={copyWebhook}
                  className="p-1 rounded hover:bg-zinc-200 text-zinc-500 cursor-pointer shrink-0"
                  title="Salin Webhook URL"
                >
                  {copiedWebhook ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
              <p className="text-[11px] text-zinc-500">
                Seluruh token dan secret key disimpan dalam bentuk ter-masking (<code className="font-mono">••••xxxx</code>) di database.
              </p>
            </div>
          </Panel>

          <Panel>
            <PanelHeader
              title="Panduan Lengkap (Pemula)"
              subtitle={`Ikuti langkah urut untuk ${meta.label}`}
              right={<ShieldCheck className="w-4 h-4 text-zinc-400" />}
            />
            <div className="p-4 space-y-4">
              <a
                href={spec.portalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 transition"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                {spec.portalLabel}
              </a>

              <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3 space-y-1.5">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-900">
                  <ListChecks className="w-3.5 h-3.5 text-amber-600" />
                  Yang Perlu Disiapkan:
                </div>
                <ul className="list-disc pl-4 space-y-1 text-[11px] text-amber-800">
                  {spec.prerequisites.map((req, idx) => (
                    <li key={idx}>{req}</li>
                  ))}
                </ul>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {spec.capabilities.map((cap) => (
                  <span
                    key={cap}
                    className="text-[10px] font-medium px-2 py-0.5 rounded bg-zinc-100 text-zinc-700 border border-zinc-200"
                  >
                    {cap}
                  </span>
                ))}
              </div>

              <ol className="space-y-2.5 text-[12px] text-zinc-600">
                {spec.setupSteps.map((step, i) => (
                  <li key={i} className="flex items-start gap-2.5">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-[10px] font-bold text-white mt-0.5">
                      {i + 1}
                    </span>
                    <span className="leading-relaxed">{step}</span>
                  </li>
                ))}
              </ol>
            </div>
          </Panel>
        </div>
      </form>
    </div>
  );
}
