'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  BadgeCheck,
  Bot,
  Building2,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  Megaphone,
  MessageSquareText,
  Plus,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  Webhook,
  Workflow,
  XCircle,
} from 'lucide-react';
import {
  MetricTile,
  PageHeader,
  Panel,
  PanelHeader,
  StatusBadge,
  TableSkeleton,
} from '@/components/ui/EnterprisePrimitives';
import { EnterprisePagination, PaginationMeta } from '@/components/ui/EnterprisePagination';
import { SearchableSelect } from '@/components/ui/SearchableSelect';
import { downloadCsv } from '@/lib/csv-export';
import { formatDateShort, formatNumber } from '@/lib/format';

interface WabaAccountOption {
  id: string;
  displayName: string;
  handle: string;
  category: string;
  isConnected: boolean;
}

interface WabaTemplate {
  id: string;
  name: string;
  category: string;
  language: string;
  status: string;
  headerText: string | null;
  bodyText: string;
  footerText: string | null;
  buttonLabel: string | null;
  updatedAt: string;
  _count?: { broadcasts: number };
}

interface WabaBroadcast {
  id: string;
  name: string;
  targetSummary: string;
  totalRecipients: number;
  sentCount: number;
  deliveredCount: number;
  readCount: number;
  failedCount: number;
  status: string;
  scheduledAt: string | null;
  sentAt: string | null;
  createdAt: string;
  template: {
    id: string;
    name: string;
    category: string;
    language: string;
  };
  createdBy: {
    id: string;
    name: string;
  };
}

interface WabaSummary {
  totalBroadcasts: number;
  approvedTemplates: number;
  totalTemplates: number;
  activeWabaChannels: number;
  totalSent: number;
  totalDelivered: number;
  totalRead: number;
  totalFailed: number;
}

interface WabaConfig {
  socialAccountId: string;
  qualityRating: string;
  messagingTier: string;
  isVerifiedBusiness: boolean;
  about: string;
  businessCategory: string;
  website: string;
  email: string;
  address: string;
  businessHours: string;
  webhookUrl: string;
  webhookVerifyToken: string;
}

interface WabaAutoReply {
  id: string;
  name: string;
  triggerType: string;
  keywords: string | null;
  replyText: string | null;
  isActive: boolean;
  hitCount: number;
}

interface WabaDrip {
  id: string;
  name: string;
  triggerEvent: string;
  delayHours: number;
  isActive: boolean;
  enrolledCount: number;
  sentCount: number;
}

interface OptInContact {
  id: string;
  name: string;
  phone: string | null;
  company: string | null;
  status: string;
  wabaOptInStatus: string;
}

interface WebhookLogItem {
  id: string;
  eventType: string;
  status: string;
  recipientPhone: string | null;
  errorCode: string | null;
  errorMessage: string | null;
  payloadSummary: string;
  createdAt: string;
}

type WabaTab = 'broadcasts' | 'templates' | 'automations' | 'optin' | 'webhooks' | 'profile';

const TEMPLATE_STATUS_MAP: Record<string, { label: string; tone: 'success' | 'warning' | 'danger' | 'neutral' }> = {
  APPROVED: { label: 'Approved', tone: 'success' },
  PENDING: { label: 'Pending Review', tone: 'warning' },
  REJECTED: { label: 'Rejected', tone: 'danger' },
};

const BROADCAST_STATUS_MAP: Record<string, { label: string; tone: 'success' | 'warning' | 'danger' | 'info' | 'neutral' }> = {
  COMPLETED: { label: 'Selesai', tone: 'success' },
  SCHEDULED: { label: 'Terjadwal', tone: 'info' },
  SENDING: { label: 'Mengirim', tone: 'warning' },
  FAILED: { label: 'Gagal', tone: 'danger' },
};

const TIER_LABELS: Record<string, string> = {
  TIER_1K: '1.000 / 24 jam',
  TIER_10K: '10.000 / 24 jam',
  TIER_100K: '100.000 / 24 jam',
  UNLIMITED: 'Unlimited / 24 jam',
};

