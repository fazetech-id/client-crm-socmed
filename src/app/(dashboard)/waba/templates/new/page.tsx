'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, CheckCircle2, FileText, Sparkles } from 'lucide-react';
import { PageHeader, Panel, PanelHeader } from '@/components/ui/EnterprisePrimitives';
import { SearchableSelect } from '@/components/ui/SearchableSelect';

interface WabaAccountOption {
  id: string;
  displayName: string;
  handle: string;
}

export default function NewWabaTemplatePage() {
  const router = useRouter();
  const [wabaAccounts, setWabaAccounts] = useState<WabaAccountOption[]>([]);
  const [socialAccountId, setSocialAccountId] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState('MARKETING');
  const [language, setLanguage] = useState('id');
  const [status, setStatus] = useState('APPROVED');
  const [headerText, setHeaderText] = useState('');
  const [bodyText, setBodyText] = useState(
    'Halo {{1}}, terima kasih telah menghubungi tim kami. Ada yang bisa kami bantu hari ini?'
  );
  const [footerText, setFooterText] = useState('Balas STOP untuk berhenti menerima info');
  const [buttonLabel, setButtonLabel] = useState('Hubungi Tim Sales');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const queryAccountId = new URLSearchParams(window.location.search).get('accountId') || '';
    fetch('/api/waba/broadcasts?limit=1')
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        const list: WabaAccountOption[] = json?.wabaAccounts || [];
        setWabaAccounts(list);
        if (queryAccountId && list.some((a) => a.id === queryAccountId)) {
          setSocialAccountId(queryAccountId);
        } else if (list.length > 0) {
          setSocialAccountId(list[0].id);
        }
      })
      .catch(() => {});
  }, []);

  const sanitizedSlug = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '');

  const insertVariable = (varToken: string) => {
    setBodyText((prev) => `${prev}${prev.endsWith(' ') || prev === '' ? '' : ' '}${varToken}`);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!sanitizedSlug || !bodyText.trim()) {
      setError('Nama template dan isi pesan wajib diisi.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/waba/templates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          socialAccountId,
          name: sanitizedSlug,
          category,
          language,
          status,
          headerText: headerText.trim() || null,
          bodyText: bodyText.trim(),
          footerText: footerText.trim() || null,
          buttonLabel: buttonLabel.trim() || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'Gagal menyimpan template WABA.');
        return;
      }
      router.push('/waba');
      router.refresh();
    } catch {
      setError('Terjadi kesalahan jaringan.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Buat Template WABA"
        description="Rancang template pesan WhatsApp Business API dengan variabel dinamis dan preview langsung."
        actions={
          <Link
            href="/waba"
            className="inline-flex items-center gap-2 rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Kembali ke WABA
          </Link>
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Panel className="lg:col-span-7">
          <PanelHeader
            title="Konfigurasi Template"
            subtitle="Nama template otomatis diformat menjadi snake_case sesuai aturan Meta."
          />

          <form onSubmit={handleSubmit} className="space-y-4 p-5">
            {error && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                {error}
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-zinc-700">
                Akun WhatsApp Business (WABA) *
              </label>
              <SearchableSelect
                options={wabaAccounts.map((acc) => ({
                  value: acc.id,
                  label: `${acc.displayName} (${acc.handle})`,
                }))}
                value={socialAccountId}
                onChange={setSocialAccountId}
                placeholder="Pilih akun WABA..."
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-zinc-700">
                  Nama Template *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="contoh: promo_lebaran_2026"
                  className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-indigo-500 focus:outline-none"
                />
                {sanitizedSlug && (
                  <p className="mt-1 text-[11px] text-zinc-500">
                    ID Meta: <code className="text-zinc-800">{sanitizedSlug}</code>
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-zinc-700">
                  Kategori Meta
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-xs text-zinc-800 focus:border-indigo-500 focus:outline-none"
                >
                  <option value="MARKETING">MARKETING (Promo & Penawaran)</option>
                  <option value="UTILITY">UTILITY (Tagihan & Update Order)</option>
                  <option value="AUTHENTICATION">AUTHENTICATION (OTP & Verifikasi)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-zinc-700">Bahasa</label>
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-xs text-zinc-800 focus:border-indigo-500 focus:outline-none"
                >
                  <option value="id">Indonesia (id)</option>
                  <option value="en">English (en)</option>
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-zinc-700">
                  Status Approval
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-xs text-zinc-800 focus:border-indigo-500 focus:outline-none"
                >
                  <option value="APPROVED">APPROVED (Siap Broadcast)</option>
                  <option value="PENDING">PENDING (Menunggu Review Meta)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-zinc-700">
                Header (Opsional)
              </label>
              <input
                type="text"
                value={headerText}
                onChange={(e) => setHeaderText(e.target.value)}
                placeholder="Judul singkat di bagian atas pesan"
                className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="text-xs font-semibold text-zinc-700">Isi Pesan (Body) *</label>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-zinc-400">Sisipkan variabel:</span>
                  {['{{nama_pelanggan}}', '{{no_order}}', '{{tanggal}}', '{{1}}', '{{2}}'].map((token) => (
                    <button
                      key={token}
                      type="button"
                      onClick={() => insertVariable(token)}
                      className="rounded border border-zinc-200 bg-zinc-50 px-1.5 py-0.5 text-[11px] font-medium text-zinc-700 hover:border-indigo-300 hover:text-indigo-600"
                    >
                      {token}
                    </button>
                  ))}
                </div>
              </div>
              <textarea
                rows={5}
                required
                value={bodyText}
                onChange={(e) => setBodyText(e.target.value)}
                className="w-full rounded-lg border border-zinc-200 bg-white p-3 text-xs leading-relaxed text-zinc-900 placeholder:text-zinc-400 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-zinc-700">
                  Footer (Opsional)
                </label>
                <input
                  type="text"
                  value={footerText}
                  onChange={(e) => setFooterText(e.target.value)}
                  placeholder="Catatan kecil di bawah pesan"
                  className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-zinc-700">
                  Tombol CTA (Opsional)
                </label>
                <input
                  type="text"
                  value={buttonLabel}
                  onChange={(e) => setButtonLabel(e.target.value)}
                  placeholder="Contoh: Lihat Katalog"
                  className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 border-t border-zinc-100 pt-4">
              <Link
                href="/waba"
                className="rounded-lg border border-zinc-200 bg-white px-4 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
              >
                Batal
              </Link>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                <FileText className="h-3.5 w-3.5" />
                {submitting ? 'Menyimpan...' : 'Simpan Template'}
              </button>
            </div>
          </form>
        </Panel>

        <Panel className="lg:col-span-5">
          <PanelHeader
            title="Live Preview WhatsApp"
            subtitle="Tampilan pesan yang akan diterima oleh kontak pelanggan."
          />
          <div className="p-5">
            <div className="rounded-xl border border-zinc-200 bg-[#EFEAE2] p-4">
              <div className="max-w-sm rounded-xl rounded-tl-none bg-white p-3.5 shadow-xs">
                {headerText.trim() && (
                  <div className="mb-1.5 text-xs font-bold text-zinc-900">{headerText}</div>
                )}
                <p className="whitespace-pre-line text-xs leading-relaxed text-zinc-800">
                  {bodyText || 'Isi pesan template akan tampil di sini...'}
                </p>
                {footerText.trim() && (
                  <div className="mt-2 text-[11px] text-zinc-400">{footerText}</div>
                )}
                <div className="mt-1.5 text-right text-[10px] text-zinc-400">10:42</div>
                {buttonLabel.trim() && (
                  <div className="mt-2.5 border-t border-zinc-100 pt-2 text-center text-xs font-semibold text-sky-600">
                    {buttonLabel}
                  </div>
                )}
              </div>
            </div>

            <div className="mt-4 space-y-2 rounded-lg border border-zinc-200 bg-zinc-50 p-3.5 text-xs text-zinc-600">
              <div className="flex items-center gap-2 font-semibold text-zinc-800">
                <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
                Panduan Approval Meta
              </div>
              <div className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                <span>Gunakan variabel berurutan (`{'{{1}}'}`, `{'{{2}}'}`) tanpa spasi di dalam kurung.</span>
              </div>
              <div className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                <span>Pastikan kategori sesuai isi pesan agar tidak ditolak oleh sistem review Meta.</span>
              </div>
            </div>
          </div>
        </Panel>
      </div>
    </div>
  );
}
