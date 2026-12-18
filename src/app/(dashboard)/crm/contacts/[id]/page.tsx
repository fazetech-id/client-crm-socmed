'use client';

import { useEffect, useState, useCallback, use } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  Building2,
  Mail,
  Phone,
  MessageSquare,
  CheckCircle2,
  Circle,
  Plus,
  Pencil,
  Trash2,
  Save,
  X,
} from 'lucide-react';
import { formatDateShort, formatIDR } from '@/lib/format';
import { PageHeader, Panel, PanelHeader, StatusBadge, TableSkeleton } from '@/components/ui/EnterprisePrimitives';

interface Tag {
  id: string;
  name: string;
  color: string;
}

interface ContactDetail {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  company: string | null;
  status: 'LEAD' | 'PROSPECT' | 'CUSTOMER' | 'CHURNED';
  source: string;
  notes: string | null;
  owner: { name: string };
  tags: { tag: Tag }[];
  deals: { id: string; title: string; value: number; stage: string; probability: number }[];
  activities: { id: string; type: string; description: string; createdAt: string; user: { name: string } }[];
  tasks: { id: string; title: string; dueDate: string | null; priority: string; completed: boolean }[];
}

const SOURCES = ['INSTAGRAM', 'TIKTOK', 'FACEBOOK', 'YOUTUBE', 'X', 'THREADS', 'WHATSAPP', 'WEBSITE', 'REFERRAL', 'OTHER'];