export default function WabaHubPage() {
  const [activeTab, setActiveTab] = useState<WabaTab>('broadcasts');
  const [loading, setLoading] = useState(true);
  const [wabaAccounts, setWabaAccounts] = useState<WabaAccountOption[]>([]);
  const [selectedAccountId, setSelectedAccountId] = useState<string>('');

  const [broadcasts, setBroadcasts] = useState<WabaBroadcast[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    pageSize: 10,
    total: 0,
    totalPages: 1,
  });
  const [summary, setSummary] = useState<WabaSummary>({
    totalBroadcasts: 0,
    approvedTemplates: 0,
    totalTemplates: 0,
    activeWabaChannels: 0,
    totalSent: 0,
    totalDelivered: 0,
    totalRead: 0,
    totalFailed: 0,
  });
  const [broadcastSearch, setBroadcastSearch] = useState('');
  const [broadcastStatus, setBroadcastStatus] = useState('ALL');

  const [templates, setTemplates] = useState<WabaTemplate[]>([]);
  const [templateSearch, setTemplateSearch] = useState('');
  const [templateCategory, setTemplateCategory] = useState('ALL');
  const [templateStatus, setTemplateStatus] = useState('ALL');
  const [busyTemplateId, setBusyTemplateId] = useState<string | null>(null);
  const [syncingTemplates, setSyncingTemplates] = useState(false);
  const [syncTemplateMsg, setSyncTemplateMsg] = useState<{ ok: boolean; text: string } | null>(null);

  // Automations
  const [autoReplies, setAutoReplies] = useState<WabaAutoReply[]>([]);
  const [drips, setDrips] = useState<WabaDrip[]>([]);

  // Opt-in
  const [optInContacts, setOptInContacts] = useState<OptInContact[]>([]);
  const [optInSummary, setOptInSummary] = useState({ optInCount: 0, optOutCount: 0 });
  const [optInSearch, setOptInSearch] = useState('');
  const [optInFilter, setOptInFilter] = useState('ALL');

  // Webhooks
  const [webhookLogs, setWebhookLogs] = useState<WebhookLogItem[]>([]);
  const [webhookStatusFilter, setWebhookStatusFilter] = useState('ALL');

  // Profile / Config
  const [config, setConfig] = useState<WabaConfig | null>(null);
  const [savingConfig, setSavingConfig] = useState(false);
  const [syncingConfig, setSyncingConfig] = useState(false);
  const [configSavedMsg, setConfigSavedMsg] = useState('');

  const fetchBroadcasts = useCallback(
    async (page = 1, pageSize = pagination.pageSize) => {
      setLoading(true);
      try {
        const params = new URLSearchParams({
          page: String(page),
          limit: String(pageSize),
        });
        if (selectedAccountId) params.set('socialAccountId', selectedAccountId);
        if (broadcastSearch.trim()) params.set('search', broadcastSearch.trim());
        if (broadcastStatus !== 'ALL') params.set('status', broadcastStatus);

        const res = await fetch(`/api/waba/broadcasts?${params.toString()}`);
        if (res.ok) {
          const json = await res.json();
          setBroadcasts(json.data || []);
          if (json.wabaAccounts) {
            setWabaAccounts(json.wabaAccounts);
            if (!selectedAccountId && json.wabaAccounts.length > 0) {
              setSelectedAccountId(json.wabaAccounts[0].id);
            }
          }
          if (json.pagination) setPagination(json.pagination);
          if (json.summary) setSummary(json.summary);
        }
      } finally {
        setLoading(false);
      }
    },
    [broadcastSearch, broadcastStatus, pagination.pageSize, selectedAccountId]
  );

  const fetchTemplates = useCallback(async () => {
    const params = new URLSearchParams();
    if (selectedAccountId) params.set('socialAccountId', selectedAccountId);
    if (templateSearch.trim()) params.set('search', templateSearch.trim());
    if (templateCategory !== 'ALL') params.set('category', templateCategory);
    if (templateStatus !== 'ALL') params.set('status', templateStatus);

    const res = await fetch(`/api/waba/templates?${params.toString()}`);
    if (res.ok) {
      const json = await res.json();
      setTemplates(json.data || []);
    }
  }, [selectedAccountId, templateCategory, templateSearch, templateStatus]);

  const fetchAutomations = useCallback(async () => {
    const params = new URLSearchParams();
    if (selectedAccountId) params.set('socialAccountId', selectedAccountId);
    const res = await fetch(`/api/waba/automations?${params.toString()}`);
    if (res.ok) {
      const json = await res.json();
      setAutoReplies(json.autoReplies || []);
      setDrips(json.drips || []);
    }
  }, [selectedAccountId]);

  const fetchOptIn = useCallback(async () => {
    const params = new URLSearchParams({ status: optInFilter });
    if (optInSearch.trim()) params.set('search', optInSearch.trim());
    const res = await fetch(`/api/waba/opt-in?${params.toString()}`);
    if (res.ok) {
      const json = await res.json();
      setOptInContacts(json.data || []);
      if (json.summary) setOptInSummary(json.summary);
    }
  }, [optInFilter, optInSearch]);

  const fetchWebhooks = useCallback(async () => {
    const params = new URLSearchParams({ status: webhookStatusFilter });
    if (selectedAccountId) params.set('socialAccountId', selectedAccountId);
    const res = await fetch(`/api/waba/webhooks?${params.toString()}`);
    if (res.ok) {
      const json = await res.json();
      setWebhookLogs(json.data || []);
    }
  }, [selectedAccountId, webhookStatusFilter]);

  const fetchConfig = useCallback(async () => {
    if (!selectedAccountId || selectedAccountId === 'ALL') {
      setConfig(null);
      return;
    }
    const res = await fetch(`/api/waba/config?socialAccountId=${selectedAccountId}`);
    if (res.ok) {
      const json = await res.json();
      if (json.data) {
        setConfig({
          socialAccountId: selectedAccountId,
          qualityRating: json.data.qualityRating || 'GREEN',
          messagingTier: json.data.messagingTier || 'TIER_10K',
          isVerifiedBusiness: Boolean(json.data.isVerifiedBusiness),
          about: json.data.about || '',
          businessCategory: json.data.businessCategory || '',
          website: json.data.website || '',
          email: json.data.email || '',
          address: json.data.address || '',
          businessHours: json.data.businessHours || '',
          webhookUrl: json.data.webhookUrl || '',
          webhookVerifyToken: json.data.webhookVerifyToken || '',
        });
      }
    }
  }, [selectedAccountId]);

  useEffect(() => {
    fetchBroadcasts(1);
  }, [fetchBroadcasts]);

  useEffect(() => {
    fetchTemplates();
  }, [fetchTemplates]);

  useEffect(() => {
    fetchAutomations();
    fetchWebhooks();
    fetchConfig();
  }, [fetchAutomations, fetchWebhooks, fetchConfig]);

  useEffect(() => {
    fetchOptIn();
  }, [fetchOptIn]);

  const handleToggleTemplateStatus = async (tpl: WabaTemplate) => {
    setBusyTemplateId(tpl.id);
    const nextStatus = tpl.status === 'APPROVED' ? 'PENDING' : 'APPROVED';
    try {
      const res = await fetch(`/api/waba/templates/${tpl.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (res.ok) {
        await Promise.all([fetchTemplates(), fetchBroadcasts(pagination.page)]);
      }
    } finally {
      setBusyTemplateId(null);
    }
  };

  const handleDeleteTemplate = async (tpl: WabaTemplate) => {
    if (!window.confirm(`Hapus template "${tpl.name}"? Template akan dihapus dari Meta & CRM.`)) {
      return;
    }
    setBusyTemplateId(tpl.id);
    setSyncTemplateMsg(null);
    try {
      const res = await fetch(`/api/waba/templates/${tpl.id}`, {
        method: 'DELETE',
      });
      const json = await res.json();
      if (res.ok) {
        await Promise.all([fetchTemplates(), fetchBroadcasts(pagination.page)]);
      } else {
        setSyncTemplateMsg({ ok: false, text: json.error || 'Gagal menghapus template.' });
      }
    } finally {
      setBusyTemplateId(null);
    }
  };

  const handleSyncTemplatesFromMeta = async () => {
    setSyncingTemplates(true);
    setSyncTemplateMsg(null);
    try {
      const res = await fetch('/api/waba/templates/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ socialAccountId: selectedAccountId }),
      });
      const json = await res.json();
      if (!res.ok) {
        setSyncTemplateMsg({ ok: false, text: json.error || 'Gagal sinkronisasi template.' });
      } else {
        setSyncTemplateMsg({
          ok: true,
          text: `Berhasil menyinkronkan ${json.syncedCount || 0} template resmi dari Meta.`,
        });
        await Promise.all([fetchTemplates(), fetchBroadcasts(pagination.page)]);
      }
    } catch {
      setSyncTemplateMsg({ ok: false, text: 'Gagal menghubungi server untuk sync template.' });
    } finally {
      setSyncingTemplates(false);
    }
  };

  const handleToggleAutomation = async (kind: 'AUTO_REPLY' | 'DRIP', id: string, current: boolean) => {
    const res = await fetch('/api/waba/automations', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind, id, isActive: !current }),
    });
    if (res.ok) fetchAutomations();
  };

  const handleDeleteAutomation = async (kind: 'AUTO_REPLY' | 'DRIP', id: string) => {
    if (!window.confirm('Hapus aturan otomasi ini?')) return;
    const res = await fetch(`/api/waba/automations?kind=${kind}&id=${id}`, {
      method: 'DELETE',
    });
    if (res.ok) fetchAutomations();
  };

  const handleToggleOptIn = async (contact: OptInContact) => {
    const nextStatus = contact.wabaOptInStatus === 'OPT_IN' ? 'OPT_OUT' : 'OPT_IN';
    const res = await fetch('/api/waba/opt-in', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contactId: contact.id, wabaOptInStatus: nextStatus }),
    });
    if (res.ok) fetchOptIn();
  };

  const handleSimulateWebhook = async () => {
    const targetId =
      selectedAccountId && selectedAccountId !== 'ALL'
        ? selectedAccountId
        : wabaAccounts[0]?.id;
    if (!targetId) return;
    const res = await fetch('/api/waba/webhooks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        socialAccountId: targetId,
        eventType: 'MESSAGE_STATUS',
        status: 'DELIVERED',
        recipientPhone: '+6281288990011',
        payloadSummary: `Simulasi delivery receipt Meta Cloud API (${new Date().toLocaleTimeString('id-ID')})`,
      }),
    });
    if (res.ok) fetchWebhooks();
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!config) return;
    setSavingConfig(true);
    setConfigSavedMsg('');
    try {
      const res = await fetch('/api/waba/config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(config),
      });
      const json = await res.json();
      if (res.ok) {
        setConfigSavedMsg(
          json.metaSynced
            ? 'Profil bisnis berhasil disimpan & disinkronkan ke Meta.'
            : 'Profil bisnis & konfigurasi WABA berhasil disimpan.'
        );
        fetchConfig();
      } else {
        setConfigSavedMsg(json.error || 'Gagal menyimpan profil bisnis.');
      }
    } finally {
      setSavingConfig(false);
    }
  };

  const handleSyncConfigFromMeta = async () => {
    if (!selectedAccountId || selectedAccountId === 'ALL') return;
    setSyncingConfig(true);
    setConfigSavedMsg('');
    try {
      const res = await fetch('/api/waba/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ socialAccountId: selectedAccountId }),
      });
      const json = await res.json();
      if (res.ok) {
        setConfigSavedMsg('Quality Rating, Tier, dan Profil Bisnis berhasil ditarik dari Meta.');
        fetchConfig();
      } else {
        setConfigSavedMsg(json.error || 'Gagal menarik profil dari Meta.');
      }
    } finally {
      setSyncingConfig(false);
    }
  };

  const deliveryRate =
    summary.totalSent > 0
      ? ((summary.totalDelivered / summary.totalSent) * 100).toFixed(1)
      : '0.0';
  const readRate =
    summary.totalDelivered > 0
      ? ((summary.totalRead / summary.totalDelivered) * 100).toFixed(1)
      : '0.0';

  const accountParam =
    selectedAccountId && selectedAccountId !== 'ALL' ? `?accountId=${selectedAccountId}` : '';

  return (
    <div className="space-y-6">
      <PageHeader
        title="WhatsApp Business (WABA)"
        description="Kelola template pesan resmi Meta, broadcast massal, auto-reply, opt-in kontak, dan webhook per akun WABA."
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href={`/waba/automations/new${accountParam}`}
              className="inline-flex items-center gap-2 rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-700 shadow-xs transition hover:bg-zinc-50"
            >
              <Bot className="h-3.5 w-3.5" />
              Buat Otomasi
            </Link>
            <Link
              href={`/waba/templates/new${accountParam}`}
              className="inline-flex items-center gap-2 rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-700 shadow-xs transition hover:bg-zinc-50"
            >
              <Plus className="h-3.5 w-3.5" />
              Buat Template
            </Link>
            <Link
              href={`/waba/broadcasts/new${accountParam}`}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700"
            >
              <Send className="h-3.5 w-3.5" />
              Broadcast Baru
            </Link>
          </div>
        }
      />

      {/* WABA Account Switcher + Health Strip */}
      <div className="rounded-xl border border-zinc-200 bg-white p-4 shadow-2xs space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-semibold text-zinc-900">Akun WhatsApp Business (WABA) Aktif</p>
            <p className="text-[11px] text-zinc-500">
              Template, broadcast, otomasi, dan log webhook dipisahkan per nomor WABA.
            </p>
          </div>
          <div className="w-full sm:w-80">
            <SearchableSelect
              options={[
                ...wabaAccounts.map((acc) => ({
                  value: acc.id,
                  label: `${acc.displayName} (${acc.handle})`,
                })),
                ...(wabaAccounts.length > 1
                  ? [{ value: 'ALL', label: 'Semua Akun WABA (Gabungan)' }]
                  : []),
              ]}
              value={selectedAccountId}
              onChange={(val) => setSelectedAccountId(val)}
              placeholder="Pilih akun WABA..."
            />
          </div>
        </div>

        {config && (
          <div className="flex flex-wrap items-center gap-2 border-t border-zinc-100 pt-3 text-xs">
            <span className="inline-flex items-center gap-1.5 rounded-md border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-[11px] font-medium text-zinc-700">
              <Activity className="h-3.5 w-3.5 text-emerald-600" />
              Quality Rating:
              <strong
                className={
                  config.qualityRating === 'GREEN'
                    ? 'text-emerald-700'
                    : config.qualityRating === 'YELLOW'
                      ? 'text-amber-700'
                      : 'text-rose-700'
                }
              >
                {config.qualityRating}
              </strong>
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-md border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-[11px] font-medium text-zinc-700">
              <Send className="h-3.5 w-3.5 text-indigo-600" />
              Messaging Tier: <strong>{TIER_LABELS[config.messagingTier] || config.messagingTier}</strong>
            </span>
            {config.isVerifiedBusiness && (
              <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
                <BadgeCheck className="h-3.5 w-3.5" />
                Verified Official Business
              </span>
            )}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricTile
          label="Total Pesan Terkirim"
          value={formatNumber(summary.totalSent)}
          subtext={`${summary.activeWabaChannels} nomor WABA aktif`}
          icon={<Send className="h-4 w-4 text-indigo-600" />}
        />
        <MetricTile
          label="Delivery Rate"
          value={`${deliveryRate}%`}
          subtext={`${formatNumber(summary.totalDelivered)} pesan diterima`}
          icon={<CheckCircle2 className="h-4 w-4 text-emerald-600" />}
        />
        <MetricTile
          label="Read Rate"
          value={`${readRate}%`}
          subtext={`${formatNumber(summary.totalRead)} pesan dibaca`}
          icon={<MessageSquareText className="h-4 w-4 text-sky-600" />}
        />
        <MetricTile
          label="Template Disetujui"
          value={`${summary.approvedTemplates} / ${summary.totalTemplates}`}
          subtext="Siap untuk broadcast"
          icon={<FileText className="h-4 w-4 text-amber-600" />}
        />
      </div>

      {/* Tab Switcher */}
      <div className="flex items-center gap-1 overflow-x-auto border-b border-zinc-200">
        {[
          { id: 'broadcasts', label: `Broadcast (${summary.totalBroadcasts})`, icon: Megaphone },
          { id: 'templates', label: `Template (${templates.length})`, icon: FileText },
          { id: 'automations', label: `Auto-Reply & Drip (${autoReplies.length + drips.length})`, icon: Bot },
          { id: 'optin', label: `Opt-in & Kepatuhan (${optInSummary.optInCount})`, icon: ShieldCheck },
          { id: 'webhooks', label: `Webhook & Log (${webhookLogs.length})`, icon: Webhook },
          { id: 'profile', label: 'Profil Bisnis', icon: Building2 },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as WabaTab)}
              className={`inline-flex shrink-0 items-center gap-1.5 border-b-2 px-3.5 py-2.5 text-xs font-semibold transition ${
                active
                  ? 'border-indigo-600 text-indigo-600'
                  : 'border-transparent text-zinc-500 hover:text-zinc-800'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {activeTab === 'broadcasts' && (
        <Panel>
          <PanelHeader
            title="Riwayat & Jadwal Broadcast"
            subtitle="Pantau pengiriman pesan massal WABA ke segmen kontak CRM (otomatis mengecualikan kontak Opt-Out)."
            right={
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
                  <input
                    type="text"
                    value={broadcastSearch}
                    onChange={(e) => setBroadcastSearch(e.target.value)}
                    placeholder="Cari campaign..."
                    className="h-8 rounded-lg border border-zinc-200 bg-white pr-3 pl-8 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <select
                  value={broadcastStatus}
                  onChange={(e) => setBroadcastStatus(e.target.value)}
                  className="h-8 rounded-lg border border-zinc-200 bg-white px-2.5 text-xs text-zinc-700 focus:border-indigo-500 focus:outline-none"
                >
                  <option value="ALL">Semua Status</option>
                  <option value="COMPLETED">Selesai</option>
                  <option value="SCHEDULED">Terjadwal</option>
                  <option value="SENDING">Mengirim</option>
                  <option value="FAILED">Gagal</option>
                </select>
                <button
                  type="button"
                  disabled={broadcasts.length === 0}
                  onClick={() =>
                    downloadCsv(
                      `waba-broadcasts-${new Date().toISOString().slice(0, 10)}.csv`,
                      ['Campaign', 'Template', 'Segmen', 'Target', 'Terkirim', 'Delivered', 'Read', 'Status'],
                      broadcasts.map((b) => [
                        b.name,
                        b.template.name,
                        b.targetSummary,
                        b.totalRecipients,
                        b.sentCount,
                        b.deliveredCount,
                        b.readCount,
                        b.status,
                      ])
                    )
                  }
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 disabled:opacity-50"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export CSV
                </button>
              </div>
            }
          />

          {loading ? (
            <div className="p-4">
              <TableSkeleton rows={5} />
            </div>
          ) : broadcasts.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-14 text-center">
              <Megaphone className="mb-2 h-8 w-8 text-zinc-300" />
              <p className="text-sm font-medium text-zinc-800">Belum ada campaign broadcast</p>
              <Link
                href={`/waba/broadcasts/new${accountParam}`}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                <Plus className="h-3.5 w-3.5" />
                Buat Broadcast Pertama
              </Link>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-y border-zinc-200 bg-zinc-50/70 text-[11px] font-semibold tracking-wider text-zinc-500 uppercase">
                    <tr>
                      <th className="px-4 py-3">Campaign</th>
                      <th className="px-4 py-3">Template</th>
                      <th className="px-4 py-3">Target Segmen</th>
                      <th className="px-4 py-3 text-right">Terkirim</th>
                      <th className="px-4 py-3 text-right">Delivered / Read</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Waktu</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {broadcasts.map((item) => {
                      const st = BROADCAST_STATUS_MAP[item.status] || {
                        label: item.status,
                        tone: 'neutral' as const,
                      };
                      return (
                        <tr key={item.id} className="hover:bg-zinc-50/70">
                          <td className="px-4 py-3">
                            <div className="font-semibold text-zinc-900">{item.name}</div>
                            <div className="text-[11px] text-zinc-500">
                              Oleh {item.createdBy?.name || 'System'}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <code className="rounded bg-zinc-100 px-1.5 py-0.5 text-[11px] font-medium text-zinc-800">
                              {item.template.name}
                            </code>
                            <div className="mt-0.5 text-[11px] text-zinc-500">
                              {item.template.category} · {item.template.language.toUpperCase()}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-zinc-700">{item.targetSummary}</td>
                          <td className="px-4 py-3 text-right font-medium text-zinc-900 tabular-nums">
                            {formatNumber(item.sentCount)} / {formatNumber(item.totalRecipients)}
                          </td>
                          <td className="px-4 py-3 text-right tabular-nums">
                            <div className="text-zinc-900">{formatNumber(item.deliveredCount)} deliv</div>
                            <div className="text-[11px] text-emerald-600">
                              {formatNumber(item.readCount)} read
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <StatusBadge label={st.label} tone={st.tone} />
                          </td>
                          <td className="px-4 py-3 text-zinc-500 tabular-nums">
                            {item.sentAt
                              ? formatDateShort(item.sentAt)
                              : item.scheduledAt
                                ? `Jadwal: ${formatDateShort(item.scheduledAt)}`
                                : formatDateShort(item.createdAt)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div className="border-t border-zinc-200 px-4 py-3">
                <EnterprisePagination
                  meta={pagination}
                  onPageChange={(nextPage) => fetchBroadcasts(nextPage)}
                  onPageSizeChange={(nextSize) => fetchBroadcasts(1, nextSize)}
                />
              </div>
            </>
          )}
        </Panel>
      )}

      {activeTab === 'templates' && (
        <Panel>
          <PanelHeader
            title="Direktori Template WABA"
            subtitle="Template pesan terstruktur sesuai standar Meta WhatsApp Business API."
            right={
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
                  <input
                    type="text"
                    value={templateSearch}
                    onChange={(e) => setTemplateSearch(e.target.value)}
                    placeholder="Cari nama / isi template..."
                    className="h-8 rounded-lg border border-zinc-200 bg-white pr-3 pl-8 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <select
                  value={templateCategory}
                  onChange={(e) => setTemplateCategory(e.target.value)}
                  className="h-8 rounded-lg border border-zinc-200 bg-white px-2.5 text-xs text-zinc-700 focus:border-indigo-500 focus:outline-none"
                >
                  <option value="ALL">Semua Kategori</option>
                  <option value="MARKETING">MARKETING</option>
                  <option value="UTILITY">UTILITY</option>
                  <option value="AUTHENTICATION">AUTHENTICATION</option>
                </select>
                <select
                  value={templateStatus}
                  onChange={(e) => setTemplateStatus(e.target.value)}
                  className="h-8 rounded-lg border border-zinc-200 bg-white px-2.5 text-xs text-zinc-700 focus:border-indigo-500 focus:outline-none"
                >
                  <option value="ALL">Semua Status</option>
                  <option value="APPROVED">APPROVED</option>
                  <option value="PENDING">PENDING</option>
                  <option value="REJECTED">REJECTED</option>
                </select>
                <button
                  type="button"
                  disabled={syncingTemplates}
                  onClick={handleSyncTemplatesFromMeta}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 disabled:opacity-50 cursor-pointer"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${syncingTemplates ? 'animate-spin' : ''}`} />
                  {syncingTemplates ? 'Syncing...' : 'Sync dari Meta'}
                </button>
              </div>
            }
          />

          {syncTemplateMsg && (
            <div
              className={`mx-5 mt-4 rounded-lg border px-3.5 py-2.5 text-xs font-medium ${
                syncTemplateMsg.ok
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                  : 'border-rose-200 bg-rose-50 text-rose-700'
              }`}
            >
              {syncTemplateMsg.text}
            </div>
          )}

          {templates.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-14 text-center">
              <FileText className="mb-2 h-8 w-8 text-zinc-300" />
              <p className="text-sm font-medium text-zinc-800">Tidak ada template ditemukan</p>
              <Link
                href={`/waba/templates/new${accountParam}`}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                <Plus className="h-3.5 w-3.5" />
                Buat Template Baru
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 p-5 md:grid-cols-2 lg:grid-cols-3">
              {templates.map((tpl) => {
                const st = TEMPLATE_STATUS_MAP[tpl.status] || {
                  label: tpl.status,
                  tone: 'neutral' as const,
                };
                return (
                  <div
                    key={tpl.id}
                    className="flex flex-col justify-between rounded-xl border border-zinc-200 bg-white p-4 shadow-2xs transition hover:border-zinc-300"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <code className="text-xs font-semibold text-zinc-900">{tpl.name}</code>
                          <div className="mt-1 flex items-center gap-1.5 text-[11px] text-zinc-500">
                            <span className="rounded bg-zinc-100 px-1.5 py-0.5 font-medium text-zinc-700">
                              {tpl.category}
                            </span>
                            <span>·</span>
                            <span>{tpl.language.toUpperCase()}</span>
                            <span>·</span>
                            <span>{tpl._count?.broadcasts || 0}x dipakai</span>
                          </div>
                        </div>
                        <StatusBadge label={st.label} tone={st.tone} />
                      </div>

                      <div className="mt-3 rounded-lg border border-zinc-200/80 bg-[#EFEAE2]/60 p-3 text-xs text-zinc-800">
                        {tpl.headerText && (
                          <div className="mb-1 font-semibold text-zinc-900">{tpl.headerText}</div>
                        )}
                        <p className="whitespace-pre-line leading-relaxed text-zinc-700">
                          {tpl.bodyText}
                        </p>
                        {tpl.footerText && (
                          <div className="mt-2 text-[11px] text-zinc-500">{tpl.footerText}</div>
                        )}
                        {tpl.buttonLabel && (
                          <div className="mt-2.5 border-t border-zinc-200/80 pt-2 text-center text-[11px] font-semibold text-indigo-600">
                            {tpl.buttonLabel}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-zinc-100 pt-3">
                      <button
                        type="button"
                        disabled={busyTemplateId === tpl.id}
                        onClick={() => handleToggleTemplateStatus(tpl)}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-zinc-600 hover:text-indigo-600 disabled:opacity-50"
                      >
                        {tpl.status === 'APPROVED' ? (
                          <>
                            <Clock className="h-3.5 w-3.5" />
                            Set Pending
                          </>
                        ) : (
                          <>
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                            Approve Template
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        disabled={busyTemplateId === tpl.id}
                        onClick={() => handleDeleteTemplate(tpl)}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-rose-600 hover:text-rose-700 disabled:opacity-50"
                      >
                        {busyTemplateId === tpl.id ? (
                          <XCircle className="h-3.5 w-3.5 animate-pulse" />
                        ) : (
                          <Trash2 className="h-3.5 w-3.5" />
                        )}
                        Hapus
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Panel>
      )}

      {activeTab === 'automations' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Panel>
            <PanelHeader
              title="Aturan Auto-Reply"
              subtitle="Balasan instan untuk pesan pertama, keyword, atau di luar jam kerja."
              right={
                <Link
                  href={`/waba/automations/new${accountParam}`}
                  className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-indigo-700"
                >
                  <Plus className="h-3 w-3" />
                  Tambah
                </Link>
              }
            />
            <div className="divide-y divide-zinc-100">
              {autoReplies.length === 0 ? (
                <div className="py-10 text-center text-xs text-zinc-500">
                  Belum ada aturan auto-reply untuk akun WABA ini.
                </div>
              ) : (
                autoReplies.map((rule) => (
                  <div key={rule.id} className="flex items-start justify-between gap-3 p-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-zinc-900">{rule.name}</span>
                        <StatusBadge
                          label={rule.triggerType}
                          tone={rule.triggerType === 'KEYWORD' ? 'info' : 'neutral'}
                        />
                      </div>
                      {rule.keywords && (
                        <p className="text-[11px] text-zinc-500">
                          Keywords: <code className="text-zinc-700">{rule.keywords}</code>
                        </p>
                      )}
                      {rule.replyText && (
                        <p className="text-xs text-zinc-600 line-clamp-2">{rule.replyText}</p>
                      )}
                      <p className="text-[11px] text-zinc-400 tabular-nums">
                        Terpicu {formatNumber(rule.hitCount)}x
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleToggleAutomation('AUTO_REPLY', rule.id, rule.isActive)}
                        className={`rounded-md px-2.5 py-1 text-[11px] font-semibold ${
                          rule.isActive
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-zinc-100 text-zinc-600'
                        }`}
                      >
                        {rule.isActive ? 'Aktif' : 'Nonaktif'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteAutomation('AUTO_REPLY', rule.id)}
                        className="text-zinc-400 hover:text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </Panel>

          <Panel>
            <PanelHeader
              title="Drip Follow-up Sequences"
              subtitle="Kirim template WABA otomatis berdasarkan event CRM."
              right={
                <Link
                  href={`/waba/automations/new${accountParam}`}
                  className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-zinc-700 hover:bg-zinc-50"
                >
                  <Workflow className="h-3 w-3" />
                  Buat Sequence
                </Link>
              }
            />
            <div className="divide-y divide-zinc-100">
              {drips.length === 0 ? (
                <div className="py-10 text-center text-xs text-zinc-500">
                  Belum ada drip sequence untuk akun WABA ini.
                </div>
              ) : (
                drips.map((seq) => (
                  <div key={seq.id} className="flex items-start justify-between gap-3 p-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-zinc-900">{seq.name}</span>
                        <StatusBadge label={seq.triggerEvent} tone="info" />
                      </div>
                      <p className="text-[11px] text-zinc-500">
                        Delay: <strong>{seq.delayHours} jam</strong> · Enrolled:{' '}
                        <span className="tabular-nums">{formatNumber(seq.enrolledCount)}</span> · Terkirim:{' '}
                        <span className="tabular-nums">{formatNumber(seq.sentCount)}</span>
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleToggleAutomation('DRIP', seq.id, seq.isActive)}
                        className={`rounded-md px-2.5 py-1 text-[11px] font-semibold ${
                          seq.isActive
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-zinc-100 text-zinc-600'
                        }`}
                      >
                        {seq.isActive ? 'Aktif' : 'Nonaktif'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteAutomation('DRIP', seq.id)}
                        className="text-zinc-400 hover:text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </Panel>
        </div>
      )}

      {activeTab === 'optin' && (
        <Panel>
          <PanelHeader
            title="Opt-in & Kepatuhan Kontak WABA"
            subtitle={`Opt-In: ${optInSummary.optInCount} kontak · Opt-Out: ${optInSummary.optOutCount} kontak (dikecualikan otomatis dari broadcast).`}
            right={
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
                  <input
                    type="text"
                    value={optInSearch}
                    onChange={(e) => setOptInSearch(e.target.value)}
                    placeholder="Cari nama / nomor WA..."
                    className="h-8 rounded-lg border border-zinc-200 bg-white pr-3 pl-8 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <select
                  value={optInFilter}
                  onChange={(e) => setOptInFilter(e.target.value)}
                  className="h-8 rounded-lg border border-zinc-200 bg-white px-2.5 text-xs text-zinc-700 focus:border-indigo-500 focus:outline-none"
                >
                  <option value="ALL">Semua Consent</option>
                  <option value="OPT_IN">OPT_IN</option>
                  <option value="OPT_OUT">OPT_OUT</option>
                </select>
              </div>
            }
          />
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-y border-zinc-200 bg-zinc-50/70 text-[11px] font-semibold tracking-wider text-zinc-500 uppercase">
                <tr>
                  <th className="px-4 py-3">Kontak</th>
                  <th className="px-4 py-3">Nomor WhatsApp</th>
                  <th className="px-4 py-3">Stage CRM</th>
                  <th className="px-4 py-3">Status Consent</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {optInContacts.map((c) => (
                  <tr key={c.id} className="hover:bg-zinc-50/70">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-zinc-900">{c.name}</div>
                      {c.company && <div className="text-[11px] text-zinc-500">{c.company}</div>}
                    </td>
                    <td className="px-4 py-3 font-mono text-zinc-700">{c.phone}</td>
                    <td className="px-4 py-3 text-zinc-600">{c.status}</td>
                    <td className="px-4 py-3">
                      <StatusBadge
                        label={c.wabaOptInStatus === 'OPT_IN' ? 'OPT-IN' : 'OPT-OUT'}
                        tone={c.wabaOptInStatus === 'OPT_IN' ? 'success' : 'danger'}
                      />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleToggleOptIn(c)}
                        className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-zinc-700 hover:bg-zinc-50"
                      >
                        {c.wabaOptInStatus === 'OPT_IN' ? 'Tandai Opt-Out' : 'Aktifkan Opt-In'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      {activeTab === 'webhooks' && (
        <Panel>
          <PanelHeader
            title="Webhook & Delivery Error Logs"
            subtitle="Pantau event real-time dari Meta Cloud API beserta kode error pengiriman."
            right={
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={webhookStatusFilter}
                  onChange={(e) => setWebhookStatusFilter(e.target.value)}
                  className="h-8 rounded-lg border border-zinc-200 bg-white px-2.5 text-xs text-zinc-700 focus:border-indigo-500 focus:outline-none"
                >
                  <option value="ALL">Semua Event</option>
                  <option value="DELIVERED">DELIVERED</option>
                  <option value="READ">READ</option>
                  <option value="RECEIVED">RECEIVED</option>
                  <option value="FAILED">FAILED</option>
                </select>
                <button
                  type="button"
                  onClick={handleSimulateWebhook}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-indigo-600 px-3 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  <Webhook className="h-3.5 w-3.5" />
                  Simulasikan Webhook
                </button>
              </div>
            }
          />
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-y border-zinc-200 bg-zinc-50/70 text-[11px] font-semibold tracking-wider text-zinc-500 uppercase">
                <tr>
                  <th className="px-4 py-3">Event</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Nomor Tujuan</th>
                  <th className="px-4 py-3">Ringkasan Payload / Error</th>
                  <th className="px-4 py-3">Waktu</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {webhookLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-zinc-50/70">
                    <td className="px-4 py-3 font-medium text-zinc-800">{log.eventType}</td>
                    <td className="px-4 py-3">
                      <StatusBadge
                        label={log.status}
                        tone={
                          log.status === 'FAILED'
                            ? 'danger'
                            : log.status === 'READ' || log.status === 'DELIVERED'
                              ? 'success'
                              : 'info'
                        }
                      />
                    </td>
                    <td className="px-4 py-3 font-mono text-zinc-700">{log.recipientPhone || '-'}</td>
                    <td className="px-4 py-3">
                      <div className="text-zinc-800">{log.payloadSummary}</div>
                      {log.errorCode && (
                        <div className="mt-0.5 text-[11px] font-medium text-rose-600">
                          Error {log.errorCode}: {log.errorMessage}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-zinc-500 tabular-nums">
                      {formatDateShort(log.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      {activeTab === 'profile' && (
        <Panel>
          <PanelHeader
            title="Profil Bisnis, Quality Rating & Konfigurasi Webhook"
            subtitle="Kelola informasi resmi WhatsApp Business Profile untuk akun WABA yang dipilih."
            right={
              selectedAccountId &&
              selectedAccountId !== 'ALL' && (
                <button
                  type="button"
                  disabled={syncingConfig}
                  onClick={handleSyncConfigFromMeta}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 disabled:opacity-50 cursor-pointer"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${syncingConfig ? 'animate-spin' : ''}`} />
                  {syncingConfig ? 'Syncing...' : 'Sync dari Meta'}
                </button>
              )
            }
          />
          {!config ? (
            <div className="p-8 text-center text-xs text-zinc-500">
              Pilih akun WABA spesifik pada dropdown di atas untuk mengedit profil bisnisnya.
            </div>
          ) : (
            <form onSubmit={handleSaveConfig} className="space-y-4 p-5">
              {configSavedMsg && (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-700">
                  {configSavedMsg}
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-zinc-700">
                    Quality Rating Meta
                  </label>
                  <select
                    value={config.qualityRating}
                    onChange={(e) => setConfig({ ...config, qualityRating: e.target.value })}
                    className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-xs text-zinc-800 focus:border-indigo-500 focus:outline-none"
                  >
                    <option value="GREEN">GREEN (High Quality)</option>
                    <option value="YELLOW">YELLOW (Medium Quality)</option>
                    <option value="RED">RED (Low Quality)</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-zinc-700">
                    Messaging Limit Tier
                  </label>
                  <select
                    value={config.messagingTier}
                    onChange={(e) => setConfig({ ...config, messagingTier: e.target.value })}
                    className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-xs text-zinc-800 focus:border-indigo-500 focus:outline-none"
                  >
                    <option value="TIER_1K">1.000 pesan / 24 jam</option>
                    <option value="TIER_10K">10.000 pesan / 24 jam</option>
                    <option value="TIER_100K">100.000 pesan / 24 jam</option>
                    <option value="UNLIMITED">Unlimited / 24 jam</option>
                  </select>
                </div>

                <div className="flex items-end pb-2">
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-zinc-700">
                    <input
                      type="checkbox"
                      checked={config.isVerifiedBusiness}
                      onChange={(e) =>
                        setConfig({ ...config, isVerifiedBusiness: e.target.checked })
                      }
                      className="h-4 w-4 rounded border-zinc-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    Official Verified Business (Centang Hijau)
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-zinc-700">
                    Deskripsi Singkat (About)
                  </label>
                  <input
                    type="text"
                    value={config.about}
                    onChange={(e) => setConfig({ ...config, about: e.target.value })}
                    className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-xs text-zinc-900 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-zinc-700">
                    Kategori Bisnis
                  </label>
                  <input
                    type="text"
                    value={config.businessCategory}
                    onChange={(e) => setConfig({ ...config, businessCategory: e.target.value })}
                    className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-xs text-zinc-900 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-zinc-700">Website</label>
                  <input
                    type="text"
                    value={config.website}
                    onChange={(e) => setConfig({ ...config, website: e.target.value })}
                    className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-xs text-zinc-900 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-zinc-700">Email</label>
                  <input
                    type="email"
                    value={config.email}
                    onChange={(e) => setConfig({ ...config, email: e.target.value })}
                    className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-xs text-zinc-900 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-zinc-700">
                    Jam Operasional
                  </label>
                  <input
                    type="text"
                    value={config.businessHours}
                    onChange={(e) => setConfig({ ...config, businessHours: e.target.value })}
                    className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-xs text-zinc-900 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-zinc-700">Alamat</label>
                  <input
                    type="text"
                    value={config.address}
                    onChange={(e) => setConfig({ ...config, address: e.target.value })}
                    className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-xs text-zinc-900 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-zinc-700">
                    Webhook Callback URL
                  </label>
                  <input
                    type="text"
                    value={config.webhookUrl}
                    onChange={(e) => setConfig({ ...config, webhookUrl: e.target.value })}
                    className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 font-mono text-xs text-zinc-900 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-zinc-700">
                    Webhook Verify Token
                  </label>
                  <input
                    type="text"
                    value={config.webhookVerifyToken}
                    onChange={(e) => setConfig({ ...config, webhookVerifyToken: e.target.value })}
                    className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 font-mono text-xs text-zinc-900 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex justify-end border-t border-zinc-100 pt-4">
                <button
                  type="submit"
                  disabled={savingConfig}
                  className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  {savingConfig ? 'Menyimpan...' : 'Simpan Profil Bisnis'}
                </button>
              </div>
            </form>
          )}
        </Panel>
      )}
    </div>
  );
}
