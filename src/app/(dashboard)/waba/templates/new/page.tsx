'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  CheckCircle2,
  Copy,
  ExternalLink,
  FileText,
  Phone,
  Plus,
  Reply,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { PageHeader, Panel, PanelHeader } from '@/components/ui/EnterprisePrimitives';
import { SearchableSelect } from '@/components/ui/SearchableSelect';
import { extractTemplateVariables, interpolateTemplateText } from '@/lib/waba/template-vars';

interface WabaAccountOption {
  id: string;
  displayName: string;
  handle: string;
}

type ButtonType = 'QUICK_REPLY' | 'URL' | 'PHONE_NUMBER' | 'COPY_CODE';

interface BuilderButton {
  type: ButtonType;
  text: string;
  url?: string;
  phoneNumber?: string;
  example?: string;
}

export default function NewWabaTemplatePage() {
  const router = useRouter();
  const [wabaAccounts, setWabaAccounts] = useState<WabaAccountOption[]>([]);
  const [socialAccountId, setSocialAccountId] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState('MARKETING');
  const [language, setLanguage] = useState('id');
  const [headerFormat, setHeaderFormat] = useState('NONE');
  const [headerText, setHeaderText] = useState('');
  const [headerExample, setHeaderExample] = useState('');
  const [bodyText, setBodyText] = useState(
    'Halo {{nama_pelanggan}}, pesanan {{no_order}} sedang kami proses. Terima kasih telah berbelanja!'
  );
  const [bodyExamples, setBodyExamples] = useState<Record<string, string>>({
    nama_pelanggan: 'Budi Santoso',
    no_order: 'INV-2026-001',
  });
  const [footerText, setFooterText] = useState('Balas STOP untuk berhenti menerima info');
  const [buttons, setButtons] = useState<BuilderButton[]>([
    { type: 'QUICK_REPLY', text: 'Hubungi Tim Sales' },
  ]);
  const [authButtonLabel, setAuthButtonLabel] = useState('Salin Kode');
  const [codeExpirationMinutes, setCodeExpirationMinutes] = useState('10');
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

  const isAuth = category === 'AUTHENTICATION';
  const headerVars = !isAuth && headerFormat === 'TEXT' ? extractTemplateVariables(headerText) : [];
  const bodyVars = !isAuth ? extractTemplateVariables(bodyText) : [];
  const urlCount = buttons.filter((b) => b.type === 'URL').length;
  const phoneCount = buttons.filter((b) => b.type === 'PHONE_NUMBER').length;
  const copyCount = buttons.filter((b) => b.type === 'COPY_CODE').length;

  const insertVariable = (varToken: string) => {
    setBodyText((prev) => `${prev}${prev.endsWith(' ') || prev === '' ? '' : ' '}${varToken}`);
  };

  const addButton = (type: ButtonType) => {
    if (buttons.length >= 10) return;
    if (type === 'URL' && urlCount >= 2) return;
    if (type === 'PHONE_NUMBER' && phoneCount >= 1) return;
    if (type === 'COPY_CODE' && copyCount >= 1) return;

    let nextBtn: BuilderButton;
    if (type === 'QUICK_REPLY') {
      nextBtn = { type, text: 'Balas Cepat' };
    } else if (type === 'URL') {
      nextBtn = { type, text: 'Kunjungi Website', url: 'https://example.com' };
    } else if (type === 'PHONE_NUMBER') {
      nextBtn = { type, text: 'Hubungi Kami', phoneNumber: '+6281234567890' };
    } else {
      nextBtn = { type: 'COPY_CODE', text: 'Salin Kode Promo', example: 'PROMO2026' };
    }

    // Meta requires QUICK_REPLY buttons and CTA buttons to be grouped (not interleaved)
    const combined = [...buttons, nextBtn];
    const quickReplies = combined.filter((b) => b.type === 'QUICK_REPLY');
    const ctas = combined.filter((b) => b.type !== 'QUICK_REPLY');
    setButtons([...quickReplies, ...ctas]);
  };

  const updateButton = (idx: number, patch: Partial<BuilderButton>) => {
    setButtons((prev) => prev.map((b, i) => (i === idx ? { ...b, ...patch } : b)));
  };

  const removeButton = (idx: number) => {
    setButtons((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!sanitizedSlug || (!isAuth && !bodyText.trim())) {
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
          headerFormat: isAuth ? 'NONE' : headerFormat,
          headerText: !isAuth && headerFormat === 'TEXT' ? headerText.trim() || null : null,
          headerExample: headerVars.length > 0 ? headerExample.trim() || 'Promo' : null,
          bodyText: isAuth
            ? '{{1}} adalah kode verifikasi Anda. Demi keamanan, jangan bagikan kode ini.'
            : bodyText.trim(),
          bodyExamples: isAuth ? undefined : bodyExamples,
          footerText: isAuth ? null : footerText.trim() || null,
          buttons: isAuth ? undefined : buttons,
          buttonLabel: isAuth ? authButtonLabel.trim() || 'Salin Kode' : undefined,
          codeExpirationMinutes: isAuth && codeExpirationMinutes ? Number(codeExpirationMinutes) : null,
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

  const previewBodyText = isAuth
    ? '123456 adalah kode verifikasi Anda. Demi keamanan, jangan bagikan kode ini.'
    : interpolateTemplateText(bodyText, bodyExamples);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Buat Template WABA"
        description="Rancang template pesan sesuai standar resmi Meta WhatsApp Manager (Header, Body + Contoh Variabel, Footer, & Multi-Tombol)."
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
            title="Konfigurasi Template Meta"
            subtitle="Status approval otomatis ditentukan oleh hasil review Meta setelah template disubmit."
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

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-zinc-700">
                  Nama Template *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="contoh: konfirmasi_order_v1"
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
                  Kategori Meta *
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

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-zinc-700">Bahasa *</label>
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-xs text-zinc-800 focus:border-indigo-500 focus:outline-none"
                >
                  <option value="id">Indonesia (id)</option>
                  <option value="en">English (en)</option>
                  <option value="en_US">English US (en_US)</option>
                  <option value="ms">Melayu (ms)</option>
                  <option value="ar">Arabic (ar)</option>
                  <option value="ja">Japanese (ja)</option>
                  <option value="zh_CN">Chinese (zh_CN)</option>
                </select>
              </div>
            </div>

            {isAuth ? (
              <div className="space-y-4 rounded-lg border border-amber-200 bg-amber-50/60 p-4">
                <div className="text-xs font-semibold text-amber-900">
                  Format Resmi Meta Authentication (OTP)
                </div>
                <p className="text-[11px] leading-relaxed text-amber-800">
                  Sesuai kebijakan Meta WhatsApp Cloud API, konten isi pesan dan disclaimer keamanan untuk kategori{' '}
                  <strong>AUTHENTICATION</strong> dikelola langsung oleh Meta dan tidak dapat diubah bebas.
                </p>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-zinc-700">
                      Masa Berlaku OTP (Menit, Opsional)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={90}
                      value={codeExpirationMinutes}
                      onChange={(e) => setCodeExpirationMinutes(e.target.value)}
                      placeholder="10"
                      className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-xs text-zinc-900 focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-zinc-700">
                      Label Tombol Salin OTP
                    </label>
                    <input
                      type="text"
                      maxLength={25}
                      value={authButtonLabel}
                      onChange={(e) => setAuthButtonLabel(e.target.value)}
                      placeholder="Salin Kode"
                      className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-xs text-zinc-900 focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-zinc-700">
                      Tipe Header (Opsional)
                    </label>
                    <select
                      value={headerFormat}
                      onChange={(e) => setHeaderFormat(e.target.value)}
                      className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-xs text-zinc-800 focus:border-indigo-500 focus:outline-none"
                    >
                      <option value="NONE">Tanpa Header</option>
                      <option value="TEXT">TEXT (Judul Teks)</option>
                      <option value="IMAGE">IMAGE (Gambar)</option>
                      <option value="VIDEO">VIDEO (Video)</option>
                      <option value="DOCUMENT">DOCUMENT (PDF / Dokumen)</option>
                    </select>
                  </div>

                  {headerFormat === 'TEXT' && (
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-zinc-700">
                        Teks Header * (maks 60 karakter)
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={60}
                        value={headerText}
                        onChange={(e) => setHeaderText(e.target.value)}
                        placeholder="Judul singkat di bagian atas pesan"
                        className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-indigo-500 focus:outline-none"
                      />
                    </div>
                  )}
                </div>

                {headerVars.length > 0 && (
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-zinc-700">
                      Contoh Nilai Variabel Header (Wajib untuk Review Meta)
                    </label>
                    <input
                      type="text"
                      required
                      value={headerExample}
                      onChange={(e) => setHeaderExample(e.target.value)}
                      placeholder="Contoh: Promo Spesial"
                      className="h-8 w-full rounded-lg border border-zinc-200 bg-white px-3 text-xs text-zinc-900"
                    />
                  </div>
                )}

                {(headerFormat === 'IMAGE' || headerFormat === 'VIDEO' || headerFormat === 'DOCUMENT') && (
                  <div className="rounded-lg border border-indigo-200 bg-indigo-50/50 px-3.5 py-2.5 text-[11px] text-indigo-800">
                    Header bertipe <strong>{headerFormat}</strong>: file media aktual akan diupload saat mengirim template dari Inbox atau Percakapan Baru.
                  </div>
                )}

                <div>
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <label className="text-xs font-semibold text-zinc-700">Isi Pesan (Body) *</label>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] text-zinc-400">Sisipkan variabel:</span>
                      {['{{nama_pelanggan}}', '{{no_order}}', '{{tanggal}}', '{{1}}', '{{2}}'].map((token) => (
                        <button
                          key={token}
                          type="button"
                          onClick={() => insertVariable(token)}
                          className="rounded border border-zinc-200 bg-zinc-50 px-1.5 py-0.5 text-[11px] font-medium text-zinc-700 hover:border-indigo-300 hover:text-indigo-600 cursor-pointer"
                        >
                          {token}
                        </button>
                      ))}
                    </div>
                  </div>
                  <textarea
                    rows={5}
                    required
                    maxLength={1024}
                    value={bodyText}
                    onChange={(e) => setBodyText(e.target.value)}
                    className="w-full rounded-lg border border-zinc-200 bg-white p-3 text-xs leading-relaxed text-zinc-900 placeholder:text-zinc-400 focus:border-indigo-500 focus:outline-none"
                  />
                </div>

                {bodyVars.length > 0 && (
                  <div className="rounded-lg border border-zinc-200 bg-zinc-50/70 p-3 space-y-2">
                    <div className="text-[11px] font-semibold text-zinc-700">
                      Contoh Nilai Variabel Body (Wajib untuk Review Meta)
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {bodyVars.map((v) => (
                        <div key={v}>
                          <label className="block text-[10px] font-mono text-zinc-500 mb-1">
                            {`{{${v}}}`}
                          </label>
                          <input
                            type="text"
                            required
                            value={bodyExamples[v] || ''}
                            onChange={(e) =>
                              setBodyExamples((prev) => ({ ...prev, [v]: e.target.value }))
                            }
                            placeholder={`Contoh nilai ${v}...`}
                            className="h-8 w-full rounded border border-zinc-200 bg-white px-2.5 text-xs text-zinc-900"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-zinc-700">
                    Footer (Opsional, maks 60 karakter)
                  </label>
                  <input
                    type="text"
                    maxLength={60}
                    value={footerText}
                    onChange={(e) => setFooterText(e.target.value)}
                    placeholder="Catatan kecil di bawah pesan"
                    className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-indigo-500 focus:outline-none"
                  />
                </div>

                <div className="space-y-3 rounded-lg border border-zinc-200 bg-zinc-50/50 p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-semibold text-zinc-800">
                        Tombol Interaktif ({buttons.length}/10)
                      </div>
                      <p className="text-[11px] text-zinc-500">
                        Tambahkan hingga 10 tombol (Quick Reply, Visit Website, Telepon, atau Salin Kode).
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => addButton('QUICK_REPLY')}
                        disabled={buttons.length >= 10}
                        className="inline-flex items-center gap-1 rounded border border-zinc-200 bg-white px-2 py-1 text-[11px] font-medium text-zinc-700 hover:border-indigo-300 hover:text-indigo-600 disabled:opacity-40 cursor-pointer"
                      >
                        <Plus className="w-3 h-3" /> Quick Reply
                      </button>
                      <button
                        type="button"
                        onClick={() => addButton('URL')}
                        disabled={buttons.length >= 10 || urlCount >= 2}
                        className="inline-flex items-center gap-1 rounded border border-zinc-200 bg-white px-2 py-1 text-[11px] font-medium text-zinc-700 hover:border-indigo-300 hover:text-indigo-600 disabled:opacity-40 cursor-pointer"
                        title="Maksimal 2 tombol Website URL per template"
                      >
                        <Plus className="w-3 h-3" /> Website URL ({urlCount}/2)
                      </button>
                      <button
                        type="button"
                        onClick={() => addButton('PHONE_NUMBER')}
                        disabled={buttons.length >= 10 || phoneCount >= 1}
                        className="inline-flex items-center gap-1 rounded border border-zinc-200 bg-white px-2 py-1 text-[11px] font-medium text-zinc-700 hover:border-indigo-300 hover:text-indigo-600 disabled:opacity-40 cursor-pointer"
                        title="Maksimal 1 tombol Telepon per template"
                      >
                        <Plus className="w-3 h-3" /> Telepon ({phoneCount}/1)
                      </button>
                      <button
                        type="button"
                        onClick={() => addButton('COPY_CODE')}
                        disabled={buttons.length >= 10 || copyCount >= 1}
                        className="inline-flex items-center gap-1 rounded border border-zinc-200 bg-white px-2 py-1 text-[11px] font-medium text-zinc-700 hover:border-indigo-300 hover:text-indigo-600 disabled:opacity-40 cursor-pointer"
                        title="Maksimal 1 tombol Salin Kode per template"
                      >
                        <Plus className="w-3 h-3" /> Salin Kode ({copyCount}/1)
                      </button>
                    </div>
                  </div>

                  {buttons.length > 0 && (
                    <div className="space-y-2">
                      {buttons.map((btn, idx) => (
                        <div
                          key={idx}
                          className="rounded-md border border-zinc-200 bg-white p-2.5 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700">
                              #{idx + 1} · {btn.type}
                            </span>
                            <button
                              type="button"
                              onClick={() => removeButton(idx)}
                              className="text-zinc-400 hover:text-rose-600 cursor-pointer"
                              title="Hapus tombol"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {btn.type !== 'COPY_CODE' && (
                              <input
                                type="text"
                                required
                                maxLength={25}
                                value={btn.text}
                                onChange={(e) => updateButton(idx, { text: e.target.value })}
                                placeholder="Label tombol (maks 25 karakter)"
                                className="h-8 rounded border border-zinc-200 px-2.5 text-xs text-zinc-900"
                              />
                            )}
                            {btn.type === 'URL' && (
                              <input
                                type="url"
                                required
                                value={btn.url || ''}
                                onChange={(e) => updateButton(idx, { url: e.target.value })}
                                placeholder="https://domainanda.com/promo"
                                className="h-8 rounded border border-zinc-200 px-2.5 text-xs text-zinc-900"
                              />
                            )}
                            {btn.type === 'PHONE_NUMBER' && (
                              <input
                                type="text"
                                required
                                value={btn.phoneNumber || ''}
                                onChange={(e) => updateButton(idx, { phoneNumber: e.target.value })}
                                placeholder="+6281234567890"
                                className="h-8 rounded border border-zinc-200 px-2.5 text-xs text-zinc-900"
                              />
                            )}
                            {btn.type === 'COPY_CODE' && (
                              <input
                                type="text"
                                required
                                maxLength={15}
                                value={btn.example || ''}
                                onChange={(e) => updateButton(idx, { example: e.target.value })}
                                placeholder="Contoh kode promo (misal: PROMO20)"
                                className="h-8 rounded border border-zinc-200 px-2.5 text-xs text-zinc-900 sm:col-span-2"
                              />
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}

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
                className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
              >
                <FileText className="h-3.5 w-3.5" />
                {submitting ? 'Mengirim ke Meta...' : 'Submit Template ke Meta'}
              </button>
            </div>
          </form>
        </Panel>

        <Panel className="lg:col-span-5">
          <PanelHeader
            title="Live Preview WhatsApp"
            subtitle="Simulasi tampilan pesan & seluruh tombol interaktif di HP pelanggan."
          />
          <div className="p-5">
            <div className="rounded-xl border border-zinc-200 bg-[#EFEAE2] p-4">
              <div className="max-w-sm rounded-xl rounded-tl-none bg-white p-3.5 shadow-xs">
                {!isAuth &&
                  (headerFormat === 'IMAGE' || headerFormat === 'VIDEO' || headerFormat === 'DOCUMENT') && (
                    <div className="mb-2 flex h-24 items-center justify-center rounded-lg border border-dashed border-zinc-300 bg-zinc-100 text-[11px] font-medium text-zinc-500">
                      [ Header {headerFormat} ]
                    </div>
                  )}
                {!isAuth && headerFormat === 'TEXT' && headerText.trim() && (
                  <div className="mb-1.5 text-xs font-bold text-zinc-900">
                    {headerVars.length > 0 && headerExample
                      ? interpolateTemplateText(headerText, { [headerVars[0]]: headerExample })
                      : headerText}
                  </div>
                )}
                <p className="whitespace-pre-line text-xs leading-relaxed text-zinc-800">
                  {previewBodyText || 'Isi pesan template akan tampil di sini...'}
                </p>
                {isAuth ? (
                  codeExpirationMinutes && (
                    <div className="mt-2 text-[11px] text-zinc-400">
                      Kode ini berlaku selama {codeExpirationMinutes} menit.
                    </div>
                  )
                ) : (
                  footerText.trim() && (
                    <div className="mt-2 text-[11px] text-zinc-400">{footerText}</div>
                  )
                )}
                <div className="mt-1.5 text-right text-[10px] text-zinc-400">10:42</div>

                {isAuth ? (
                  <div className="mt-2.5 flex items-center justify-center gap-1.5 border-t border-zinc-100 pt-2 text-xs font-semibold text-sky-600">
                    <Copy className="w-3.5 h-3.5" />
                    {authButtonLabel.trim() || 'Salin Kode'}
                  </div>
                ) : (
                  buttons.length > 0 && (
                    <div className="mt-2.5 divide-y divide-zinc-100 border-t border-zinc-100">
                      {buttons.map((btn, idx) => (
                        <div
                          key={idx}
                          className="flex items-center justify-center gap-1.5 py-2 text-xs font-semibold text-sky-600"
                        >
                          {btn.type === 'URL' && <ExternalLink className="w-3.5 h-3.5" />}
                          {btn.type === 'PHONE_NUMBER' && <Phone className="w-3.5 h-3.5" />}
                          {btn.type === 'COPY_CODE' && <Copy className="w-3.5 h-3.5" />}
                          {btn.type === 'QUICK_REPLY' && <Reply className="w-3.5 h-3.5" />}
                          <span>
                            {btn.type === 'COPY_CODE'
                              ? `Salin kode (${btn.example || 'PROMO'})`
                              : btn.text || 'Tombol'}
                          </span>
                        </div>
                      ))}
                    </div>
                  )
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
                <span>
                  Status template (<strong>PENDING</strong> / <strong>APPROVED</strong> / <strong>REJECTED</strong>) otomatis mengikuti hasil review Meta.
                </span>
              </div>
              <div className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                <span>
                  Setiap variabel di Header atau Body wajib dilengkapi contoh nilai agar tidak ditolak sistem review Meta.
                </span>
              </div>
            </div>
          </div>
        </Panel>
      </div>
    </div>
  );
}