export default function ContactDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const [contact, setContact] = useState<ContactDetail | null>(null);
  const [allTags, setAllTags] = useState<Tag[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingProfile, setEditingProfile] = useState(false);
  const [saving, setSaving] = useState(false);

  const [editForm, setEditForm] = useState({
    name: '',
    email: '',
    phone: '',
    company: '',
    status: 'LEAD' as ContactDetail['status'],
    source: 'INSTAGRAM',
    notes: '',
    tagIds: [] as string[],
  });

  const [activityType, setActivityType] = useState('NOTE');
  const [activityDesc, setActivityDesc] = useState('');
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDue, setTaskDue] = useState('');

  const loadContact = useCallback(async () => {
    const [cRes, tRes] = await Promise.all([
      fetch(`/api/crm/contacts/${id}`),
      fetch('/api/crm/tags'),
    ]);
    if (tRes.ok) setAllTags((await tRes.json()).tags || []);
    if (cRes.ok) {
      const data = await cRes.json();
      const c: ContactDetail = data.contact;
      setContact(c);
      setEditForm({
        name: c.name,
        email: c.email || '',
        phone: c.phone || '',
        company: c.company || '',
        status: c.status,
        source: c.source,
        notes: c.notes || '',
        tagIds: c.tags.map((t) => t.tag.id),
      });
    }
    setLoading(false);
  }, [id]);

  useEffect(() => {
    loadContact();
  }, [loadContact]);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const res = await fetch(`/api/crm/contacts/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(editForm),
    });
    setSaving(false);
    if (res.ok) {
      setEditingProfile(false);
      loadContact();
    }
  }

  async function handleStatusChange(newStatus: string) {
    await fetch(`/api/crm/contacts/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: newStatus }),
    });
    loadContact();
  }

  async function handleDelete() {
    if (!contact) return;
    if (!confirm(`Hapus kontak ${contact.name} beserta seluruh deal dan aktivitas terkait?`)) return;
    const res = await fetch(`/api/crm/contacts/${id}`, { method: 'DELETE' });
    if (res.ok) {
      router.push('/crm/contacts');
      router.refresh();
    } else {
      const json = await res.json();
      alert(json.error || 'Gagal menghapus kontak');
    }
  }

  async function handleAddActivity(e: React.FormEvent) {
    e.preventDefault();
    if (!activityDesc.trim()) return;
    await fetch('/api/crm/activities', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: activityType, description: activityDesc, contactId: id }),
    });
    setActivityDesc('');
    loadContact();
  }

  async function handleAddTask(e: React.FormEvent) {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    await fetch('/api/crm/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: taskTitle, dueDate: taskDue || null, contactId: id }),
    });
    setTaskTitle('');
    setTaskDue('');
    loadContact();
  }

  async function toggleTask(taskId: string, completed: boolean) {
    await fetch(`/api/crm/tasks/${taskId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ completed: !completed }),
    });
    loadContact();
  }

  function toggleTag(tagId: string) {
    setEditForm((prev) => ({
      ...prev,
      tagIds: prev.tagIds.includes(tagId)
        ? prev.tagIds.filter((t) => t !== tagId)
        : [...prev.tagIds, tagId],
    }));
  }

  if (loading) return <Panel><TableSkeleton rows={6} /></Panel>;
  if (!contact) return <div className="text-rose-600 text-sm p-6">Kontak tidak ditemukan.</div>;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <Link href="/crm/contacts" className="inline-flex items-center gap-1.5 text-xs text-zinc-500 hover:text-zinc-900">
          <ArrowLeft className="w-3.5 h-3.5" /> Kembali ke Kontak & Leads
        </Link>
      </div>

      <PageHeader
        title={contact.name}
        description={`${contact.company || 'Personal'} · Sumber: ${contact.source} · Owner: ${contact.owner.name}`}
        actions={
          <>
            <select
              value={contact.status}
              onChange={(e) => handleStatusChange(e.target.value)}
              className="h-8 bg-white border border-zinc-200 rounded-md px-2.5 text-[12px] text-zinc-900"
            >
              <option value="LEAD">Lead</option>
              <option value="PROSPECT">Prospect</option>
              <option value="CUSTOMER">Customer</option>
              <option value="CHURNED">Churned</option>
            </select>
            <button
              type="button"
              onClick={() => setEditingProfile(!editingProfile)}
              className="h-8 px-3 rounded-md bg-white border border-zinc-200 hover:border-zinc-300 text-xs font-medium text-zinc-700 inline-flex items-center gap-1.5 cursor-pointer"
            >
              {editingProfile ? <X className="w-3.5 h-3.5" /> : <Pencil className="w-3.5 h-3.5" />}
              {editingProfile ? 'Batal Edit' : 'Edit Profil'}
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

      {/* Profile View or Inline Full Edit Card */}
      {editingProfile ? (
        <Panel>
          <PanelHeader title="Edit Profil Kontak" />
          <form onSubmit={handleSaveProfile} className="p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] font-medium text-zinc-600 mb-1">Nama *</label>
                <input
                  required
                  value={editForm.name}
                  onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                  className="w-full h-9 bg-white border border-zinc-200 rounded-md px-3 text-[13px]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-zinc-600 mb-1">Perusahaan</label>
                <input
                  value={editForm.company}
                  onChange={(e) => setEditForm({ ...editForm, company: e.target.value })}
                  className="w-full h-9 bg-white border border-zinc-200 rounded-md px-3 text-[13px]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-zinc-600 mb-1">Email</label>
                <input
                  type="email"
                  value={editForm.email}
                  onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                  className="w-full h-9 bg-white border border-zinc-200 rounded-md px-3 text-[13px]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-zinc-600 mb-1">Telepon / WA</label>
                <input
                  value={editForm.phone}
                  onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                  className="w-full h-9 bg-white border border-zinc-200 rounded-md px-3 text-[13px] font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-zinc-600 mb-1">Sumber Lead</label>
                <select
                  value={editForm.source}
                  onChange={(e) => setEditForm({ ...editForm, source: e.target.value })}
                  className="w-full h-9 bg-white border border-zinc-200 rounded-md px-3 text-[13px]"
                >
                  {SOURCES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-zinc-600 mb-1">Tags</label>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {allTags.map((t) => {
                    const active = editForm.tagIds.includes(t.id);
                    return (
                      <button
                        type="button"
                        key={t.id}
                        onClick={() => toggleTag(t.id)}
                        className={`text-[11px] px-2 py-0.5 rounded border cursor-pointer ${
                          active
                            ? 'bg-indigo-600 border-indigo-600 text-white'
                            : 'bg-zinc-50 border-zinc-200 text-zinc-600'
                        }`}
                      >
                        {t.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-zinc-600 mb-1">Catatan</label>
              <textarea
                rows={2}
                value={editForm.notes}
                onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })}
                className="w-full bg-white border border-zinc-200 rounded-md p-2.5 text-[13px]"
              />
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="h-8 px-4 rounded-md bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" /> {saving ? 'Menyimpan...' : 'Simpan Profil'}
              </button>
            </div>
          </form>
        </Panel>
      ) : (
        <Panel className="p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-5 text-[12px] text-zinc-600">
            {contact.company && <span className="inline-flex items-center gap-1.5"><Building2 className="w-3.5 h-3.5 text-zinc-400" /> {contact.company}</span>}
            {contact.email && <span className="inline-flex items-center gap-1.5"><Mail className="w-3.5 h-3.5 text-zinc-400" /> {contact.email}</span>}
            {contact.phone && <span className="inline-flex items-center gap-1.5 font-mono tabular-nums"><Phone className="w-3.5 h-3.5 text-zinc-400" /> {contact.phone}</span>}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {contact.tags.map(({ tag }) => (
              <span
                key={tag.id}
                className="text-[10px] font-medium px-2 py-0.5 rounded border"
                style={{
                  borderColor: `${tag.color}40`,
                  backgroundColor: `${tag.color}12`,
                  color: tag.color,
                }}
              >
                {tag.name}
              </span>
            ))}
          </div>
          {contact.notes && <p className="w-full text-[12px] text-zinc-500 pt-2 border-t border-zinc-100">{contact.notes}</p>}
        </Panel>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Left: Activity Timeline */}
        <Panel className="lg:col-span-2">
          <PanelHeader
            title="Activity Timeline"
            subtitle="Riwayat interaksi tim dengan kontak"
            right={<MessageSquare className="w-3.5 h-3.5 text-zinc-400" />}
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
                placeholder="Catat hasil interaksi..."
                value={activityDesc}
                onChange={(e) => setActivityDesc(e.target.value)}
                className="flex-1 h-8 bg-white border border-zinc-200 rounded-md px-3 text-[12px] text-zinc-900"
              />
              <button type="submit" className="h-8 px-3.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium rounded-md cursor-pointer">
                Catat
              </button>
            </form>

            <div className="divide-y divide-zinc-100">
              {contact.activities.length === 0 ? (
                <p className="text-xs text-zinc-400 py-4 text-center">Belum ada aktivitas tercatat.</p>
              ) : (
                contact.activities.map((act) => (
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

        {/* Right: Deals & Tasks Inspector */}
        <div className="space-y-4">
          <Panel>
            <PanelHeader
              title="Deals Terkait"
              right={
                <Link href="/crm/deals/new" className="text-[11px] font-medium text-indigo-600 hover:text-indigo-700">
                  + Deal
                </Link>
              }
            />
            <div className="divide-y divide-zinc-100">
              {contact.deals.length === 0 ? (
                <p className="p-4 text-xs text-zinc-400">Belum ada deal.</p>
              ) : (
                contact.deals.map((d) => (
                  <Link key={d.id} href={`/crm/deals/${d.id}`} className="block p-3.5 space-y-1 hover:bg-zinc-50 transition">
                    <div className="text-[12px] font-medium text-zinc-900">{d.title}</div>
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-mono tabular-nums text-emerald-600 font-medium">{formatIDR(d.value)}</span>
                      <StatusBadge label={d.stage} tone={d.stage === 'WON' ? 'success' : 'neutral'} />
                    </div>
                  </Link>
                ))
              )}
            </div>
          </Panel>

          <Panel>
            <PanelHeader title="Follow-up Tasks" />
            <div className="p-3.5 space-y-3">
              <form onSubmit={handleAddTask} className="space-y-2">
                <input
                  type="text"
                  placeholder="Judul task follow-up..."
                  value={taskTitle}
                  onChange={(e) => setTaskTitle(e.target.value)}
                  className="w-full h-8 bg-white border border-zinc-200 rounded-md px-2.5 text-[12px] text-zinc-900"
                />
                <div className="flex gap-2">
                  <input
                    type="date"
                    value={taskDue}
                    onChange={(e) => setTaskDue(e.target.value)}
                    className="flex-1 h-7 bg-white border border-zinc-200 rounded-md px-2 text-[11px] text-zinc-700"
                  />
                  <button type="submit" className="h-7 px-2.5 inline-flex items-center gap-1 bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-medium rounded-md cursor-pointer">
                    <Plus className="w-3 h-3" /> Task
                  </button>
                </div>
              </form>

              <div className="divide-y divide-zinc-100">
                {contact.tasks.map((t) => (
                  <div key={t.id} className="flex items-start gap-2.5 py-2.5">
                    <button
                      type="button"
                      onClick={() => toggleTask(t.id, t.completed)}
                      className="mt-0.5 cursor-pointer shrink-0"
                    >
                      {t.completed ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      ) : (
                        <Circle className="w-4 h-4 text-zinc-300" />
                      )}
                    </button>
                    <Link href={`/crm/tasks/${t.id}`} className="flex-1 min-w-0">
                      <div className={`text-[12px] hover:text-indigo-600 ${t.completed ? 'line-through text-zinc-400' : 'text-zinc-800'}`}>
                        {t.title}
                      </div>
                      <div className="text-[10px] font-mono text-zinc-400">Due: {formatDateShort(t.dueDate)}</div>
                    </Link>
                  </div>
                ))}
              </div>
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
