'use client';

import { useEffect, useState } from 'react';
import { HardDrive, Cloud, Save, ShieldCheck } from 'lucide-react';
import { PageHeader, Panel, PanelHeader, StatusBadge, TableSkeleton } from '@/components/ui/EnterprisePrimitives';

interface StorageConfig {
  provider: 'LOCAL' | 'S3';
  localDir: string;
  s3Bucket: string;
  s3Region: string;
  s3Endpoint: string;
  s3AccessKey: string;
  s3SecretKey: string;
  s3SecretKeyMasked: string;
  s3PublicUrl: string;
  maxFileSizeMb: number;
}

export default function StorageSettingsPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [form, setForm] = useState<StorageConfig>({
    provider: 'LOCAL',
    localDir: 'public/uploads/inbox',
    s3Bucket: '',
    s3Region: 'ap-southeast-1',
    s3Endpoint: '',
    s3AccessKey: '',
    s3SecretKey: '',
    s3SecretKeyMasked: '',
    s3PublicUrl: '',
    maxFileSizeMb: 25,
  });

  useEffect(() => {
    fetch('/api/admin/storage').then(async (res) => {
      if (res.ok) {
        const data = await res.json();
        setForm({
          ...data.setting,
          s3SecretKey: '',
        });
      }
      setLoading(false);
    });
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSavedBanner(false);
    setErrorMsg('');

    const res = await fetch('/api/admin/storage', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });

    const data = await res.json();
    setSaving(false);

    if (!res.ok) {
      setErrorMsg(data.error || 'Gagal menyimpan konfigurasi storage');
      return;
    }

    setForm({ ...data.setting, s3SecretKey: '' });
    setSavedBanner(true);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Media & Storage Settings"
        description="Atur lokasi penyimpanan lampiran media Omnichannel Inbox: Local Filesystem atau S3-Compatible Object Storage (AWS S3, Cloudflare R2, MinIO)."
      />

      {loading ? (
        <Panel><TableSkeleton rows={5} /></Panel>
      ) : (
        <form onSubmit={handleSave} className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
          <div className="lg:col-span-2 space-y-5">
            {savedBanner && (
              <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-md px-4 py-2.5">
                Konfigurasi penyimpanan media berhasil disimpan.
              </div>
            )}
            {errorMsg && (
              <div className="bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-md px-4 py-2.5">
                {errorMsg}
              </div>
            )}

            {/* Provider Selector */}
            <Panel>
              <PanelHeader title="Pilih Provider Penyimpanan" />
              <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <button
                  type="button"
                  onClick={() => setForm({ ...form, provider: 'LOCAL' })}
                  className={`text-left p-4 rounded-lg border transition cursor-pointer flex items-start gap-3 ${
                    form.provider === 'LOCAL'
                      ? 'bg-indigo-50/70 border-indigo-500 ring-1 ring-indigo-500/30'
                      : 'bg-white border-zinc-200 hover:border-zinc-300'
                  }`}
                >
                  <HardDrive className={`w-5 h-5 mt-0.5 ${form.provider === 'LOCAL' ? 'text-indigo-600' : 'text-zinc-400'}`} />
                  <div>
                    <div className="text-[13px] font-semibold text-zinc-950">Local Server Storage</div>
                    <div className="text-[11px] text-zinc-500 mt-0.5">
                      Simpan file langsung di direktori lokal server (<code className="font-mono">public/uploads</code>).
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setForm({ ...form, provider: 'S3' })}
                  className={`text-left p-4 rounded-lg border transition cursor-pointer flex items-start gap-3 ${
                    form.provider === 'S3'
                      ? 'bg-indigo-50/70 border-indigo-500 ring-1 ring-indigo-500/30'
                      : 'bg-white border-zinc-200 hover:border-zinc-300'
                  }`}
                >
                  <Cloud className={`w-5 h-5 mt-0.5 ${form.provider === 'S3' ? 'text-indigo-600' : 'text-zinc-400'}`} />
                  <div>
                    <div className="text-[13px] font-semibold text-zinc-950">S3-Compatible Storage</div>
                    <div className="text-[11px] text-zinc-500 mt-0.5">
                      AWS S3, Cloudflare R2, MinIO, atau DigitalOcean Spaces untuk skala enterprise.
                    </div>
                  </div>
                </button>
              </div>
            </Panel>

            {/* Provider Config */}
            <Panel>
              <PanelHeader
                title={form.provider === 'LOCAL' ? 'Konfigurasi Local Storage' : 'Konfigurasi S3-Compatible'}
              />
              <div className="p-5 space-y-4">
                {form.provider === 'LOCAL' ? (
                  <div>
                    <label className="block text-[11px] font-medium text-zinc-600 mb-1.5">
                      Direktori Penyimpanan Lokal
                    </label>
                    <input
                      required
                      value={form.localDir}
                      onChange={(e) => setForm({ ...form, localDir: e.target.value })}
                      className="w-full h-9 bg-white border border-zinc-200 rounded-md px-3 text-[13px] font-mono"
                    />
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-[11px] font-medium text-zinc-600 mb-1.5">Bucket Name *</label>
                        <input
                          required
                          placeholder="pulsecrm-media"
                          value={form.s3Bucket}
                          onChange={(e) => setForm({ ...form, s3Bucket: e.target.value })}
                          className="w-full h-9 bg-white border border-zinc-200 rounded-md px-3 text-[13px] font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-zinc-600 mb-1.5">Region</label>
                        <input
                          placeholder="ap-southeast-1 / auto"
                          value={form.s3Region}
                          onChange={(e) => setForm({ ...form, s3Region: e.target.value })}
                          className="w-full h-9 bg-white border border-zinc-200 rounded-md px-3 text-[13px] font-mono"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-[11px] font-medium text-zinc-600 mb-1.5">
                          Custom Endpoint (Opsional untuk R2 / MinIO)
                        </label>
                        <input
                          placeholder="https://<account>.r2.cloudflarestorage.com"
                          value={form.s3Endpoint}
                          onChange={(e) => setForm({ ...form, s3Endpoint: e.target.value })}
                          className="w-full h-9 bg-white border border-zinc-200 rounded-md px-3 text-[13px] font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-zinc-600 mb-1.5">
                          Public CDN Base URL (Opsional)
                        </label>
                        <input
                          placeholder="https://cdn.domainanda.com"
                          value={form.s3PublicUrl}
                          onChange={(e) => setForm({ ...form, s3PublicUrl: e.target.value })}
                          className="w-full h-9 bg-white border border-zinc-200 rounded-md px-3 text-[13px] font-mono"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-[11px] font-medium text-zinc-600 mb-1.5">Access Key ID *</label>
                        <input
                          required
                          value={form.s3AccessKey}
                          onChange={(e) => setForm({ ...form, s3AccessKey: e.target.value })}
                          className="w-full h-9 bg-white border border-zinc-200 rounded-md px-3 text-[13px] font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-zinc-600 mb-1.5">
                          Secret Access Key{' '}
                          {form.s3SecretKeyMasked && (
                            <span className="font-mono text-zinc-400">(Tersimpan: {form.s3SecretKeyMasked})</span>
                          )}
                        </label>
                        <input
                          type="password"
                          placeholder={form.s3SecretKeyMasked ? 'Kosongkan jika tetap' : 'Paste Secret Key...'}
                          value={form.s3SecretKey}
                          onChange={(e) => setForm({ ...form, s3SecretKey: e.target.value })}
                          className="w-full h-9 bg-white border border-zinc-200 rounded-md px-3 text-[13px] font-mono"
                        />
                      </div>
                    </div>
                  </div>
                )}

                <div className="pt-2 border-t border-zinc-100">
                  <label className="block text-[11px] font-medium text-zinc-600 mb-1.5">
                    Batas Maksimal Ukuran File (MB)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={200}
                    value={form.maxFileSizeMb}
                    onChange={(e) => setForm({ ...form, maxFileSizeMb: Number(e.target.value) })}
                    className="w-36 h-9 bg-white border border-zinc-200 rounded-md px-3 text-[13px] font-mono"
                  />
                </div>
              </div>
            </Panel>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="h-9 px-5 rounded-md bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-xs font-medium text-white inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                {saving ? 'Menyimpan...' : 'Simpan Pengaturan Storage'}
              </button>
            </div>
          </div>

          <Panel>
            <PanelHeader title="Status & Format Didukung" right={<ShieldCheck className="w-4 h-4 text-zinc-400" />} />
            <div className="p-4 space-y-3 text-[12px]">
              <div className="flex justify-between">
                <span className="text-zinc-500">Provider Aktif</span>
                <StatusBadge label={form.provider} tone={form.provider === 'S3' ? 'accent' : 'success'} />
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">Max File Size</span>
                <span className="font-mono text-zinc-900">{form.maxFileSizeMb} MB</span>
              </div>
              <div className="pt-2 border-t border-zinc-100 space-y-1.5 text-[11px] text-zinc-500">
                <div className="font-medium text-zinc-700">Limitasi File WhatsApp Business (WABA):</div>
                <div className="flex justify-between">
                  <span>Image (JPG, PNG, WebP)</span>
                  <span className="font-mono text-zinc-800">Maks 5 MB</span>
                </div>
                <div className="flex justify-between">
                  <span>Video (MP4, 3GPP)</span>
                  <span className="font-mono text-zinc-800">Maks 16 MB</span>
                </div>
                <div className="flex justify-between">
                  <span>Audio (MP3, OGG, AAC, M4A)</span>
                  <span className="font-mono text-zinc-800">Maks 16 MB</span>
                </div>
                <div className="flex justify-between">
                  <span>Document (PDF, Office, TXT)</span>
                  <span className="font-mono text-zinc-800">Maks 100 MB</span>
                </div>
              </div>
            </div>
          </Panel>
        </form>
      )}
    </div>
  );
}
