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
  phone: string | null;
  company: string | null;
  source: string;
}

interface WabaAccountOption {
  id: string;
  displayName: string;
  handle: string;
}

interface WabaTemplateOption {
  id: string;
  name: string;
  category: string;
  language: string;
  headerText: string | null;
  bodyText: string;
  footerText: string | null;
}

const CHANNELS = ['WHATSAPP', 'INSTAGRAM', 'TIKTOK', 'FACEBOOK', 'THREADS', 'X', 'YOUTUBE'];

export default function NewOutboundChatPage() {
  const router = useRouter();
  const [contacts, setContacts] = useState<ContactOption[]>([]);
  const [wabaAccounts, setWabaAccounts] = useState<WabaAccountOption[]>([]);
  const [wabaTemplates, setWabaTemplates] = useState<WabaTemplateOption[]>([]);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [form, setForm] = useState({
    contactId: '',
    channel: 'WHATSAPP',
    socialAccountId: '',
    templateId: '',
    body: '',
  });

  useEffect(() => {
    Promise.all([
      fetch('/api/crm/contacts?pageSize=100').then((r) => (r.ok ? r.json() : null)),
      fetch('/api/waba/broadcasts?limit=1').then((r) => (r.ok ? r.json() : null)),
    ]).then(([contactJson, wabaJson]) => {
      const cList: ContactOption[] = contactJson?.contacts || [];
      setContacts(cList);
      const wList: WabaAccountOption[] = wabaJson?.wabaAccounts || [];
      setWabaAccounts(wList);

      setForm((f) => ({
        ...f,
        contactId: cList[0]?.id || '',
        socialAccountId: wList[0]?.id || '',
      }));
    });
  }, []);

  useEffect(() => {
    if (form.channel !== 'WHATSAPP' || !form.socialAccountId) {
      setWabaTemplates([]);
      return;
    }
    fetch(`/api/waba/templates?status=APPROVED&socialAccountId=${form.socialAccountId}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        const list: WabaTemplateOption[] = json?.data || [];
        setWabaTemplates(list);
        if (list.length > 0) {
          const first = list[0];
          const previewBody = [first.headerText, first.bodyText, first.footerText]
            .filter(Boolean)
            .join('\n\n');
          setForm((f) => ({ ...f, templateId: first.id, body: previewBody }));
        } else {
          setForm((f) => ({ ...f, templateId: '', body: '' }));
        }
      })
      .catch(() => {});
  }, [form.channel, form.socialAccountId]);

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
      setErrorMsg(data.error || 'Gagal memulai percakapan');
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
        title="Mulai Percakapan Baru"
        description="Kirim pesan awal ke kontak CRM. Untuk WhatsApp Business (WABA), wajib menggunakan Template APPROVED."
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
              title="Detail Percakapan Keluar"
              right={<MessageSquarePlus className="w-4 h-4 text-zinc-400" />}
            />
            <div className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-medium text-zinc-600 mb-1.5">
                    Kontak Tujuan *
                  </label>
                  <SearchableSelect
                    required
                    options={contacts.map((c) => ({
                      value: c.id,
                      label: c.name,
                      sublabel: c.phone || c.company || c.source,
                    }))}
                    value={form.contactId}
                    onChange={(val) => setForm({ ...form, contactId: val })}
                    placeholder="Cari & pilih kontak..."
                    searchPlaceholder="Cari nama, nomor, atau perusahaan..."
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-zinc-600 mb-1.5">
                    Channel Pengirim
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

              {form.channel === 'WHATSAPP' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-lg border border-indigo-100 bg-indigo-50/40 p-3.5">
                  <div>
                    <label className="block text-[11px] font-medium text-zinc-700 mb-1.5">
                      Akun WABA Pengirim *
                    </label>
                    <SearchableSelect
                      required
                      options={wabaAccounts.map((a) => ({
                        value: a.id,
                        label: `${a.displayName} (${a.handle})`,
                      }))}
                      value={form.socialAccountId}
                      onChange={(val) => setForm({ ...form, socialAccountId: val })}
                      placeholder="Pilih akun WABA..."
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-zinc-700 mb-1.5">
                      Template WABA (Approved) *
                    </label>
                    <SearchableSelect
                      required
                      options={wabaTemplates.map((t) => ({
                        value: t.id,
                        label: `${t.name} (${t.category})`,
                      }))}
                      value={form.templateId}
                      onChange={(val) => {
                        const tpl = wabaTemplates.find((t) => t.id === val);
                        const previewBody = tpl
                          ? [tpl.headerText, tpl.bodyText, tpl.footerText]
                              .filter(Boolean)
                              .join('\n\n')
                          : '';
                        setForm({ ...form, templateId: val, body: previewBody });
                      }}
                      placeholder="Pilih template WABA..."
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-[11px] font-medium text-zinc-600 mb-1.5">
                  {form.channel === 'WHATSAPP'
                    ? 'Pratinjau Pesan Template *'
                    : 'Isi Pesan Awal *'}
                </label>
                <textarea
                  rows={4}
                  required
                  readOnly={form.channel === 'WHATSAPP'}
                  placeholder="Tulis pesan pembuka ke pelanggan..."
                  value={form.body}
                  onChange={(e) => setForm({ ...form, body: e.target.value })}
                  className={`w-full border border-zinc-200 rounded-md p-3 text-[13px] text-zinc-900 ${
                    form.channel === 'WHATSAPP' ? 'bg-zinc-50' : 'bg-white'
                  }`}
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
              disabled={saving || (form.channel === 'WHATSAPP' && !form.templateId)}
              className="h-9 px-5 rounded-md bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-xs font-medium text-white inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              {saving ? 'Mengirim...' : 'Kirim & Mulai Percakapan'}
            </button>
          </div>
        </div>

        <Panel>
          <PanelHeader title="Pratinjau Pengiriman" />
          <div className="p-4 space-y-2.5 text-[12px]">
            <div className="flex justify-between">
              <span className="text-zinc-500">Channel</span>
              <StatusBadge label={form.channel} tone="accent" />
            </div>
            {selectedContact && (
              <div className="pt-2 border-t border-zinc-100 space-y-1">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  Kontak Tujuan
                </div>
                <div className="font-medium text-zinc-900">{selectedContact.name}</div>
                <div className="text-[11px] font-mono text-zinc-600">
                  {selectedContact.phone || 'Belum ada nomor WA'}
                </div>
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
