'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Info, MessageSquarePlus, Paperclip, Send, Upload, UserPlus, Users, X } from 'lucide-react';
import { PageHeader, Panel, PanelHeader, StatusBadge } from '@/components/ui/EnterprisePrimitives';
import { SearchableSelect } from '@/components/ui/SearchableSelect';
import { extractTemplateVariables, interpolateTemplateText } from '@/lib/waba/template-vars';

interface ContactOption {
  id: string;
  name: string;
  phone: string | null;
  company: string | null;
  source: string;
}

interface ChannelAccountOption {
  id: string;
  platform: string;
  displayName: string;
  handle: string;
  isConnected: boolean;
}

interface WabaTemplateOption {
  id: string;
  name: string;
  category: string;
  language: string;
  headerFormat?: string;
  headerText: string | null;
  bodyText: string;
  footerText: string | null;
  buttonType?: string;
}

const CHANNELS = ['WHATSAPP', 'INSTAGRAM', 'FACEBOOK', 'TIKTOK', 'THREADS', 'X', 'YOUTUBE'];

export default function NewOutboundChatPage() {
  const router = useRouter();
  const [contacts, setContacts] = useState<ContactOption[]>([]);
  const [allAccounts, setAllAccounts] = useState<ChannelAccountOption[]>([]);
  const [wabaTemplates, setWabaTemplates] = useState<WabaTemplateOption[]>([]);
  const [recipientMode, setRecipientMode] = useState<'EXISTING' | 'NEW'>('EXISTING');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [templateVariables, setTemplateVariables] = useState<Record<string, string>>({});
  const [attachment, setAttachment] = useState<{
    mediaUrl: string;
    mediaType: string;
    fileName: string;
    fileSize: number;
  } | null>(null);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [uploadError, setUploadError] = useState('');

  const [form, setForm] = useState({
    channel: 'WHATSAPP',
    socialAccountId: '',
    contactId: '',
    newContactName: '',
    newContactTarget: '',
    templateId: '',
    body: '',
  });

  useEffect(() => {
    Promise.all([
      fetch('/api/crm/contacts?pageSize=100').then((r) => (r.ok ? r.json() : null)),
      fetch('/api/social/accounts').then((r) => (r.ok ? r.json() : null)),
    ]).then(([contactJson, acctJson]) => {
      const cList: ContactOption[] = contactJson?.contacts || [];
      setContacts(cList);
      const accts: ChannelAccountOption[] = acctJson?.accounts || [];
      setAllAccounts(accts);

      const firstWa = accts.find((a) => a.platform === 'WHATSAPP');
      const firstWaContact = cList.find((c) => Boolean(c.phone)) || cList[0];
      setForm((f) => ({
        ...f,
        socialAccountId: firstWa?.id || '',
        contactId: firstWaContact?.id || '',
      }));
    });
  }, []);

  const channelAccounts = allAccounts.filter((a) => a.platform === form.channel);

  useEffect(() => {
    const matchingAccounts = allAccounts.filter((a) => a.platform === form.channel);
    const nextAcctId = matchingAccounts[0]?.id || '';
    const matchingContacts =
      form.channel === 'WHATSAPP'
        ? contacts.filter((c) => Boolean(c.phone))
        : contacts.filter((c) => c.source === form.channel);
    const fallbackContact = matchingContacts[0] || contacts[0];

    setForm((f) => ({
      ...f,
      socialAccountId: nextAcctId,
      contactId: fallbackContact?.id || f.contactId,
    }));
  }, [form.channel, allAccounts, contacts]);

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
          const vars = extractTemplateVariables(first.headerText, first.bodyText);
          const initVars: Record<string, string> = {};
          vars.forEach((v) => {
            initVars[v] = '';
          });
          setTemplateVariables(initVars);
          const previewBody = [first.headerText, first.bodyText, first.footerText]
            .filter(Boolean)
            .join('\n\n');
          setForm((f) => ({ ...f, templateId: first.id, body: previewBody }));
        } else {
          setTemplateVariables({});
          setForm((f) => ({ ...f, templateId: '', body: '' }));
        }
      })
      .catch(() => {});
  }, [form.channel, form.socialAccountId]);

  const filteredContacts =
    form.channel === 'WHATSAPP'
      ? [...contacts].sort((a, b) => Number(Boolean(b.phone)) - Number(Boolean(a.phone)))
      : [...contacts].sort(
          (a, b) => Number(b.source === form.channel) - Number(a.source === form.channel)
        );

  const selectedContact = contacts.find((c) => c.id === form.contactId);
  const selectedTemplate = wabaTemplates.find((t) => t.id === form.templateId);
  const selectedTemplateVars = selectedTemplate
    ? extractTemplateVariables(selectedTemplate.headerText, selectedTemplate.bodyText)
    : [];

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError('');
    setUploadingFile(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/inbox/upload', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) {
        setUploadError(data.error || 'Gagal mengunggah file');
      } else {
        setAttachment({
          mediaUrl: data.mediaUrl,
          mediaType: data.mediaType,
          fileName: data.fileName,
          fileSize: data.fileSize,
        });
      }
    } catch {
      setUploadError('Terjadi kesalahan saat mengunggah file');
    } finally {
      setUploadingFile(false);
      e.target.value = '';
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg('');
    setSaving(true);

    const payload =
      recipientMode === 'NEW'
        ? {
            channel: form.channel,
            socialAccountId: form.socialAccountId || null,
            newContactName: form.newContactName,
            newContactTarget: form.newContactTarget,
            templateId: form.templateId || null,
            templateVariables: form.channel === 'WHATSAPP' ? templateVariables : undefined,
            body: form.body,
            ...(attachment || {}),
          }
        : {
            channel: form.channel,
            socialAccountId: form.socialAccountId || null,
            contactId: form.contactId,
            templateId: form.templateId || null,
            templateVariables: form.channel === 'WHATSAPP' ? templateVariables : undefined,
            body: form.body,
            ...(attachment || {}),
          };

    const res = await fetch('/api/inbox/conversations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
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
        description="Pilih channel pengirim terlebih dahulu, lalu pilih kontak CRM atau masukkan nomor/tujuan baru."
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
              title="1. Channel & Akun Pengirim"
              right={<MessageSquarePlus className="w-4 h-4 text-zinc-400" />}
            />
            <div className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-medium text-zinc-600 mb-1.5">
                    Pilih Platform Channel *
                  </label>
                  <select
                    value={form.channel}
                    onChange={(e) => setForm({ ...form, channel: e.target.value, templateId: '', body: '' })}
                    className="w-full h-9 bg-white border border-zinc-200 rounded-md px-3 text-[13px] text-zinc-900"
                  >
                    {CHANNELS.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-zinc-600 mb-1.5">
                    Akun Channel Pengirim
                  </label>
                  {channelAccounts.length > 0 ? (
                    <SearchableSelect
                      options={channelAccounts.map((a) => ({
                        value: a.id,
                        label: `${a.displayName} (${a.handle})`,
                      }))}
                      value={form.socialAccountId}
                      onChange={(val) => setForm({ ...form, socialAccountId: val })}
                      placeholder="Pilih akun pengirim..."
                    />
                  ) : (
                    <div className="h-9 flex items-center px-3 rounded-md border border-dashed border-zinc-300 bg-zinc-50 text-[11px] text-zinc-500">
                      Belum ada akun {form.channel} terhubung
                    </div>
                  )}
                </div>
              </div>

              {form.channel !== 'WHATSAPP' && (
                <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50/70 p-3 text-[11px] text-amber-900">
                  <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <span>
                    Catatan platform: Untuk <strong>{form.channel}</strong>, API resmi umumnya hanya mengizinkan balasan setelah pelanggan mengirim DM/komentar terlebih dahulu. Untuk chat duluan ke nomor baru, gunakan <strong>WHATSAPP (WABA)</strong>.
                  </span>
                </div>
              )}
            </div>
          </Panel>

          <Panel>
            <PanelHeader title="2. Tujuan Penerima & Pesan" />
            <div className="p-5 space-y-4">
              <div className="flex bg-zinc-100 border border-zinc-200 rounded-md p-0.5 w-full sm:w-80">
                <button
                  type="button"
                  onClick={() => setRecipientMode('EXISTING')}
                  className={`flex-1 h-7 text-[11px] font-medium rounded inline-flex items-center justify-center gap-1.5 transition cursor-pointer ${
                    recipientMode === 'EXISTING' ? 'bg-white text-zinc-950 shadow-2xs' : 'text-zinc-500'
                  }`}
                >
                  <Users className="w-3 h-3" /> Kontak CRM
                </button>
                <button
                  type="button"
                  onClick={() => setRecipientMode('NEW')}
                  className={`flex-1 h-7 text-[11px] font-medium rounded inline-flex items-center justify-center gap-1.5 transition cursor-pointer ${
                    recipientMode === 'NEW' ? 'bg-white text-zinc-950 shadow-2xs' : 'text-zinc-500'
                  }`}
                >
                  <UserPlus className="w-3 h-3" /> Nomor / Tujuan Baru
                </button>
              </div>

              {recipientMode === 'EXISTING' ? (
                <div>
                  <label className="block text-[11px] font-medium text-zinc-600 mb-1.5">
                    Pilih Kontak Tujuan *
                  </label>
                  <SearchableSelect
                    required
                    options={filteredContacts.map((c) => ({
                      value: c.id,
                      label: c.name,
                      sublabel:
                        form.channel === 'WHATSAPP'
                          ? c.phone || 'Belum ada nomor WA'
                          : `${c.source}${c.company ? ` · ${c.company}` : ''}`,
                    }))}
                    value={form.contactId}
                    onChange={(val) => setForm({ ...form, contactId: val })}
                    placeholder="Cari & pilih kontak..."
                    searchPlaceholder="Cari nama, nomor, atau perusahaan..."
                  />
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] font-medium text-zinc-600 mb-1.5">
                      Nama Penerima *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Contoh: Budi Santoso"
                      value={form.newContactName}
                      onChange={(e) => setForm({ ...form, newContactName: e.target.value })}
                      className="w-full h-9 bg-white border border-zinc-200 rounded-md px-3 text-[13px] text-zinc-900"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-zinc-600 mb-1.5">
                      {form.channel === 'WHATSAPP'
                        ? 'Nomor WhatsApp Tujuan *'
                        : `Username / Handle ${form.channel} *`}
                    </label>
                    <input
                      type="text"
                      required
                      placeholder={
                        form.channel === 'WHATSAPP' ? '+6281234567890' : '@username_client'
                      }
                      value={form.newContactTarget}
                      onChange={(e) => setForm({ ...form, newContactTarget: e.target.value })}
                      className="w-full h-9 bg-white border border-zinc-200 rounded-md px-3 font-mono text-[13px] text-zinc-900"
                    />
                  </div>
                </div>
              )}

              {form.channel === 'WHATSAPP' && (
                <div className="space-y-4">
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
                        setAttachment(null);
                        const vars = tpl
                          ? extractTemplateVariables(tpl.headerText, tpl.bodyText)
                          : [];
                        const nextVars: Record<string, string> = {};
                        const defaultName =
                          recipientMode === 'EXISTING'
                            ? selectedContact?.name || ''
                            : form.newContactName || '';
                        vars.forEach((v, idx) => {
                          nextVars[v] = idx === 0 && defaultName ? defaultName : '';
                        });
                        setTemplateVariables(nextVars);
                        const rawPreview = tpl
                          ? [tpl.headerText, tpl.bodyText, tpl.footerText].filter(Boolean).join('\n\n')
                          : '';
                        setForm({
                          ...form,
                          templateId: val,
                          body: interpolateTemplateText(rawPreview, nextVars),
                        });
                      }}
                      placeholder="Pilih template WABA..."
                    />
                  </div>

                  {selectedTemplateVars.length > 0 && (
                    <div className="rounded-md border border-indigo-200 bg-indigo-50/40 p-3 space-y-2.5">
                      <div className="text-[11px] font-semibold text-indigo-800">
                        Variabel Dinamis Template ({selectedTemplateVars.length})
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {selectedTemplateVars.map((v) => (
                          <div key={v}>
                            <label className="block text-[11px] font-mono text-zinc-600 mb-1">
                              {`{{${v}}}`}
                            </label>
                            <input
                              type="text"
                              required
                              placeholder={`Isi nilai ${v}...`}
                              value={templateVariables[v] || ''}
                              onChange={(e) => {
                                const nextVars = { ...templateVariables, [v]: e.target.value };
                                setTemplateVariables(nextVars);
                                if (selectedTemplate) {
                                  const rawPreview = [
                                    selectedTemplate.headerText,
                                    selectedTemplate.bodyText,
                                    selectedTemplate.footerText,
                                  ]
                                    .filter(Boolean)
                                    .join('\n\n');
                                  setForm((f) => ({
                                    ...f,
                                    body: interpolateTemplateText(rawPreview, nextVars),
                                  }));
                                }
                              }}
                              className="w-full h-8 bg-white border border-zinc-200 rounded px-2.5 text-xs text-zinc-900"
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {selectedTemplate && ['IMAGE', 'VIDEO', 'DOCUMENT'].includes(selectedTemplate.headerFormat || '') ? (
                    <div>
                      <label className="block text-[11px] font-medium text-zinc-700 mb-1.5">
                        Lampiran Media Header ({selectedTemplate.headerFormat}) *
                      </label>
                      {attachment ? (
                        <div className="flex items-center justify-between rounded-md border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs">
                          <div className="flex items-center gap-2 min-w-0">
                            <Paperclip className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                            <span className="font-medium text-zinc-800 truncate">{attachment.fileName}</span>
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-200 text-zinc-700">
                              {attachment.mediaType}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setAttachment(null)}
                            className="text-zinc-400 hover:text-rose-600 cursor-pointer"
                            title="Hapus lampiran"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      ) : (
                        <label className="inline-flex items-center gap-2 px-3 py-2 rounded-md border border-dashed border-indigo-300 bg-indigo-50/30 hover:border-indigo-400 text-xs text-indigo-700 cursor-pointer">
                          <Upload className="w-3.5 h-3.5 text-indigo-600" />
                          <span>
                            {uploadingFile
                              ? 'Mengunggah...'
                              : `Upload ${selectedTemplate.headerFormat} sesuai template`}
                          </span>
                          <input
                            type="file"
                            className="hidden"
                            accept={
                              selectedTemplate.headerFormat === 'IMAGE'
                                ? 'image/*'
                                : selectedTemplate.headerFormat === 'VIDEO'
                                ? 'video/*'
                                : 'application/pdf,.doc,.docx'
                            }
                            disabled={uploadingFile}
                            onChange={handleFileUpload}
                          />
                        </label>
                      )}
                      {uploadError && <p className="text-[11px] text-rose-600 mt-1">{uploadError}</p>}
                    </div>
                  ) : selectedTemplate ? (
                    <div className="text-[11px] text-zinc-500">
                      Header template ini bertipe <span className="font-semibold text-zinc-700">{selectedTemplate.headerFormat || 'NONE'}</span> (tanpa lampiran media).
                    </div>
                  ) : null}
                </div>
              )}

              <div>
                <label className="block text-[11px] font-medium text-zinc-600 mb-1.5">
                  {form.channel === 'WHATSAPP' ? 'Pratinjau Pesan Template *' : 'Isi Pesan Awal *'}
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
            {recipientMode === 'NEW' ? (
              <div className="pt-2 border-t border-zinc-100 space-y-1">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  Kontak Baru (Otomatis Disimpan ke CRM)
                </div>
                <div className="font-medium text-zinc-900">
                  {form.newContactName || 'Nama belum diisi'}
                </div>
                <div className="text-[11px] font-mono text-zinc-600">
                  {form.newContactTarget || 'Nomor/handle belum diisi'}
                </div>
              </div>
            ) : (
              selectedContact && (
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
              )
            )}
          </div>
        </Panel>
      </form>
    </div>
  );
}
