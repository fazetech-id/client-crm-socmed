'use client';

import { useEffect, useState, useCallback, use } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  Trash2,
  MessageSquare,
  CheckCircle2,
  Circle,
  TrendingUp,
  Plus,
} from 'lucide-react';
import { formatDateShort, formatIDR } from '@/lib/format';
import {
  PageHeader,
  Panel,
  PanelHeader,
  StatusBadge,
  TableSkeleton,
} from '@/components/ui/EnterprisePrimitives';
import { SearchableSelect } from '@/components/ui/SearchableSelect';

type DealStage = 'NEW' | 'QUALIFIED' | 'PROPOSAL' | 'NEGOTIATION' | 'WON' | 'LOST';

const STAGES: { key: DealStage; label: string }[] = [
  { key: 'NEW', label: 'New' },
  { key: 'QUALIFIED', label: 'Qualified' },
  { key: 'PROPOSAL', label: 'Proposal' },
  { key: 'NEGOTIATION', label: 'Negotiation' },
  { key: 'WON', label: 'Won' },
  { key: 'LOST', label: 'Lost' },
];

interface DealDetail {
  id: string;
  title: string;
  value: number;
  stage: DealStage;
  probability: number;
  expectedCloseDate: string | null;
  contactId: string;
  ownerId: string;
  createdAt: string;
  contact: {
    id: string;
    name: string;
    company: string | null;
    email: string | null;
    phone: string | null;
    source: string;
  };
  owner: { id: string; name: string };
  activities: { id: string; type: string; description: string; createdAt: string; user: { name: string } }[];
  tasks: { id: string; title: string; dueDate: string | null; completed: boolean; priority: string }[];
}

