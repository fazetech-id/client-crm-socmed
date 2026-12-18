'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Calendar, CheckSquare, Link2 } from 'lucide-react';
import { formatIDR } from '@/lib/format';
import { PageHeader, Panel, PanelHeader, StatusBadge } from '@/components/ui/EnterprisePrimitives';
import { SearchableSelect } from '@/components/ui/SearchableSelect';

interface ContactOption {
  id: string;
  name: string;
  company: string | null;
  status: string;
}

interface DealOption {
  id: string;
  title: string;
  value: number;
  stage: string;
}

interface TeamOption {
  id: string;
  name: string;
}

function addDaysIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export default function NewTaskPage() {
  const router = useRouter();
  const [contacts, setContacts] = useState<ContactOption[]>([]);
  const [deals, setDeals] = useState<DealOption[]>([]);
  const [team, setTeam] = useState<TeamOption[]>([]);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [form, setForm] = useState({
    title: '',
    dueDate: addDaysIso(1),
    priority: 'MEDIUM' as 'LOW' | 'MEDIUM' | 'HIGH',
    assigneeId: '',
    contactId: '',
    dealId: '',
  });

  useEffect(() => {
    Promise.all([
      fetch('/api/crm/contacts?pageSize=100'),
      fetch('/api/crm/deals'),
      fetch('/api/admin/users'),
      fetch('/api/auth/me'),
    ]).then(async ([cRes, dRes, uRes, meRes]) => {
      if (cRes.ok) {
        const cData = await cRes.json();
        setContacts(cData.contacts || []);
      }
      if (dRes.ok) {
        const dData = await dRes.json();
        setDeals(dData.deals || []);
      }
      if (uRes.ok) {
        const uData = await uRes.json();
        setTeam(uData.users || []);
      }
      if (meRes.ok) {
        const me = await meRes.json();
        if (me.user?.id) {
          setForm((f) => ({ ...f, assigneeId: me.user.id }));
        }
      }
    });
  }, []);

  const selectedContact = contacts.find((c) => c.id === form.contactId);
  const selectedDeal = deals.find((d) => d.id === form.dealId);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg('');
    setSaving(true);

    const res = await fetch('/api/crm/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: form.title,
        dueDate: form.dueDate || null,
        priority: form.priority,
        assigneeId: form.assigneeId || null,
        contactId: form.contactId || null,
        dealId: form.dealId || null,
      }),
    });

    const json = await res.json();
    setSaving(false);

    if (!res.ok) {
      setErrorMsg(json.error || 'Gagal membuat task');
      return;
    }

    router.push('/crm/tasks');
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Link
          href="/crm/tasks"
          className="inline-flex items-center gap-1.5 text-xs text-zinc-500 hover:text-zinc-900"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Kembali ke Follow-up Tasks
        </Link>
      </div>

      <PageHeader
        title="Buat Follow-up Task Baru"
        description="Jadwalkan tindak lanjut, tetapkan penanggung jawab, dan tautkan ke kontak atau deal CRM."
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
              title="Detail Follow-up"
              right={<CheckSquare className="w-4 h-4 text-zinc-400" />}
            />
            <div className="p-5 space-y-4">
              <div>
                <label className="block text-[11px] font-medium text-zinc-600 mb-1.5">
                  Judul Task / Tindak Lanjut *
                </label>
                <input
                  required
                  placeholder="Contoh: Kirim proposal final dan jadwalkan demo Q1"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  className="w-full h-9 bg-white border border-zinc-200 rounded-md px-3 text-[13px] text-zinc-900"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-[11px] font-medium text-zinc-600 mb-1.5">
                    Tenggat Waktu
                  </label>
                  <input
                    type="date"
                    value={form.dueDate}
                    onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                    className="w-full h-9 bg-white border border-zinc-200 rounded-md px-3 text-[13px] text-zinc-900"
                  />
                  <div className="flex flex-wrap gap-1 mt-2">
                    {[
                      { label: 'Hari Ini', days: 0 },
                      { label: 'Besok', days: 1 },
                      { label: '+3 Hari', days: 3 },
                      { label: '+7 Hari', days: 7 },
                    ].map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => setForm({ ...form, dueDate: addDaysIso(preset.days) })}
                        className="text-[10px] px-2 py-0.5 rounded bg-zinc-100 hover:bg-zinc-200 text-zinc-700 cursor-pointer"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-zinc-600 mb-1.5">
                    Prioritas
                  </label>
                  <select
                    value={form.priority}
                    onChange={(e) => setForm({ ...form, priority: e.target.value as 'LOW' | 'MEDIUM' | 'HIGH' })}
                    className="w-full h-9 bg-white border border-zinc-200 rounded-md px-3 text-[13px] text-zinc-900"
                  >
                    <option value="HIGH">HIGH — Mendesak</option>
                    <option value="MEDIUM">MEDIUM — Normal</option>
                    <option value="LOW">LOW — Opsional</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-zinc-600 mb-1.5">
                    Assignee (PIC)
                  </label>
                  <SearchableSelect
                    options={team.map((u) => ({ value: u.id, label: u.name }))}
                    value={form.assigneeId}
                    onChange={(val) => setForm({ ...form, assigneeId: val })}
                    placeholder="Pilih assignee..."
                    searchPlaceholder="Cari nama tim..."
                  />
                </div>
              </div>
            </div>
          </Panel>

          <Panel>
            <PanelHeader
              title="Tautan Konteks CRM"
              subtitle="Hubungkan task ini ke Kontak atau Deal terkait"
              right={<Link2 className="w-4 h-4 text-zinc-400" />}
            />
            <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] font-medium text-zinc-600 mb-1.5">
                  Kontak Terkait (Opsional)
                </label>
                <SearchableSelect
                  options={contacts.map((c) => ({
                    value: c.id,
                    label: c.name,
                    sublabel: c.company ? `${c.company} · ${c.status}` : c.status,
                  }))}
                  value={form.contactId}
                  onChange={(val) => setForm({ ...form, contactId: val })}
                  emptyOptionLabel="— Tidak ditautkan —"
                  searchPlaceholder="Cari kontak atau perusahaan..."
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-zinc-600 mb-1.5">
                  Deal Terkait (Opsional)
                </label>
                <SearchableSelect
                  options={deals.map((d) => ({
                    value: d.id,
                    label: d.title,
                    sublabel: `${formatIDR(d.value)} · ${d.stage}`,
                  }))}
                  value={form.dealId}
                  onChange={(val) => setForm({ ...form, dealId: val })}
                  emptyOptionLabel="— Tidak ditautkan —"
                  searchPlaceholder="Cari judul deal..."
                />
              </div>
            </div>
          </Panel>

          <div className="flex justify-end gap-3">
            <Link
              href="/crm/tasks"
              className="h-9 px-4 rounded-md border border-zinc-200 bg-white text-xs font-medium text-zinc-700 inline-flex items-center"
            >
              Batal
            </Link>
            <button
              type="submit"
              disabled={saving}
              className="h-9 px-5 rounded-md bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-xs font-medium text-white cursor-pointer"
            >
              {saving ? 'Menyimpan...' : 'Simpan Follow-up Task'}
            </button>
          </div>
        </div>

        {/* Right Column: Context Summary */}
        <Panel>
          <PanelHeader title="Ringkasan Konteks" right={<Calendar className="w-4 h-4 text-zinc-400" />} />
          <div className="p-4 space-y-4 text-[12px]">
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 mb-1">
                Prioritas & Tenggat
              </div>
              <div className="flex items-center justify-between">
                <StatusBadge
                  label={form.priority}
                  tone={form.priority === 'HIGH' ? 'danger' : form.priority === 'MEDIUM' ? 'warning' : 'neutral'}
                />
                <span className="font-mono text-zinc-700">{form.dueDate || 'Tanpa tenggat'}</span>
              </div>
            </div>

            {selectedContact && (
              <div className="pt-3 border-t border-zinc-100 space-y-1">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  Kontak Dipilih
                </div>
                <div className="font-medium text-zinc-900">{selectedContact.name}</div>
                <div className="text-[11px] text-zinc-500">
                  {selectedContact.company || 'Personal'} · {selectedContact.status}
                </div>
              </div>
            )}

            {selectedDeal && (
              <div className="pt-3 border-t border-zinc-100 space-y-1">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  Deal Dipilih
                </div>
                <div className="font-medium text-zinc-900">{selectedDeal.title}</div>
                <div className="text-[11px] font-mono text-emerald-600">{formatIDR(selectedDeal.value)}</div>
              </div>
            )}
          </div>
        </Panel>
      </form>
    </div>
  );
}
