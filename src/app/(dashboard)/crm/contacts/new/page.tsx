'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, UserPlus, Tag as TagIcon, Plus } from 'lucide-react';
import { PageHeader, Panel, PanelHeader, StatusBadge } from '@/components/ui/EnterprisePrimitives';
import { SearchableSelect } from '@/components/ui/SearchableSelect';

interface Tag {
  id: string;
  name: string;
  color: string;
}

const SOURCES = ['INSTAGRAM', 'TIKTOK', 'FACEBOOK', 'YOUTUBE', 'X', 'THREADS', 'WHATSAPP', 'WEBSITE', 'REFERRAL', 'OTHER'];

export default function NewContactPage() {
  const router = useRouter();
  const [tags, setTags] = useState<Tag[]>([]);
  const [team, setTeam] = useState<{ id: string; name: string }[]>([]);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [newTagName, setNewTagName] = useState('');

  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    company: '',
    status: 'LEAD' as 'LEAD' | 'PROSPECT' | 'CUSTOMER' | 'CHURNED',
    source: 'INSTAGRAM',
    ownerId: '',
    notes: '',
    tagIds: [] as string[],
  });

  useEffect(() => {
    Promise.all([
      fetch('/api/crm/tags'),
      fetch('/api/admin/users'),
      fetch('/api/auth/me'),
    ]).then(async ([tRes, uRes, meRes]) => {
      if (tRes.ok) setTags((await tRes.json()).tags || []);
      if (uRes.ok) setTeam((await uRes.json()).users || []);
      if (meRes.ok) {
        const me = await meRes.json();
        if (me.user?.id) setForm((f) => ({ ...f, ownerId: me.user.id }));
      }
    });
  }, []);

  function toggleTag(id: string) {
    setForm((prev) => ({
      ...prev,
      tagIds: prev.tagIds.includes(id) ? prev.tagIds.filter((t) => t !== id) : [...prev.tagIds, id],
    }));
  }

  async function handleQuickTag() {
    if (!newTagName.trim()) return;
    const res = await fetch('/api/crm/tags', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: newTagName.trim(), color: '#4f46e5' }),
    });
    if (res.ok) {
      const data = await res.json();
      setTags((prev) => (prev.some((t) => t.id === data.tag.id) ? prev : [...prev, data.tag]));
      setForm((prev) => ({ ...prev, tagIds: [...prev.tagIds, data.tag.id] }));
      setNewTagName('');
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg('');
    setSaving(true);

    const res = await fetch('/api/crm/contacts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });

    const json = await res.json();
    setSaving(false);

    if (!res.ok) {
      setErrorMsg(json.error || 'Gagal menyimpan kontak');
      return;
    }

    router.push(`/crm/contacts/${json.contact.id}`);
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Link
          href="/crm/contacts"
          className="inline-flex items-center gap-1.5 text-xs text-zinc-500 hover:text-zinc-900"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Kembali ke Kontak & Leads
        </Link>
      </div>

      <PageHeader
        title="Tambah Kontak / Lead Baru"
        description="Catat profil pelanggan baru, sumber akuisisi social media, dan segmentasi tag."
      />

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
        <div className="lg:col-span-2 space-y-5">
          {errorMsg && (
            <div className="bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-md p-3">
              {errorMsg}
            </div>
          )}

          <Panel>
            <PanelHeader title="Identitas Kontak" right={<UserPlus className="w-4 h-4 text-zinc-400" />} />
            <div className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-medium text-zinc-600 mb-1.5">Nama Lengkap *</label>
                  <input
                    required
                    placeholder="Contoh: Andi Kusuma"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full h-9 bg-white border border-zinc-200 rounded-md px-3 text-[13px] text-zinc-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-zinc-600 mb-1.5">Perusahaan</label>
                  <input
                    placeholder="PT Nusantara Tech"
                    value={form.company}
                    onChange={(e) => setForm({ ...form, company: e.target.value })}
                    className="w-full h-9 bg-white border border-zinc-200 rounded-md px-3 text-[13px] text-zinc-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-medium text-zinc-600 mb-1.5">Email</label>
                  <input
                    type="email"
                    placeholder="andi@perusahaan.id"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="w-full h-9 bg-white border border-zinc-200 rounded-md px-3 text-[13px] text-zinc-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-zinc-600 mb-1.5">Telepon / WhatsApp</label>
                  <input
                    placeholder="+62812..."
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className="w-full h-9 bg-white border border-zinc-200 rounded-md px-3 text-[13px] text-zinc-900 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-[11px] font-medium text-zinc-600 mb-1.5">Status</label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value as 'LEAD' | 'PROSPECT' | 'CUSTOMER' | 'CHURNED' })}
                    className="w-full h-9 bg-white border border-zinc-200 rounded-md px-3 text-[13px] text-zinc-900"
                  >
                    <option value="LEAD">Lead</option>
                    <option value="PROSPECT">Prospect</option>
                    <option value="CUSTOMER">Customer</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-zinc-600 mb-1.5">Sumber Lead</label>
                  <select
                    value={form.source}
                    onChange={(e) => setForm({ ...form, source: e.target.value })}
                    className="w-full h-9 bg-white border border-zinc-200 rounded-md px-3 text-[13px] text-zinc-900"
                  >
                    {SOURCES.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-zinc-600 mb-1.5">Owner (PIC)</label>
                  <SearchableSelect
                    options={team.map((u) => ({ value: u.id, label: u.name }))}
                    value={form.ownerId}
                    onChange={(val) => setForm({ ...form, ownerId: val })}
                    searchPlaceholder="Cari owner..."
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-zinc-600 mb-1.5">Catatan Awal</label>
                <textarea
                  rows={3}
                  placeholder="Kebutuhan klien, konteks DM/chat masuk..."
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  className="w-full bg-white border border-zinc-200 rounded-md p-3 text-[13px] text-zinc-900"
                />
              </div>
            </div>
          </Panel>

          <div className="flex justify-end gap-3">
            <Link
              href="/crm/contacts"
              className="h-9 px-4 rounded-md border border-zinc-200 bg-white text-xs font-medium text-zinc-700 inline-flex items-center"
            >
              Batal
            </Link>
            <button
              type="submit"
              disabled={saving}
              className="h-9 px-5 rounded-md bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-xs font-medium text-white cursor-pointer"
            >
              {saving ? 'Menyimpan...' : 'Simpan Kontak'}
            </button>
          </div>
        </div>

        {/* Right Column: Tags & Preview */}
        <div className="space-y-4">
          <Panel>
            <PanelHeader title="Segmen & Tags" right={<TagIcon className="w-4 h-4 text-zinc-400" />} />
            <div className="p-4 space-y-3">
              <div className="flex flex-wrap gap-1.5">
                {tags.map((t) => {
                  const active = form.tagIds.includes(t.id);
                  return (
                    <button
                      type="button"
                      key={t.id}
                      onClick={() => toggleTag(t.id)}
                      className={`text-[11px] px-2.5 py-1 rounded-md border transition cursor-pointer ${
                        active
                          ? 'bg-indigo-600 border-indigo-600 text-white'
                          : 'bg-zinc-50 border-zinc-200 text-zinc-600 hover:border-zinc-300'
                      }`}
                    >
                      {t.name}
                    </button>
                  );
                })}
              </div>

              <div className="flex gap-1.5 pt-2 border-t border-zinc-100">
                <input
                  type="text"
                  placeholder="Buat tag baru..."
                  value={newTagName}
                  onChange={(e) => setNewTagName(e.target.value)}
                  className="flex-1 h-7 bg-zinc-50 border border-zinc-200 rounded px-2 text-[11px]"
                />
                <button
                  type="button"
                  onClick={handleQuickTag}
                  className="h-7 px-2 rounded bg-zinc-900 text-white text-[11px] inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3 h-3" /> Tag
                </button>
              </div>
            </div>
          </Panel>

          <Panel>
            <PanelHeader title="Pratinjau Atribusi" />
            <div className="p-4 space-y-2 text-[12px]">
              <div className="flex justify-between">
                <span className="text-zinc-500">Status</span>
                <StatusBadge label={form.status} tone="info" />
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">Kanal Sumber</span>
                <span className="font-mono text-zinc-800">{form.source}</span>
              </div>
            </div>
          </Panel>
        </div>
      </form>
    </div>
  );
}