export default function DealDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const [deal, setDeal] = useState<DealDetail | null>(null);
  const [contacts, setContacts] = useState<{ id: string; name: string; company: string | null }[]>([]);
  const [team, setTeam] = useState<{ id: string; name: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);

  const [activityType, setActivityType] = useState('NOTE');
  const [activityDesc, setActivityDesc] = useState('');

  const [form, setForm] = useState({
    title: '',
    value: '',
    stage: 'NEW' as DealStage,
    probability: '20',
    expectedCloseDate: '',
    contactId: '',
    ownerId: '',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    const [dRes, cRes, uRes] = await Promise.all([
      fetch(`/api/crm/deals/${id}`),
      fetch('/api/crm/contacts?pageSize=100'),
      fetch('/api/admin/users'),
    ]);

    if (cRes.ok) setContacts((await cRes.json()).contacts || []);
    if (uRes.ok) setTeam((await uRes.json()).users || []);

    if (dRes.ok) {
      const data = await dRes.json();
      const d: DealDetail = data.deal;
      setDeal(d);
      setForm({
        title: d.title,
        value: String(d.value),
        stage: d.stage,
        probability: String(d.probability),
        expectedCloseDate: d.expectedCloseDate
          ? new Date(d.expectedCloseDate).toISOString().slice(0, 10)
          : '',
        contactId: d.contactId,
        ownerId: d.ownerId,
      });
    }
    setLoading(false);
  }, [id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSavedBanner(false);
    const res = await fetch(`/api/crm/deals/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: form.title,
        value: Number(form.value || 0),
        stage: form.stage,
        probability: Number(form.probability || 0),
        expectedCloseDate: form.expectedCloseDate || null,
        contactId: form.contactId,
        ownerId: form.ownerId,
      }),
    });
    setSaving(false);
    if (res.ok) {
      setSavedBanner(true);
      loadData();
    }
  }

  async function quickStageChange(stage: DealStage) {
    await fetch(`/api/crm/deals/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ stage }),
    });
    loadData();
  }

  async function handleAddActivity(e: React.FormEvent) {
    e.preventDefault();
    if (!activityDesc.trim()) return;
    await fetch('/api/crm/activities', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: activityType,
        description: activityDesc,
        dealId: id,
        contactId: deal?.contactId,
      }),
    });
    setActivityDesc('');
    loadData();
  }

  async function toggleTask(taskId: string, completed: boolean) {
    await fetch(`/api/crm/tasks/${taskId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ completed: !completed }),
    });
    loadData();
  }

  async function handleDelete() {
    if (!confirm('Hapus deal ini secara permanen?')) return;
    const res = await fetch(`/api/crm/deals/${id}`, { method: 'DELETE' });
    if (res.ok) {
      router.push('/crm/deals');
      router.refresh();
    }
  }

  if (loading) return <Panel><TableSkeleton rows={6} /></Panel>;
  if (!deal) return <div className="p-6 text-sm text-rose-600">Deal tidak ditemukan.</div>;

  const weighted = Number(form.value || 0) * (Number(form.probability || 0) / 100);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <Link
          href="/crm/deals"
          className="inline-flex items-center gap-1.5 text-xs text-zinc-500 hover:text-zinc-900"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Kembali ke Sales Pipeline
        </Link>
      </div>

      <PageHeader
        title={deal.title}
        description={`${deal.contact.name} ${deal.contact.company ? `· ${deal.contact.company}` : ''} · Owner: ${deal.owner.name}`}
        actions={
          <button
            type="button"
            onClick={handleDelete}
            className="h-8 px-3 rounded-md bg-rose-50 border border-rose-200 hover:bg-rose-100 text-xs font-medium text-rose-700 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" /> Hapus Deal
          </button>
        }
      />

      {/* Quick Stage Progress Bar */}
      <Panel className="p-2 flex flex-wrap gap-1.5">
        {STAGES.map((st) => {
          const active = deal.stage === st.key;
          return (
            <button
              key={st.key}
              type="button"
              onClick={() => quickStageChange(st.key)}
              className={`flex-1 min-w-[90px] h-8 rounded-md text-xs font-medium transition cursor-pointer ${
                active
                  ? st.key === 'WON'
                    ? 'bg-emerald-600 text-white'
                    : st.key === 'LOST'
                    ? 'bg-rose-600 text-white'
                    : 'bg-indigo-600 text-white'
                  : 'bg-zinc-50 text-zinc-600 hover:bg-zinc-100'
              }`}
            >
              {st.label}
            </button>
          );
        })}
      </Panel>

      {savedBanner && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-md px-4 py-2.5">
          Perubahan detail deal berhasil disimpan.
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
        {/* Left: Edit Form + Activity Log */}
        <div className="lg:col-span-2 space-y-5">
          <form onSubmit={handleSave}>
            <Panel>
              <PanelHeader title="Edit Informasi Deal" />
              <div className="p-5 space-y-4">
                <div>
                  <label className="block text-[11px] font-medium text-zinc-600 mb-1.5">Judul Deal *</label>
                  <input
                    required
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    className="w-full h-9 bg-white border border-zinc-200 rounded-md px-3 text-[13px] text-zinc-900"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-[11px] font-medium text-zinc-600 mb-1.5">Nilai (IDR)</label>
                    <input
                      type="number"
                      min={0}
                      required
                      value={form.value}
                      onChange={(e) => setForm({ ...form, value: e.target.value })}
                      className="w-full h-9 bg-white border border-zinc-200 rounded-md px-3 text-[13px] text-zinc-900 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-zinc-600 mb-1.5">Probabilitas (%)</label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={form.probability}
                      onChange={(e) => setForm({ ...form, probability: e.target.value })}
                      className="w-full h-9 bg-white border border-zinc-200 rounded-md px-3 text-[13px] text-zinc-900 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-zinc-600 mb-1.5">Target Close</label>
                    <input
                      type="date"
                      value={form.expectedCloseDate}
                      onChange={(e) => setForm({ ...form, expectedCloseDate: e.target.value })}
                      className="w-full h-9 bg-white border border-zinc-200 rounded-md px-3 text-[13px] text-zinc-900"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] font-medium text-zinc-600 mb-1.5">Kontak Terkait</label>
                    <SearchableSelect
                      required
                      options={contacts.map((c) => ({
                        value: c.id,
                        label: c.name,
                        sublabel: c.company || undefined,
                      }))}
                      value={form.contactId}
                      onChange={(val) => setForm({ ...form, contactId: val })}
                      searchPlaceholder="Cari kontak..."
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-zinc-600 mb-1.5">Deal Owner</label>
                    <SearchableSelect
                      options={team.map((u) => ({ value: u.id, label: u.name }))}
                      value={form.ownerId}
                      onChange={(val) => setForm({ ...form, ownerId: val })}
                      searchPlaceholder="Cari owner..."
                    />
                  </div>
                </div>

                <div className="flex justify-end pt-2 border-t border-zinc-100">
                  <button
                    type="submit"
                    disabled={saving}
                    className="h-9 px-5 rounded-md bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-xs font-medium text-white cursor-pointer"
                  >
                    {saving ? 'Menyimpan...' : 'Simpan Perubahan'}
                  </button>
                </div>
              </div>
            </Panel>
          </form>

          {/* Deal Activity Log */}
          <Panel>
            <PanelHeader
              title="Activity Log Deal"
              right={<MessageSquare className="w-4 h-4 text-zinc-400" />}
            />
            <div className="p-4 space-y-4">
              <form onSubmit={handleAddActivity} className="flex flex-col sm:flex-row gap-2">
                <select
                  value={activityType}
                  onChange={(e) => setActivityType(e.target.value)}
                  className="h-8 bg-white border border-zinc-200 rounded-md px-2.5 text-[12px] text-zinc-900"
                >
                  <option value="NOTE">Note</option>
                  <option value="CALL">Call</option>
                  <option value="EMAIL">Email</option>
                  <option value="MEETING">Meeting</option>
                  <option value="SOCIAL_DM">Social DM</option>
                </select>
                <input
                  type="text"
                  placeholder="Catat perkembangan negosiasi atau follow-up..."
                  value={activityDesc}
                  onChange={(e) => setActivityDesc(e.target.value)}
                  className="flex-1 h-8 bg-white border border-zinc-200 rounded-md px-3 text-[12px] text-zinc-900"
                />
                <button
                  type="submit"
                  className="h-8 px-3.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium rounded-md cursor-pointer"
                >
                  Catat
                </button>
              </form>

              <div className="divide-y divide-zinc-100">
                {deal.activities.length === 0 ? (
                  <p className="text-xs text-zinc-400 py-4 text-center">Belum ada aktivitas pada deal ini.</p>
                ) : (
                  deal.activities.map((act) => (
                    <div key={act.id} className="py-3 space-y-1">
                      <div className="flex items-center justify-between text-[11px]">
                        <StatusBadge label={act.type} tone="accent" />
                        <span className="text-zinc-400 font-mono tabular-nums">
                          {act.user.name} · {formatDateShort(act.createdAt)}
                        </span>
                      </div>
                      <p className="text-[12px] text-zinc-700 pt-0.5">{act.description}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </Panel>
        </div>

        {/* Right Column: Forecast & Tasks */}
        <div className="space-y-4">
          <Panel>
            <PanelHeader title="Ringkasan Forecast" right={<TrendingUp className="w-4 h-4 text-zinc-400" />} />
            <div className="p-4 space-y-2.5 text-[12px]">
              <div className="flex justify-between">
                <span className="text-zinc-500">Nilai Deal</span>
                <span className="font-mono font-semibold text-zinc-900 tabular-nums">{formatIDR(Number(form.value || 0))}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">Weighted Value</span>
                <span className="font-mono font-semibold text-emerald-600 tabular-nums">{formatIDR(weighted)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">Sumber Lead</span>
                <span className="font-mono text-zinc-700">{deal.contact.source}</span>
              </div>
              <div className="pt-2 border-t border-zinc-100">
                <Link
                  href={`/crm/contacts/${deal.contact.id}`}
                  className="text-xs font-medium text-indigo-600 hover:underline"
                >
                  Lihat Profil {deal.contact.name} →
                </Link>
              </div>
            </div>
          </Panel>

          <Panel>
            <PanelHeader
              title={`Tasks Terkait (${deal.tasks.length})`}
              right={
                <Link
                  href="/crm/tasks/new"
                  className="text-[11px] font-medium text-indigo-600 hover:text-indigo-700 inline-flex items-center gap-0.5"
                >
                  <Plus className="w-3 h-3" /> Baru
                </Link>
              }
            />
            <div className="divide-y divide-zinc-100 p-2">
              {deal.tasks.length === 0 ? (
                <p className="p-3 text-xs text-zinc-400 text-center">Belum ada task.</p>
              ) : (
                deal.tasks.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => toggleTask(t.id, t.completed)}
                    className="w-full text-left flex items-start gap-2.5 p-2 hover:bg-zinc-50 rounded cursor-pointer"
                  >
                    {t.completed ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
                    ) : (
                      <Circle className="w-4 h-4 text-zinc-300 mt-0.5 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <div className={`text-[12px] ${t.completed ? 'line-through text-zinc-400' : 'text-zinc-800'}`}>
                        {t.title}
                      </div>
                      <div className="text-[10px] font-mono text-zinc-400">Due: {formatDateShort(t.dueDate)}</div>
                    </div>
                  </button>
                ))
              )}
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
