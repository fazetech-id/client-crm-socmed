'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, CalendarClock, CheckCircle2, Send, ShieldCheck } from 'lucide-react';
import { PageHeader, Panel, PanelHeader } from '@/components/ui/EnterprisePrimitives';
import { SearchableSelect } from '@/components/ui/SearchableSelect';

interface WabaTemplate {
  id: string;
  name: string;
  category: string;
  language: string;
  status: string;
  headerText: string | null;
  bodyText: string;
  footerText: string | null;
  buttonLabel: string | null;
}

interface WabaAccountOption {
  id: string;
  displayName: string;
  handle: string;
}

interface TagOption {
  id: string;
  name: string;
}

export default function NewWabaBroadcastPage() {
  const router = useRouter();
  const [wabaAccounts, setWabaAccounts] = useState<WabaAccountOption[]>([]);
  const [socialAccountId, setSocialAccountId] = useState('');
  const [name, setName] = useState('');
  const [templateId, setTemplateId] = useState('');
  const [targetType, setTargetType] = useState('ALL');
  const [targetValue, setTargetValue] = useState('');
  const [scheduledAt, setScheduledAt] = useState('');

  const [templates, setTemplates] = useState<WabaTemplate[]>([]);
  const [tags, setTags] = useState<TagOption[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const queryAccountId = new URLSearchParams(window.location.search).get('accountId') || '';
    const loadInitial = async () => {
      const [acctRes, tagRes] = await Promise.all([
        fetch('/api/waba/broadcasts?limit=1'),
        fetch('/api/crm/tags'),
      ]);
      if (acctRes.ok) {
        const json = await acctRes.json();
        const list: WabaAccountOption[] = json.wabaAccounts || [];
        setWabaAccounts(list);
        if (queryAccountId && list.some((a) => a.id === queryAccountId)) {
          setSocialAccountId(queryAccountId);
        } else if (list.length > 0) {
          setSocialAccountId(list[0].id);
        }
      }
      if (tagRes.ok) {
        const json = await tagRes.json();
        setTags(json.data || json || []);
      }
    };
    loadInitial();
  }, []);

  useEffect(() => {
    if (!socialAccountId) return;
    fetch(`/api/waba/templates?status=APPROVED&socialAccountId=${socialAccountId}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        const list: WabaTemplate[] = json?.data || [];
        setTemplates(list);
        setTemplateId(list.length > 0 ? list[0].id : '');
      })
      .catch(() => {});
  }, [socialAccountId]);

  const selectedTemplate = templates.find((t) => t.id === templateId);

  const targetValueOptions =
    targetType === 'STATUS'
      ? [
          { value: 'NEW', label: 'Lead Baru (NEW)' },
          { value: 'QUALIFIED', label: 'Qualified Lead' },
          { value: 'PROPOSAL', label: 'Tahap Proposal' },
          { value: 'WON', label: 'Pelanggan Aktif (WON)' },
        ]
      : targetType === 'SOURCE'
        ? [
            { value: 'WHATSAPP', label: 'WhatsApp Business' },
            { value: 'INSTAGRAM', label: 'Instagram' },
            { value: 'TIKTOK', label: 'TikTok' },
            { value: 'YOUTUBE', label: 'YouTube' },
          ]
        : targetType === 'TAG'
          ? tags.map((t) => ({ value: t.id, label: t.name }))
          : [];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name.trim() || !templateId) {
      setError('Nama campaign dan template WABA wajib diisi.');
      return;
    }
    if (targetType !== 'ALL' && !targetValue) {
      setError('Pilih nilai segmen target terlebih dahulu.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/waba/broadcasts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          templateId,
          targetType,
          targetValue,
          scheduledAt: scheduledAt || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'Gagal meluncurkan broadcast WABA.');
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
        title="Buat Campaign Broadcast WABA"
        description="Kirim pesan template resmi WhatsApp Business ke segmen kontak CRM."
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
            title="Detail Campaign & Audiens"
            subtitle="Hanya template berstatus APPROVED yang dapat dikirim ke pelanggan."
          />

          <form onSubmit={handleSubmit} className="space-y-4 p-5">
            {error && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                {error}
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-zinc-700">
                Akun WABA Pengirim *
              </label>
              <SearchableSelect
                options={wabaAccounts.map((acc) => ({
                  value: acc.id,
                  label: `${acc.displayName} (${acc.handle})`,
                }))}
                value={socialAccountId}
                onChange={setSocialAccountId}
                placeholder="Pilih akun WABA pengirim..."
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-zinc-700">
                Nama Campaign Broadcast *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Contoh: Follow-up Promo Q2 Enterprise"
                className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-zinc-700">
                Pilih Template WABA (Approved) *
              </label>
              <SearchableSelect
                options={templates.map((t) => ({
                  value: t.id,
                  label: `${t.name} (${t.category} · ${t.language.toUpperCase()})`,
                }))}
                value={templateId}
                onChange={setTemplateId}
                placeholder="Cari & pilih template WABA..."
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-zinc-700">
                  Segmentasi Kontak
                </label>
                <SearchableSelect
                  options={[
                    { value: 'ALL', label: 'Semua Kontak (dengan WhatsApp)' },
                    { value: 'STATUS', label: 'Berdasarkan Status Lead' },
                    { value: 'SOURCE', label: 'Berdasarkan Sumber Channel' },
                    { value: 'TAG', label: 'Berdasarkan Tag CRM' },
                  ]}
                  value={targetType}
                  onChange={(val) => {
                    setTargetType(val);
                    setTargetValue('');
                  }}
                  placeholder="Pilih tipe segmen..."
                />
              </div>

              {targetType !== 'ALL' && (
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-zinc-700">
                    Nilai Segmen *
                  </label>
                  <SearchableSelect
                    options={targetValueOptions}
                    value={targetValue}
                    onChange={setTargetValue}
                    placeholder="Pilih target..."
                  />
                </div>
              )}
            </div>

            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-zinc-700">
                <CalendarClock className="h-3.5 w-3.5 text-zinc-500" />
                Jadwalkan Pengiriman (Opsional)
              </label>
              <input
                type="datetime-local"
                value={scheduledAt}
                onChange={(e) => setScheduledAt(e.target.value)}
                className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-xs text-zinc-800 focus:border-indigo-500 focus:outline-none"
              />
              <p className="mt-1 text-[11px] text-zinc-500">
                Kosongkan jika ingin mengirim broadcast sekarang juga.
              </p>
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
                disabled={submitting || templates.length === 0}
                className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                {submitting
                  ? 'Memproses...'
                  : scheduledAt
                    ? 'Jadwalkan Broadcast'
                    : 'Kirim Broadcast Sekarang'}
              </button>
            </div>
          </form>
        </Panel>

        <Panel className="lg:col-span-5">
          <PanelHeader
            title="Preview Template Terpilih"
            subtitle="Pastikan isi pesan sesuai sebelum mengirim massal."
          />
          <div className="p-5">
            {selectedTemplate ? (
              <div className="rounded-xl border border-zinc-200 bg-[#EFEAE2] p-4">
                <div className="max-w-sm rounded-xl rounded-tl-none bg-white p-3.5 shadow-xs">
                  {selectedTemplate.headerText && (
                    <div className="mb-1.5 text-xs font-bold text-zinc-900">
                      {selectedTemplate.headerText}
                    </div>
                  )}
                  <p className="whitespace-pre-line text-xs leading-relaxed text-zinc-800">
                    {selectedTemplate.bodyText}
                  </p>
                  {selectedTemplate.footerText && (
                    <div className="mt-2 text-[11px] text-zinc-400">
                      {selectedTemplate.footerText}
                    </div>
                  )}
                  {selectedTemplate.buttonLabel && (
                    <div className="mt-2.5 border-t border-zinc-100 pt-2 text-center text-xs font-semibold text-sky-600">
                      {selectedTemplate.buttonLabel}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="rounded-lg border border-dashed border-zinc-300 p-6 text-center text-xs text-zinc-500">
                Belum ada template APPROVED. Silakan buat template terlebih dahulu.
              </div>
            )}

            <div className="mt-4 space-y-2 rounded-lg border border-zinc-200 bg-zinc-50 p-3.5 text-xs text-zinc-600">
              <div className="flex items-center gap-2 font-semibold text-zinc-800">
                <ShieldCheck className="h-3.5 w-3.5 text-indigo-600" />
                Kepatuhan WABA Broadcast
              </div>
              <div className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                <span>Hanya kontak yang memiliki nomor WhatsApp valid yang akan dihitung sebagai penerima.</span>
              </div>
              <div className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                <span>Status Sent, Delivered, dan Read tercatat otomatis di riwayat campaign.</span>
              </div>
            </div>
          </div>
        </Panel>
      </div>
    </div>
  );
}
