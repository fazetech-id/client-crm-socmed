'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Bot, Clock, Sparkles, Workflow } from 'lucide-react';
import { PageHeader, Panel, PanelHeader } from '@/components/ui/EnterprisePrimitives';
import { SearchableSelect } from '@/components/ui/SearchableSelect';

interface WabaAccountOption {
  id: string;
  displayName: string;
  handle: string;
}

interface WabaTemplateOption {
  id: string;
  name: string;
  category: string;
}

export default function NewWabaAutomationPage() {
  const router = useRouter();
  const [wabaAccounts, setWabaAccounts] = useState<WabaAccountOption[]>([]);
  const [socialAccountId, setSocialAccountId] = useState('');
  const [templates, setTemplates] = useState<WabaTemplateOption[]>([]);

  const [kind, setKind] = useState<'AUTO_REPLY' | 'DRIP'>('AUTO_REPLY');
  const [name, setName] = useState('');

  // Auto-reply fields
  const [triggerType, setTriggerType] = useState('KEYWORD');
  const [keywords, setKeywords] = useState('');
  const [replyText, setReplyText] = useState('');

  // Drip fields
  const [triggerEvent, setTriggerEvent] = useState('LEAD_CREATED');
  const [delayHours, setDelayHours] = useState(24);
  const [templateId, setTemplateId] = useState('');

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

  useEffect(() => {
    if (!socialAccountId) return;
    fetch(`/api/waba/templates?status=APPROVED&socialAccountId=${socialAccountId}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        const list: WabaTemplateOption[] = json?.data || [];
        setTemplates(list);
        setTemplateId(list.length > 0 ? list[0].id : '');
      })
      .catch(() => {});
  }, [socialAccountId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!socialAccountId || !name.trim()) {
      setError('Akun WABA dan nama otomasi wajib diisi.');
      return;
    }

    setSubmitting(true);
    try {
      const payload =
        kind === 'DRIP'
          ? {
              kind: 'DRIP',
              socialAccountId,
              name: name.trim(),
              triggerEvent,
              delayHours: Number(delayHours) || 24,
              templateId,
            }
          : {
              kind: 'AUTO_REPLY',
              socialAccountId,
              name: name.trim(),
              triggerType,
              keywords: triggerType === 'KEYWORD' ? keywords.trim() : null,
              replyText: replyText.trim(),
              templateId: templateId || null,
            };

      const res = await fetch('/api/waba/automations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'Gagal menyimpan otomasi WABA.');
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
        title="Buat Otomasi & Auto-Reply WABA"
        description="Atur balasan otomatis berbasis keyword/jam kerja atau drip follow-up terjadwal per akun WABA."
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
            title="Konfigurasi Aturan Otomasi"
            subtitle="Pilih jenis otomasi dan akun WhatsApp Business yang akan menjalankan aturan ini."
          />

          <form onSubmit={handleSubmit} className="space-y-4 p-5">
            {error && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                {error}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setKind('AUTO_REPLY')}
                className={`flex items-center gap-2.5 rounded-lg border p-3 text-left transition ${
                  kind === 'AUTO_REPLY'
                    ? 'border-indigo-600 bg-indigo-50/70 text-indigo-900'
                    : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50'
                }`}
              >
                <Bot className="h-4 w-4 text-indigo-600" />
                <div>
                  <div className="text-xs font-semibold">Auto-Reply Rule</div>
                  <div className="text-[11px] text-zinc-500">Welcome, Keyword, Out-of-Office</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setKind('DRIP')}
                className={`flex items-center gap-2.5 rounded-lg border p-3 text-left transition ${
                  kind === 'DRIP'
                    ? 'border-indigo-600 bg-indigo-50/70 text-indigo-900'
                    : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50'
                }`}
              >
                <Workflow className="h-4 w-4 text-indigo-600" />
                <div>
                  <div className="text-xs font-semibold">Drip Follow-up</div>
                  <div className="text-[11px] text-zinc-500">Kirim template otomatis berbasis CRM</div>
                </div>
              </button>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-zinc-700">
                Akun WABA *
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

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-zinc-700">
                Nama Aturan *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={
                  kind === 'AUTO_REPLY'
                    ? 'Contoh: Auto-Reply Kata Kunci Harga'
                    : 'Contoh: Follow-up Lead Baru 24 Jam'
                }
                className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            {kind === 'AUTO_REPLY' ? (
              <>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-zinc-700">
                    Jenis Trigger
                  </label>
                  <select
                    value={triggerType}
                    onChange={(e) => setTriggerType(e.target.value)}
                    className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-xs text-zinc-800 focus:border-indigo-500 focus:outline-none"
                  >
                    <option value="KEYWORD">KEYWORD (Berdasarkan Kata Kunci Pesan Masuk)</option>
                    <option value="WELCOME">WELCOME (Pesan Pertama Pelanggan Baru)</option>
                    <option value="OUT_OF_OFFICE">OUT_OF_OFFICE (Di Luar Jam Operasional)</option>
                  </select>
                </div>

                {triggerType === 'KEYWORD' && (
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-zinc-700">
                      Kata Kunci (pisahkan dengan koma)
                    </label>
                    <input
                      type="text"
                      value={keywords}
                      onChange={(e) => setKeywords(e.target.value)}
                      placeholder="harga, pricelist, paket, promo"
                      className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                )}

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-zinc-700">
                    Teks Balasan Otomatis *
                  </label>
                  <textarea
                    rows={4}
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="Tulis balasan otomatis yang akan dikirim ke pelanggan..."
                    className="w-full rounded-lg border border-zinc-200 bg-white p-3 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </>
            ) : (
              <>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-zinc-700">
                      Event Trigger CRM
                    </label>
                    <select
                      value={triggerEvent}
                      onChange={(e) => setTriggerEvent(e.target.value)}
                      className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-xs text-zinc-800 focus:border-indigo-500 focus:outline-none"
                    >
                      <option value="LEAD_CREATED">LEAD_CREATED (Kontak/Lead Baru)</option>
                      <option value="DEAL_PROPOSAL">DEAL_PROPOSAL (Deal Masuk Proposal)</option>
                      <option value="INVOICE_DUE">INVOICE_DUE (Pengingat Tagihan)</option>
                      <option value="TAG_ADDED">TAG_ADDED (Penambahan Tag CRM)</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-zinc-700">
                      Delay Pengiriman (Jam)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={720}
                      value={delayHours}
                      onChange={(e) => setDelayHours(Number(e.target.value))}
                      className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-xs text-zinc-900 focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-zinc-700">
                    Template WABA (Approved) *
                  </label>
                  <SearchableSelect
                    options={templates.map((t) => ({
                      value: t.id,
                      label: `${t.name} (${t.category})`,
                    }))}
                    value={templateId}
                    onChange={setTemplateId}
                    placeholder="Pilih template WABA..."
                  />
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
                className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {submitting ? 'Menyimpan...' : 'Simpan Otomasi'}
              </button>
            </div>
          </form>
        </Panel>

        <Panel className="lg:col-span-5">
          <PanelHeader
            title="Ringkasan Alur Kerja"
            subtitle="Cara kerja otomasi WABA di dalam PulseCRM."
          />
          <div className="space-y-3 p-5 text-xs text-zinc-600">
            <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3.5">
              <div className="mb-1 flex items-center gap-1.5 font-semibold text-zinc-900">
                <Bot className="h-3.5 w-3.5 text-indigo-600" />
                Auto-Reply Berbasis Konteks
              </div>
              <p className="leading-relaxed">
                Berjalan real-time saat pesan WhatsApp masuk dalam jendela 24 jam. Cocok untuk sapaan awal, info harga instan, atau pesan di luar jam kerja.
              </p>
            </div>

            <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3.5">
              <div className="mb-1 flex items-center gap-1.5 font-semibold text-zinc-900">
                <Clock className="h-3.5 w-3.5 text-emerald-600" />
                Drip Sequence Terjadwal
              </div>
              <p className="leading-relaxed">
                Mengirim template resmi Meta secara otomatis setelah event CRM tertentu terjadi, sehingga tetap patuh pada aturan 24-hour window dan status opt-in kontak.
              </p>
            </div>
          </div>
        </Panel>
      </div>
    </div>
  );
}
