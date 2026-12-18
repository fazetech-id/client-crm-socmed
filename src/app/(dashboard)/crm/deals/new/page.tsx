'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Briefcase, TrendingUp, UserCheck } from 'lucide-react';
import { formatIDR } from '@/lib/format';
import { PageHeader, Panel, PanelHeader, StatusBadge } from '@/components/ui/EnterprisePrimitives';
import { SearchableSelect } from '@/components/ui/SearchableSelect';

type DealStage = 'NEW' | 'QUALIFIED' | 'PROPOSAL' | 'NEGOTIATION' | 'WON' | 'LOST';

const STAGE_PROBABILITY: Record<DealStage, number> = {
  NEW: 20,
  QUALIFIED: 40,
  PROPOSAL: 60,
  NEGOTIATION: 80,
  WON: 100,
  LOST: 0,
};

interface ContactOption {
  id: string;
  name: string;
  company: string | null;
  source: string;
}

interface TeamOption {
  id: string;
  name: string;
}

export default function NewDealPage() {
  const router = useRouter();
  const [contacts, setContacts] = useState<ContactOption[]>([]);
  const [team, setTeam] = useState<TeamOption[]>([]);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [form, setForm] = useState({
    title: '',
    value: '',
    stage: 'NEW' as DealStage,
    probability: '20',
    expectedCloseDate: '',
    contactId: '',
    ownerId: '',
  });

  useEffect(() => {
    Promise.all([
      fetch('/api/crm/contacts?pageSize=100'),
      fetch('/api/admin/users'),
      fetch('/api/auth/me'),
    ]).then(async ([cRes, uRes, meRes]) => {
      if (cRes.ok) {
        const cData = await cRes.json();
        setContacts(cData.contacts || []);
      }
      if (uRes.ok) {
        const uData = await uRes.json();
        setTeam(uData.users || []);
      }
      if (meRes.ok) {
        const me = await meRes.json();
        if (me.user?.id) {
          setForm((f) => ({ ...f, ownerId: me.user.id }));
        }
      }
    });
  }, []);

  const numericValue = Number(form.value || 0);
  const numericProb = Number(form.probability || 0);
  const weightedForecast = numericValue * (numericProb / 100);
  const selectedContact = contacts.find((c) => c.id === form.contactId);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg('');
    setSaving(true);

    const res = await fetch('/api/crm/deals', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: form.title,
        value: numericValue,
        stage: form.stage,
        probability: numericProb,
        expectedCloseDate: form.expectedCloseDate || null,
        contactId: form.contactId,
        ownerId: form.ownerId || null,
      }),
    });

    const json = await res.json();
    setSaving(false);

    if (!res.ok) {
      setErrorMsg(json.error || 'Gagal membuat deal');
      return;
    }

    router.push('/crm/deals');
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Link
          href="/crm/deals"
          className="inline-flex items-center gap-1.5 text-xs text-zinc-500 hover:text-zinc-900"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Kembali ke Sales Pipeline
        </Link>
      </div>

      <PageHeader
        title="Buat Deal Baru"
        description="Tambahkan peluang penjualan baru ke pipeline, tentukan estimasi nilai, probabilitas, dan kontak terkait."
      />

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
        <div className="lg:col-span-2 space-y-5">
          {errorMsg && (
            <div className="bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-md p-3">
              {errorMsg}
            </div>
          )}

          <Panel>
            <PanelHeader
              title="Detail Transaksi & Stage"
              right={<Briefcase className="w-4 h-4 text-zinc-400" />}
            />
            <div className="p-5 space-y-4">
              <div>
                <label className="block text-[11px] font-medium text-zinc-600 mb-1.5">
                  Judul Deal *
                </label>
                <input
                  required
                  placeholder="Contoh: Implementasi CRM Enterprise Q2"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  className="w-full h-9 bg-white border border-zinc-200 rounded-md px-3 text-[13px] text-zinc-900"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-[11px] font-medium text-zinc-600 mb-1.5">
                    Nilai Transaksi (IDR) *
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    placeholder="50000000"
                    value={form.value}
                    onChange={(e) => setForm({ ...form, value: e.target.value })}
                    className="w-full h-9 bg-white border border-zinc-200 rounded-md px-3 text-[13px] text-zinc-900 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-zinc-600 mb-1.5">
                    Stage Pipeline
                  </label>
                  <select
                    value={form.stage}
                    onChange={(e) => {
                      const nextStage = e.target.value as DealStage;
                      setForm({
                        ...form,
                        stage: nextStage,
                        probability: String(STAGE_PROBABILITY[nextStage]),
                      });
                    }}
                    className="w-full h-9 bg-white border border-zinc-200 rounded-md px-3 text-[13px] text-zinc-900"
                  >
                    <option value="NEW">New</option>
                    <option value="QUALIFIED">Qualified</option>
                    <option value="PROPOSAL">Proposal</option>
                    <option value="NEGOTIATION">Negotiation</option>
                    <option value="WON">Closed Won</option>
                    <option value="LOST">Closed Lost</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-zinc-600 mb-1.5">
                    Probabilitas (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={form.probability}
                    onChange={(e) => setForm({ ...form, probability: e.target.value })}
                    className="w-full h-9 bg-white border border-zinc-200 rounded-md px-3 text-[13px] text-zinc-900 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-medium text-zinc-600 mb-1.5">
                    Target Close Date
                  </label>
                  <input
                    type="date"
                    value={form.expectedCloseDate}
                    onChange={(e) => setForm({ ...form, expectedCloseDate: e.target.value })}
                    className="w-full h-9 bg-white border border-zinc-200 rounded-md px-3 text-[13px] text-zinc-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-zinc-600 mb-1.5">
                    Deal Owner (PIC)
                  </label>
                  <SearchableSelect
                    options={team.map((u) => ({ value: u.id, label: u.name }))}
                    value={form.ownerId}
                    onChange={(val) => setForm({ ...form, ownerId: val })}
                    searchPlaceholder="Cari owner..."
                  />
                </div>
              </div>
            </div>
          </Panel>

          <Panel>
            <PanelHeader
              title="Kontak & Perusahaan Terkait"
              right={<UserCheck className="w-4 h-4 text-zinc-400" />}
            />
            <div className="p-5">
              <label className="block text-[11px] font-medium text-zinc-600 mb-1.5">
                Pilih Kontak CRM *
              </label>
              <SearchableSelect
                required
                options={contacts.map((c) => ({
                  value: c.id,
                  label: c.name,
                  sublabel: c.company ? `${c.company} · ${c.source}` : c.source,
                }))}
                value={form.contactId}
                onChange={(val) => setForm({ ...form, contactId: val })}
                placeholder="Cari & pilih kontak..."
                searchPlaceholder="Ketik nama kontak atau perusahaan..."
              />
            </div>
          </Panel>

          <div className="flex justify-end gap-3">
            <Link
              href="/crm/deals"
              className="h-9 px-4 rounded-md border border-zinc-200 bg-white text-xs font-medium text-zinc-700 inline-flex items-center"
            >
              Batal
            </Link>
            <button
              type="submit"
              disabled={saving}
              className="h-9 px-5 rounded-md bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-xs font-medium text-white cursor-pointer"
            >
              {saving ? 'Menyimpan...' : 'Simpan Deal ke Pipeline'}
            </button>
          </div>
        </div>

        {/* Right Column: Live Forecast */}
        <Panel>
          <PanelHeader title="Forecast Revenue" right={<TrendingUp className="w-4 h-4 text-zinc-400" />} />
          <div className="p-4 space-y-3 text-[12px]">
            <div className="flex justify-between">
              <span className="text-zinc-500">Stage</span>
              <StatusBadge label={form.stage} tone={form.stage === 'WON' ? 'success' : form.stage === 'LOST' ? 'danger' : 'accent'} />
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-500">Nilai Deal</span>
              <span className="font-mono font-semibold text-zinc-900 tabular-nums">{formatIDR(numericValue)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-500">Probabilitas</span>
              <span className="font-mono text-zinc-700 tabular-nums">{numericProb}%</span>
            </div>
            <div className="pt-2.5 border-t border-zinc-100 flex justify-between items-baseline">
              <span className="text-zinc-600 font-medium">Weighted Forecast</span>
              <span className="text-base font-semibold font-mono text-emerald-600 tabular-nums">
                {formatIDR(weightedForecast)}
              </span>
            </div>
            {selectedContact && (
              <div className="pt-3 border-t border-zinc-100 space-y-1">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  Kontak Dipilih
                </div>
                <div className="font-medium text-zinc-900">{selectedContact.name}</div>
                <div className="text-[11px] text-zinc-500">
                  {selectedContact.company || 'Personal'} · Sumber: {selectedContact.source}
                </div>
              </div>
            )}
          </div>
        </Panel>
      </form>
    </div>
  );
}
