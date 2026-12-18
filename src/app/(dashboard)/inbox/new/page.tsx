'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, MessageSquarePlus, Send } from 'lucide-react';
import { PageHeader, Panel, PanelHeader, StatusBadge } from '@/components/ui/EnterprisePrimitives';
import { SearchableSelect } from '@/components/ui/SearchableSelect';

interface ContactOption {
  id: string;
  name: string;
  company: string | null;
  source: string;
}

const CHANNELS = ['WHATSAPP', 'INSTAGRAM', 'TIKTOK', 'FACEBOOK', 'THREADS', 'X', 'YOUTUBE'];

export default function NewInboundChatPage() {
  const router = useRouter();
  const [contacts, setContacts] = useState<ContactOption[]>([]);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [form, setForm] = useState({
    contactId: '',
    channel: 'WHATSAPP',
    body: '',
  });

  useEffect(() => {
    fetch('/api/crm/contacts?pageSize=100').then(async (res) => {
      if (res.ok) {
        const data = await res.json();
        setContacts(data.contacts || []);
        if (data.contacts?.length > 0) {
          setForm((f) => ({ ...f, contactId: data.contacts[0].id }));
        }
      }
    });
  }, []);

  const selectedContact = contacts.find((c) => c.id === form.contactId);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg('');
    setSaving(true);

    const res = await fetch('/api/inbox/conversations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });

    const data = await res.json();
    setSaving(false);

    if (!res.ok) {
      setErrorMsg(data.error || 'Gagal membuat percakapan');
      return;
    }

    router.push('/inbox');
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Link
          href="/inbox"
          className="inline-flex items-center gap-1.5 text-xs text-zinc-500 hover:text-zinc-900"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Kembali ke Omnichannel Inbox
        </Link>
      </div>

      <PageHeader
        title="Simulasi Chat Pelanggan Masuk"
        description="Buat percakapan masuk baru dari pelanggan pada channel tertentu untuk menguji alur balasan Omnichannel Inbox."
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
              title="Detail Pesan Masuk"
              right={<MessageSquarePlus className="w-4 h-4 text-zinc-400" />}
            />
            <div className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-medium text-zinc-600 mb-1.5">
                    Kontak Pengirim *
                  </label>
                  <SearchableSelect
                    required
                    options={contacts.map((c) => ({
                      value: c.id,
                      label: c.name,
                      sublabel: c.company || c.source,
                    }))}
                    value={form.contactId}
                    onChange={(val) => setForm({ ...form, contactId: val })}
                    placeholder="Cari & pilih kontak..."
                    searchPlaceholder="Cari nama atau perusahaan..."
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-zinc-600 mb-1.5">
                    Channel Sumber
                  </label>
                  <select
                    value={form.channel}
                    onChange={(e) => setForm({ ...form, channel: e.target.value })}
                    className="w-full h-9 bg-white border border-zinc-200 rounded-md px-3 text-[13px] text-zinc-900"
                  >
                    {CHANNELS.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-zinc-600 mb-1.5">
                  Isi Pesan Pelanggan *
                </label>
                <textarea
                  rows={4}
                  required
                  placeholder="Halo admin, kami ingin menanyakan paket Enterprise dan jadwal demo minggu ini..."
                  value={form.body}
                  onChange={(e) => setForm({ ...form, body: e.target.value })}
                  className="w-full bg-white border border-zinc-200 rounded-md p-3 text-[13px] text-zinc-900"
                />
              </div>
            </div>
          </Panel>

          <div className="flex justify-end gap-3">
            <Link
              href="/inbox"
              className="h-9 px-4 rounded-md border border-zinc-200 bg-white text-xs font-medium text-zinc-700 inline-flex items-center"
            >
              Batal
            </Link>
            <button
              type="submit"
              disabled={saving}
              className="h-9 px-5 rounded-md bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-xs font-medium text-white inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              {saving ? 'Mengirim...' : 'Terima ke Inbox'}
            </button>
          </div>
        </div>

        <Panel>
          <PanelHeader title="Pratinjau Routing" />
          <div className="p-4 space-y-2.5 text-[12px]">
            <div className="flex justify-between">
              <span className="text-zinc-500">Channel</span>
              <StatusBadge label={form.channel} tone="accent" />
            </div>
            {selectedContact && (
              <div className="pt-2 border-t border-zinc-100 space-y-1">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  Kontak
                </div>
                <div className="font-medium text-zinc-900">{selectedContact.name}</div>
                <div className="text-[11px] text-zinc-500">
                  {selectedContact.company || 'Personal'}
                </div>
              </div>
            )}
          </div>
        </Panel>
      </form>
    </div>
  );
}
