'use client';

import { useEffect, useState, useCallback, use } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  RefreshCw,
  Trash2,
  KeyRound,
  Check,
  Copy,
  Webhook,
  Activity,
} from 'lucide-react';
import { SocialPlatform } from '@prisma/client';
import { PLATFORM_META } from '@/lib/social/types';
import { PLATFORM_CONFIG_SPECS } from '@/lib/social/channel-configs';
import { formatDateShort } from '@/lib/format';
import {
  PageHeader,
  Panel,
  PanelHeader,
  StatusBadge,
  TableSkeleton,
} from '@/components/ui/EnterprisePrimitives';

interface ChannelDetail {
  id: string;
  platform: SocialPlatform;
  handle: string;
  displayName: string;
  profileUrl: string | null;
  category: string;
  connectionMode: 'MANUAL_CSV' | 'OAUTH_API';
  externalAccountId: string | null;
  syncInterval: 'MANUAL' | 'HOURLY' | 'DAILY';
  accessTokenMasked: string | null;
  scopes: string | null;
  configJson: string | null;
  isConnected: boolean;
  lastSyncedAt: string | null;
  _count: { posts: number; metricsDaily: number };
}

export default function ChannelDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const [channel, setChannel] = useState<ChannelDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ valid: boolean; reason?: string } | null>(null);
  const [savedBanner, setSavedBanner] = useState(false);
  const [copiedWebhook, setCopiedWebhook] = useState(false);
  const [origin, setOrigin] = useState('https://crm.domainanda.com');

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  const [form, setForm] = useState({
    handle: '',
    displayName: '',
    profileUrl: '',
    category: 'Brand Official',
    connectionMode: 'OAUTH_API' as const,
    externalAccountId: '',
    syncInterval: 'DAILY' as 'MANUAL' | 'HOURLY' | 'DAILY',
    accessToken: '',
    scopes: '',
    platformConfig: {} as Record<string, string>,
    isConnected: true,
  });

  const loadChannel = useCallback(async () => {
    setLoading(true);
    const res = await fetch(`/api/social/accounts/${id}`);
    if (res.ok) {
      const data = await res.json();
      const ch: ChannelDetail = data.account;
      setChannel(ch);

      let parsedConfig: Record<string, string> = {};
      try {
        if (ch.configJson) parsedConfig = JSON.parse(ch.configJson);
      } catch {
        parsedConfig = {};
      }

      setForm({
        handle: ch.handle,
        displayName: ch.displayName,
        profileUrl: ch.profileUrl || '',
        category: ch.category || 'Brand Official',
        connectionMode: 'OAUTH_API',
        externalAccountId: ch.externalAccountId || '',
        syncInterval: ch.syncInterval || 'DAILY',
        accessToken: '',
        scopes: ch.scopes || PLATFORM_CONFIG_SPECS[ch.platform].defaultScopes,
        platformConfig: parsedConfig,
        isConnected: ch.isConnected,
      });
    }
    setLoading(false);
  }, [id]);

  useEffect(() => {
    loadChannel();
  }, [loadChannel]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSavedBanner(false);
    const res = await fetch(`/api/social/accounts/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });
    setSaving(false);
    if (res.ok) {
      setSavedBanner(true);
      loadChannel();
    }
  }

  async function handleSyncNow() {
    await fetch(`/api/social/accounts/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ syncNow: true }),
    });
    loadChannel();
  }

  async function handleTestConnection() {
    if (!channel) return;
    setTesting(true);
    setTestResult(null);
    try {
      const res = await fetch('/api/social/accounts/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          accountId: id,
          platform: channel.platform,
          accessToken: form.accessToken,
          externalAccountId: form.externalAccountId,
          platformConfig: form.platformConfig,
        }),
      });
      const json = (await res.json()) as { valid: boolean; reason?: string };
      setTestResult(json);
      loadChannel();
    } catch {
      setTestResult({ valid: false, reason: 'Gagal menghubungi server.' });
    } finally {
      setTesting(false);
    }
  }

  async function handleDelete() {
    if (!channel) return;
    if (!confirm(`Putuskan & hapus channel ${channel.displayName}?`)) return;
    const res = await fetch(`/api/social/accounts/${id}`, { method: 'DELETE' });
    if (res.ok) {
      router.push('/settings/channels');
      router.refresh();
    }
  }

  if (loading) return <Panel><TableSkeleton rows={6} /></Panel>;
  if (!channel) return <div className="p-6 text-sm text-rose-600">Channel tidak ditemukan.</div>;

  const spec = PLATFORM_CONFIG_SPECS[channel.platform];
  const meta = PLATFORM_META[channel.platform];
  const isMessaging = meta.channelType === 'MESSAGING';
  const webhookUrl =
    channel.platform === 'WHATSAPP'
      ? `${origin}/api/waba/meta-webhook`
      : `${origin}/api/webhooks/${channel.platform.toLowerCase()}`;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <Link
          href="/settings/channels"
          className="inline-flex items-center gap-1.5 text-xs text-zinc-500 hover:text-zinc-900"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Kembali ke Channels & Adapters
        </Link>
      </div>

      <PageHeader
        title={`${channel.displayName} (${meta.label})`}
        description={`${spec.providerName} · ${channel.handle}`}
        actions={
          <>
            <button
              type="button"
              onClick={handleSyncNow}
              className="h-8 px-3 rounded-md bg-white border border-zinc-200 hover:border-zinc-300 text-xs font-medium text-zinc-700 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Sync Sekarang
            </button>
            <button
              type="button"
              onClick={handleDelete}
              className="h-8 px-3 rounded-md bg-rose-50 border border-rose-200 hover:bg-rose-100 text-xs font-medium text-rose-700 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" /> Hapus Channel
            </button>
          </>
        }
      />

      {savedBanner && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-md px-4 py-2.5">
          Konfigurasi channel berhasil disimpan.
        </div>
      )}

      <form onSubmit={handleSave} className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
        <div className="lg:col-span-2 space-y-5">
          <Panel>
            <PanelHeader title="Identitas & Status Koneksi" />
            <div className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-medium text-zinc-600 mb-1.5">
                    {spec.identifierLabel}
                  </label>
                  <input
                    required
                    value={form.handle}
                    onChange={(e) => setForm({ ...form, handle: e.target.value })}
                    className="w-full h-9 bg-white border border-zinc-200 rounded-md px-3 text-[13px] text-zinc-900 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-zinc-600 mb-1.5">Display Name *</label>
                  <input
                    required
                    value={form.displayName}
                    onChange={(e) => setForm({ ...form, displayName: e.target.value })}
                    className="w-full h-9 bg-white border border-zinc-200 rounded-md px-3 text-[13px] text-zinc-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-medium text-zinc-600 mb-1.5">Kategori Channel</label>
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

                {!isMessaging && (
                  <div>
                    <label className="block text-[11px] font-medium text-zinc-600 mb-1.5">Profile URL</label>
                    <input
                      type="url"
                      value={form.profileUrl}
                      onChange={(e) => setForm({ ...form, profileUrl: e.target.value })}
                      className="w-full h-9 bg-white border border-zinc-200 rounded-md px-3 text-[13px] text-zinc-900"
                    />
                  </div>
                )}
              </div>

              <label className="flex items-center gap-2 text-xs text-zinc-700 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={form.isConnected}
                  onChange={(e) => setForm({ ...form, isConnected: e.target.checked })}
                  className="rounded border-zinc-300"
                />
                <span>Sinkronisasi aktif (Connected)</span>
              </label>
            </div>
          </Panel>

          <Panel>
            <PanelHeader
              title={`Kredensial & Parameter ${meta.label}`}
              subtitle={spec.authMethod}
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
                      <option value="HOURLY">Hourly</option>
                      <option value="DAILY">Daily</option>
                      <option value="MANUAL">On-Demand (Sync Button)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-zinc-600 mb-1.5">
                      {spec.externalIdLabel}
                    </label>
                    <input
                      value={form.externalAccountId}
                      onChange={(e) => setForm({ ...form, externalAccountId: e.target.value })}
                      className="w-full h-9 bg-white border border-zinc-200 rounded-md px-3 text-[13px] text-zinc-900 font-mono"
                    />
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
                  <div className="bg-emerald-50 border border-emerald-200 rounded-md px-3.5 h-9 flex items-center text-[12px] text-emerald-900">
                    Penerimaan Pesan: <strong className="ml-1 font-semibold">Real-time Webhook</strong>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-zinc-600 mb-1.5">
                      {spec.externalIdLabel}
                    </label>
                    <input
                      value={form.externalAccountId}
                      onChange={(e) => setForm({ ...form, externalAccountId: e.target.value })}
                      className="w-full h-9 bg-white border border-zinc-200 rounded-md px-3 text-[13px] text-zinc-900 font-mono"
                    />
                  </div>
                </div>
              )}

              <div className="bg-zinc-50 border border-zinc-200 rounded-lg p-4 space-y-4">
                <div>
                  <label className="block text-[11px] font-medium text-zinc-700 mb-1.5">
                    {spec.tokenLabel}{' '}
                    {channel.accessTokenMasked && (
                      <span className="font-mono text-zinc-400">(Tersimpan: {channel.accessTokenMasked})</span>
                    )}
                  </label>
                  <input
                    type="password"
                    placeholder="Kosongkan jika tidak mengubah token"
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
                ? 'Koneksi API valid dan channel berstatus Connected.'
                : `Koneksi Gagal: ${testResult.reason || 'Kredensial tidak valid.'}`}
            </div>
          )}

          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              disabled={testing}
              onClick={handleTestConnection}
              className="h-9 px-4 rounded-md border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 disabled:opacity-50 text-xs font-medium text-indigo-700 cursor-pointer"
            >
              {testing ? 'Menguji Koneksi...' : 'Test Connection'}
            </button>
            <button
              type="button"
              onClick={handleSyncNow}
              className="h-9 px-3.5 rounded-md border border-zinc-200 bg-white hover:bg-zinc-50 text-xs font-medium text-zinc-700 cursor-pointer"
            >
              Sync Sekarang
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-9 px-5 rounded-md bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-xs font-medium text-white cursor-pointer"
            >
              {saving ? 'Menyimpan...' : 'Simpan Perubahan'}
            </button>
          </div>
        </div>

        {/* Right Column: Diagnostics & Webhook */}
        <div className="space-y-4">
          <Panel>
            <PanelHeader title="Status Diagnostik" right={<Activity className="w-4 h-4 text-zinc-400" />} />
            <div className="p-4 space-y-2.5 text-[12px]">
              <div className="flex justify-between">
                <span className="text-zinc-500">Status</span>
                <StatusBadge
                  label={channel.isConnected ? 'Connected' : 'Paused'}
                  tone={channel.isConnected ? 'success' : 'warning'}
                />
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">Last Synced</span>
                <span className="font-mono text-zinc-800">{formatDateShort(channel.lastSyncedAt)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">Daily Snapshots</span>
                <span className="font-mono text-zinc-800">{channel._count.metricsDaily}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">Tracked Posts</span>
                <span className="font-mono text-zinc-800">{channel._count.posts}</span>
              </div>
            </div>
          </Panel>

          <Panel>
            <PanelHeader title="Webhook Endpoint" right={<Webhook className="w-4 h-4 text-zinc-400" />} />
            <div className="p-4 space-y-2">
              <div className="flex items-center gap-2 bg-zinc-50 border border-zinc-200 rounded-md p-2">
                <code className="text-[11px] font-mono text-zinc-700 truncate flex-1">{webhookUrl}</code>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(webhookUrl);
                    setCopiedWebhook(true);
                    setTimeout(() => setCopiedWebhook(false), 1800);
                  }}
                  className="p-1 rounded hover:bg-zinc-200 text-zinc-500 cursor-pointer shrink-0"
                >
                  {copiedWebhook ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>
          </Panel>
        </div>
      </form>
    </div>
  );
}
