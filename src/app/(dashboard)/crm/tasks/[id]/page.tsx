'use client';

import { useEffect, useState, useCallback, use } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Trash2, CheckCircle2, Circle, Link2 } from 'lucide-react';
import { formatDateShort, formatIDR } from '@/lib/format';
import {
  PageHeader,
  Panel,
  PanelHeader,
  StatusBadge,
  TableSkeleton,
} from '@/components/ui/EnterprisePrimitives';
import { SearchableSelect } from '@/components/ui/SearchableSelect';

interface TaskDetail {
  id: string;
  title: string;
  dueDate: string | null;
  priority: 'LOW' | 'MEDIUM' | 'HIGH';
  completed: boolean;
  assigneeId: string;
  contactId: string | null;
  dealId: string | null;
  createdAt: string;
  assignee: { id: string; name: string; email: string };
  contact: { id: string; name: string; company: string | null } | null;
  deal: { id: string; title: string; value: number; stage: string } | null;
}

export default function TaskDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const [task, setTask] = useState<TaskDetail | null>(null);
  const [contacts, setContacts] = useState<{ id: string; name: string; company: string | null }[]>([]);
  const [deals, setDeals] = useState<{ id: string; title: string; value: number }[]>([]);
  const [team, setTeam] = useState<{ id: string; name: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);

  const [form, setForm] = useState({
    title: '',
    dueDate: '',
    priority: 'MEDIUM' as 'LOW' | 'MEDIUM' | 'HIGH',
    completed: false,
    assigneeId: '',
    contactId: '',
    dealId: '',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    const [tRes, cRes, dRes, uRes] = await Promise.all([
      fetch(`/api/crm/tasks/${id}`),
      fetch('/api/crm/contacts?pageSize=100'),
      fetch('/api/crm/deals'),
      fetch('/api/admin/users'),
    ]);

    if (cRes.ok) setContacts((await cRes.json()).contacts || []);
    if (dRes.ok) setDeals((await dRes.json()).deals || []);
    if (uRes.ok) setTeam((await uRes.json()).users || []);

    if (tRes.ok) {
      const data = await tRes.json();
      const t: TaskDetail = data.task;
      setTask(t);
      setForm({
        title: t.title,
        dueDate: t.dueDate ? new Date(t.dueDate).toISOString().slice(0, 10) : '',
        priority: t.priority,
        completed: t.completed,
        assigneeId: t.assigneeId,
        contactId: t.contactId || '',
        dealId: t.dealId || '',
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
    const res = await fetch(`/api/crm/tasks/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: form.title,
        dueDate: form.dueDate || null,
        priority: form.priority,
        completed: form.completed,
        assigneeId: form.assigneeId,
        contactId: form.contactId || null,
        dealId: form.dealId || null,
      }),
    });
    setSaving(false);
    if (res.ok) {
      setSavedBanner(true);
      loadData();
    }
  }

  async function handleToggleComplete() {
    if (!task) return;
    await fetch(`/api/crm/tasks/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ completed: !task.completed }),
    });
    loadData();
  }

  async function handleDelete() {
    if (!confirm('Hapus follow-up task ini?')) return;
    const res = await fetch(`/api/crm/tasks/${id}`, { method: 'DELETE' });
    if (res.ok) {
      router.push('/crm/tasks');
      router.refresh();
    }
  }

  if (loading) return <Panel><TableSkeleton rows={5} /></Panel>;
  if (!task) return <div className="p-6 text-sm text-rose-600">Task tidak ditemukan.</div>;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <Link
          href="/crm/tasks"
          className="inline-flex items-center gap-1.5 text-xs text-zinc-500 hover:text-zinc-900"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Kembali ke Follow-up Tasks
        </Link>
      </div>

      <PageHeader
        title={task.title}
        description={`Dibuat ${formatDateShort(task.createdAt)} · Assignee: ${task.assignee.name}`}
        actions={
          <>
            <button
              type="button"
              onClick={handleToggleComplete}
              className={`h-8 px-3 rounded-md border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                task.completed
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                  : 'bg-white border-zinc-200 text-zinc-700 hover:border-zinc-300'
              }`}
            >
              {task.completed ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Circle className="w-3.5 h-3.5" />}
              {task.completed ? 'Selesai' : 'Tandai Selesai'}
            </button>
            <button
              type="button"
              onClick={handleDelete}
              className="h-8 px-3 rounded-md bg-rose-50 border border-rose-200 hover:bg-rose-100 text-xs font-medium text-rose-700 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" /> Hapus
            </button>
          </>
        }
      />

      {savedBanner && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-md px-4 py-2.5">
          Perubahan follow-up task berhasil disimpan.
        </div>
      )}

      <form onSubmit={handleSave} className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
        <div className="lg:col-span-2 space-y-5">
          <Panel>
            <PanelHeader title="Edit Detail Task" />
            <div className="p-5 space-y-4">
              <div>
                <label className="block text-[11px] font-medium text-zinc-600 mb-1.5">Judul Task *</label>
                <input
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  className="w-full h-9 bg-white border border-zinc-200 rounded-md px-3 text-[13px] text-zinc-900"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-[11px] font-medium text-zinc-600 mb-1.5">Tenggat Waktu</label>
                  <input
                    type="date"
                    value={form.dueDate}
                    onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                    className="w-full h-9 bg-white border border-zinc-200 rounded-md px-3 text-[13px] text-zinc-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-zinc-600 mb-1.5">Prioritas</label>
                  <select
                    value={form.priority}
                    onChange={(e) => setForm({ ...form, priority: e.target.value as 'LOW' | 'MEDIUM' | 'HIGH' })}
                    className="w-full h-9 bg-white border border-zinc-200 rounded-md px-3 text-[13px] text-zinc-900"
                  >
                    <option value="HIGH">HIGH</option>
                    <option value="MEDIUM">MEDIUM</option>
                    <option value="LOW">LOW</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-zinc-600 mb-1.5">Assignee</label>
                  <SearchableSelect
                    options={team.map((u) => ({ value: u.id, label: u.name }))}
                    value={form.assigneeId}
                    onChange={(val) => setForm({ ...form, assigneeId: val })}
                    searchPlaceholder="Cari nama tim..."
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-zinc-100">
                <div>
                  <label className="block text-[11px] font-medium text-zinc-600 mb-1.5">Kontak Terkait</label>
                  <SearchableSelect
                    options={contacts.map((c) => ({
                      value: c.id,
                      label: c.name,
                      sublabel: c.company || undefined,
                    }))}
                    value={form.contactId}
                    onChange={(val) => setForm({ ...form, contactId: val })}
                    emptyOptionLabel="— Tidak ditautkan —"
                    searchPlaceholder="Cari kontak..."
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-zinc-600 mb-1.5">Deal Terkait</label>
                  <SearchableSelect
                    options={deals.map((d) => ({
                      value: d.id,
                      label: d.title,
                      sublabel: formatIDR(d.value),
                    }))}
                    value={form.dealId}
                    onChange={(val) => setForm({ ...form, dealId: val })}
                    emptyOptionLabel="— Tidak ditautkan —"
                    searchPlaceholder="Cari deal..."
                  />
                </div>
              </div>
            </div>
          </Panel>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="h-9 px-5 rounded-md bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-xs font-medium text-white cursor-pointer"
            >
              {saving ? 'Menyimpan...' : 'Simpan Perubahan'}
            </button>
          </div>
        </div>

        {/* Right: Linked Context */}
        <Panel>
          <PanelHeader title="Konteks Terkait" right={<Link2 className="w-4 h-4 text-zinc-400" />} />
          <div className="p-4 space-y-3 text-[12px]">
            <div className="flex justify-between items-center">
              <span className="text-zinc-500">Status</span>
              <StatusBadge label={task.completed ? 'Completed' : 'Open'} tone={task.completed ? 'success' : 'info'} />
            </div>
            {task.contact && (
              <div className="pt-2 border-t border-zinc-100">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 mb-1">Kontak</div>
                <Link href={`/crm/contacts/${task.contact.id}`} className="font-medium text-indigo-600 hover:underline">
                  {task.contact.name}
                </Link>
                {task.contact.company && <div className="text-[11px] text-zinc-500">{task.contact.company}</div>}
              </div>
            )}
            {task.deal && (
              <div className="pt-2 border-t border-zinc-100">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 mb-1">Deal</div>
                <div className="font-medium text-zinc-900">{task.deal.title}</div>
                <div className="text-[11px] font-mono text-emerald-600">
                  {formatIDR(task.deal.value)} · {task.deal.stage}
                </div>
              </div>
            )}
          </div>
        </Panel>
      </form>
    </div>
  );
}
