'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import Link from 'next/link';
import {
  Search,
  Send,
  Plus,
  CheckCircle2,
  RotateCcw,
  StickyNote,
  MessageSquare,
  Building2,
  Mail,
  Phone,
  ArrowUpRight,
  Inbox as InboxIcon,
  RefreshCw,
  Zap,
  Image as ImageIcon,
  Video,
  Mic,
  FileText,
  Download,
  X,
  Smile,
  Clock,
  ShieldAlert,
  Check,
  CheckCheck,
  AlertCircle,
} from 'lucide-react';
import { formatIDR } from '@/lib/format';
import { PageHeader, StatusBadge } from '@/components/ui/EnterprisePrimitives';
import { SearchableSelect } from '@/components/ui/SearchableSelect';
import { extractTemplateVariables, interpolateTemplateText } from '@/lib/waba/template-vars';

interface ConversationSummary {
  id: string;
  ticketNumber?: string | null;
  channel: string;
  status: 'OPEN' | 'SNOOZED' | 'RESOLVED';
  unreadCount: number;
  lastMessagePreview: string | null;
  lastMessageAt: string;
  contact: {
    id: string;
    name: string;
    company: string | null;
    status: string;
    avatarUrl?: string | null;
  };
  socialAccount?: {
    id: string;
    displayName: string;
    handle: string;
    platform: string;
  } | null;
  assignee: { id: string; name: string; avatarUrl?: string | null } | null;
  _count: { messages: number };
}

interface MessageItem {
  id: string;
  direction: 'INBOUND' | 'OUTBOUND';
  body: string;
  mediaUrl: string | null;
  mediaType: string | null;
  fileName: string | null;
  fileSize: number | null;
  senderName: string;
  sender?: { id: string; name: string; avatarUrl?: string | null } | null;
  isInternalNote: boolean;
  deliveryStatus?: string;
  deliveryError?: string | null;
  createdAt: string;
}

interface PendingAttachment {
  mediaUrl: string;
  mediaType: 'IMAGE' | 'VIDEO' | 'AUDIO' | 'DOCUMENT';
  fileName: string;
  fileSize: number;
}

function UserAvatar({
  name,
  avatarUrl,
  size = 'md',
  tone = 'zinc',
}: {
  name: string;
  avatarUrl?: string | null;
  size?: 'sm' | 'md' | 'lg';
  tone?: 'zinc' | 'indigo';
}) {
  const sizeClass =
    size === 'sm' ? 'w-6 h-6 text-[10px]' : size === 'lg' ? 'w-9 h-9 text-xs' : 'w-8 h-8 text-[11px]';
  const toneClass =
    tone === 'indigo'
      ? 'bg-indigo-100 text-indigo-700 border-indigo-200'
      : 'bg-zinc-100 text-zinc-700 border-zinc-200';
  const initials = (name || '?')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  if (avatarUrl) {
    return (
      /* eslint-disable-next-line @next/next/no-img-element */
      <img
        src={avatarUrl}
        alt={name}
        className={`${sizeClass} rounded-full object-cover border border-zinc-200 shrink-0`}
      />
    );
  }

  return (
    <span
      className={`${sizeClass} ${toneClass} rounded-full border font-semibold inline-flex items-center justify-center shrink-0`}
    >
      {initials || '?'}
    </span>
  );
}

function formatFileSize(bytes?: number | null): string {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

interface ConversationDetail {
  id: string;
  ticketNumber?: string | null;
  channel: string;
  status: 'OPEN' | 'SNOOZED' | 'RESOLVED';
  assigneeId: string | null;
  contact: {
    id: string;
    name: string;
    email: string | null;
    phone: string | null;
    company: string | null;
    avatarUrl?: string | null;
    status: string;
    source: string;
    wabaOptInStatus?: string;
    tags: { tag: { id: string; name: string; color: string } }[];
    deals: { id: string; title: string; value: number; stage: string }[];
  };
  socialAccount?: {
    id: string;
    displayName: string;
    handle: string;
    platform: string;
  } | null;
  assignee: { id: string; name: string } | null;
  messages: MessageItem[];
}

interface TeamOption {
  id: string;
  name: string;
}

const CHANNELS = ['WHATSAPP', 'INSTAGRAM', 'TIKTOK', 'FACEBOOK', 'THREADS', 'X', 'YOUTUBE'];

const CANNED_RESPONSES = [
  {
    label: 'Sapaan & Pricelist',
    text: 'Halo! Terima kasih telah menghubungi kami. Berikut informasi paket layanan kami — apakah ada kebutuhan spesifik untuk tim Anda?',
  },
  {
    label: 'Jadwalkan Demo',
    text: 'Tentu, kami dapat jadwalkan sesi demo 20 menit bersama tim produk. Apakah Anda tersedia besok pukul 10:00 atau 14:00 WIB?',
  },
  {
    label: 'Follow-up Proposal',
    text: 'Halo, kami ingin menindaklanjuti proposal yang telah kami kirimkan. Apakah ada pertanyaan terkait scope atau estimasi implementasinya?',
  },
];

const EMOJI_GROUPS = [
  {
    label: 'Ekspresi & Sapaan',
    emojis: ['👋', '😊', '🙏', '👍', '🎉', '❤️', '😄', '🤝', '✨', '🔥'],
  },
  {
    label: 'Bisnis & Support',
    emojis: ['✅', '📄', '📊', '💼', '📅', '⏰', '💡', '📞', '💬', '🚀'],
  },
];

export default function InboxPage() {
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<ConversationDetail | null>(null);
  const [team, setTeam] = useState<TeamOption[]>([]);

  const [inboxMode, setInboxMode] = useState<'WHATSAPP_WEB' | 'TICKET'>('WHATSAPP_WEB');
  const [statusFilter, setStatusFilter] = useState<'OPEN' | 'RESOLVED' | 'ALL'>('ALL');
  const [channelFilter, setChannelFilter] = useState('');
  const [socialAccountFilter, setSocialAccountFilter] = useState('');
  const [channelAccounts, setChannelAccounts] = useState<
    { id: string; displayName: string; handle: string; platform: string }[]
  >([]);
  const [search, setSearch] = useState('');

  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [totalConversations, setTotalConversations] = useState(0);

  const [composerMode, setComposerMode] = useState<'REPLY' | 'NOTE'>('REPLY');
  const [messageText, setMessageText] = useState('');
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [attachment, setAttachment] = useState<PendingAttachment | null>(null);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [sending, setSending] = useState(false);
  const [wabaTemplates, setWabaTemplates] = useState<
    { id: string; name: string; category: string; headerFormat?: string; headerText: string | null; bodyText: string; footerText: string | null }[]
  >([]);
  const [selectedWabaTplId, setSelectedWabaTplId] = useState('');
  const [templateVariables, setTemplateVariables] = useState<Record<string, string>>({});
  const [allTags, setAllTags] = useState<{ id: string; name: string; color: string }[]>([]);
  const [newTagName, setNewTagName] = useState('');
  const [savingTag, setSavingTag] = useState(false);

  useEffect(() => {
    fetch('/api/waba/templates?status=APPROVED')
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (json?.data) setWabaTemplates(json.data);
      })
      .catch(() => {});
    fetch('/api/crm/tags')
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (json?.tags) setAllTags(json.tags);
      })
      .catch(() => {});
  }, []);

  async function updateContactTags(nextTagIds: string[]) {
    if (!detail) return;
    setSavingTag(true);
    try {
      const res = await fetch(`/api/crm/contacts/${detail.contact.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tagIds: nextTagIds }),
      });
      if (res.ok) {
        await loadDetail(detail.id);
      }
    } finally {
      setSavingTag(false);
    }
  }

  async function handleCreateAndAttachTag(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = newTagName.trim();
    if (!trimmed || !detail) return;
    setSavingTag(true);
    try {
      const res = await fetch('/api/crm/tags', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: trimmed, color: '#4f46e5' }),
      });
      if (res.ok) {
        const json = await res.json();
        const created = json.tag as { id: string; name: string; color: string };
        setAllTags((prev) =>
          prev.some((t) => t.id === created.id) ? prev : [...prev, created]
        );
        setNewTagName('');
        const currentIds = detail.contact.tags.map((t) => t.tag.id);
        if (!currentIds.includes(created.id)) {
          await updateContactTags([...currentIds, created.id]);
        }
      }
    } finally {
      setSavingTag(false);
    }
  }

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const loadMoreRef = useRef<HTMLDivElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);
  const docInputRef = useRef<HTMLInputElement>(null);

  const loadConversations = useCallback(async (targetPage = 1, append = false) => {
    if (append) setLoadingMore(true);
    const params = new URLSearchParams();
    params.set('status', statusFilter);
    if (channelFilter) params.set('channel', channelFilter);
    if (socialAccountFilter) params.set('socialAccountId', socialAccountFilter);
    if (search.trim()) params.set('search', search.trim());
    params.set('page', String(targetPage));
    params.set('pageSize', '20');

    const res = await fetch(`/api/inbox/conversations?${params.toString()}`);
    if (res.ok) {
      const data = await res.json();
      if (data.accounts) setChannelAccounts(data.accounts);
      const incoming: ConversationSummary[] = data.conversations || [];
      setConversations((prev) => {
        if (!append) return incoming;
        const existingIds = new Set(prev.map((c) => c.id));
        return [...prev, ...incoming.filter((c) => !existingIds.has(c.id))];
      });
      setPage(targetPage);
      setHasMore(Boolean(data.meta?.hasMore));
      setTotalConversations(data.meta?.total ?? incoming.length);
      if (!append && !selectedId && incoming.length > 0) {
        setSelectedId(incoming[0].id);
      }
    }
    if (append) setLoadingMore(false);
  }, [statusFilter, channelFilter, socialAccountFilter, search, selectedId]);

  const loadDetail = useCallback(async (convId: string) => {
    const res = await fetch(`/api/inbox/conversations/${convId}`);
    if (res.ok) {
      const data = await res.json();
      setDetail(data.conversation);
      setConversations((prev) =>
        prev.map((c) => (c.id === convId ? { ...c, unreadCount: 0 } : c))
      );
    }
  }, []);

  useEffect(() => {
    loadConversations(1, false);
  }, [loadConversations]);

  // Infinite scroll observer for conversation sidebar
  useEffect(() => {
    const el = loadMoreRef.current;
    if (!el || !hasMore || loadingMore) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          loadConversations(page + 1, true);
        }
      },
      { threshold: 0.1 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [hasMore, loadingMore, page, loadConversations]);

  useEffect(() => {
    if (selectedId) {
      loadDetail(selectedId);
    } else {
      setDetail(null);
    }
  }, [selectedId, loadDetail]);

  useEffect(() => {
    fetch('/api/admin/users').then(async (uRes) => {
      if (uRes.ok) {
        const uData = await uRes.json();
        setTeam(uData.users || []);
      }
    });
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [detail?.messages.length]);

  const WABA_LIMITS: Record<'IMAGE' | 'VIDEO' | 'AUDIO' | 'DOCUMENT', { maxMb: number; label: string }> = {
    IMAGE: { maxMb: 5, label: 'Image' },
    VIDEO: { maxMb: 16, label: 'Video' },
    AUDIO: { maxMb: 16, label: 'Audio' },
    DOCUMENT: { maxMb: 100, label: 'Document' },
  };

  async function handleFileSelect(
    e: React.ChangeEvent<HTMLInputElement>,
    expectedType: 'IMAGE' | 'VIDEO' | 'AUDIO' | 'DOCUMENT'
  ) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploadError('');
    const limit = WABA_LIMITS[expectedType];
    if (file.size > limit.maxMb * 1024 * 1024) {
      setUploadError(
        `Ukuran ${limit.label} melebihi batas WhatsApp Business WABA (maks ${limit.maxMb} MB).`
      );
      return;
    }

    setUploadingFile(true);
    const fd = new FormData();
    fd.append('file', file);
    fd.append('expectedType', expectedType);
    const res = await fetch('/api/inbox/upload', { method: 'POST', body: fd });
    const data = await res.json();
    setUploadingFile(false);
    if (!res.ok) {
      setUploadError(data.error || 'Gagal mengunggah file');
      return;
    }
    setAttachment(data);
  }

  async function handleSendMessage(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedId || (!messageText.trim() && !attachment)) return;
    setSending(true);

    const payload =
      composerMode === 'NOTE'
        ? { body: messageText, direction: 'OUTBOUND', isInternalNote: true, ...attachment }
        : {
            body: messageText,
            direction: 'OUTBOUND',
            isInternalNote: false,
            wabaTemplateId: selectedWabaTplId || null,
            templateVariables: selectedWabaTplId ? templateVariables : undefined,
            ...attachment,
          };

    const res = await fetch(`/api/inbox/conversations/${selectedId}/messages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (res.ok) {
      setMessageText('');
      setSelectedWabaTplId('');
      setTemplateVariables({});
      setAttachment(null);
      await Promise.all([loadDetail(selectedId), loadConversations(1, false)]);
    }
    setSending(false);
  }

  async function handleStatusToggle() {
    if (!detail) return;
    const nextStatus = detail.status === 'RESOLVED' ? 'OPEN' : 'RESOLVED';
    await fetch(`/api/inbox/conversations/${detail.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: nextStatus }),
    });
    await Promise.all([loadDetail(detail.id), loadConversations()]);
  }

  async function handleAssigneeChange(assigneeId: string) {
    if (!detail) return;
    await fetch(`/api/inbox/conversations/${detail.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ assigneeId: assigneeId || null }),
    });
    await Promise.all([loadDetail(detail.id), loadConversations()]);
  }

  const totalUnread = conversations.reduce((s, c) => s + c.unreadCount, 0);

  return (
    <div className="space-y-4">
      <PageHeader
        title="Omnichannel Inbox"
        description={`Antrean pesan pelanggan lintas WhatsApp, Instagram, TikTok, Facebook, Threads, & X · ${totalUnread} belum dibaca`}
        actions={
          <>
            <button
              type="button"
              onClick={() => loadConversations()}
              className="h-8 px-3 rounded-md bg-white border border-zinc-200 hover:border-zinc-300 text-xs font-medium text-zinc-700 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Refresh
            </button>
            <Link
              href="/inbox/new"
              className="h-8 px-3 rounded-md bg-indigo-600 hover:bg-indigo-700 text-xs font-medium text-white inline-flex items-center gap-1.5 transition"
            >
              <Plus className="w-3.5 h-3.5" />
              Percakapan Baru
            </Link>
          </>
        }
      />

      {/* 3-Pane Enterprise Inbox Shell */}
      <div className="bg-white border border-zinc-200 rounded-lg overflow-hidden grid grid-cols-1 lg:grid-cols-12 h-[calc(100vh-190px)] min-h-[560px]">
        {/* Left Pane: Conversation Queue */}
        <div className="lg:col-span-3 border-b lg:border-b-0 lg:border-r border-zinc-200 flex flex-col min-h-0">
          <div className="p-3 border-b border-zinc-200 space-y-2.5">
            {/* Dual View Mode Switcher: WhatsApp Web vs Ticket */}
            <div className="flex bg-zinc-100 border border-zinc-200 rounded-md p-0.5">
              <button
                type="button"
                onClick={() => {
                  setInboxMode('WHATSAPP_WEB');
                  setStatusFilter('ALL');
                }}
                className={`flex-1 h-7 text-[11px] font-semibold rounded transition cursor-pointer ${
                  inboxMode === 'WHATSAPP_WEB'
                    ? 'bg-indigo-600 text-white shadow-2xs'
                    : 'text-zinc-600 hover:text-zinc-900'
                }`}
              >
                WhatsApp Web
              </button>
              <button
                type="button"
                onClick={() => {
                  setInboxMode('TICKET');
                  if (statusFilter === 'ALL') setStatusFilter('OPEN');
                }}
                className={`flex-1 h-7 text-[11px] font-semibold rounded transition cursor-pointer ${
                  inboxMode === 'TICKET'
                    ? 'bg-indigo-600 text-white shadow-2xs'
                    : 'text-zinc-600 hover:text-zinc-900'
                }`}
              >
                Mode Ticket
              </button>
            </div>

            {inboxMode === 'TICKET' && (
              <div className="flex bg-zinc-100 border border-zinc-200 rounded-md p-0.5">
                {(['OPEN', 'RESOLVED', 'ALL'] as const).map((tab) => (
                  <button
                    key={tab}
                    onClick={() => setStatusFilter(tab)}
                    className={`flex-1 h-7 text-[11px] font-medium rounded transition cursor-pointer ${
                      statusFilter === tab ? 'bg-white text-zinc-950 shadow-2xs' : 'text-zinc-500 hover:text-zinc-900'
                    }`}
                  >
                    {tab === 'OPEN' ? 'Open' : tab === 'RESOLVED' ? 'Resolved' : 'All'}
                  </button>
                ))}
              </div>
            )}

            <div className="flex gap-1.5">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-2" />
                <input
                  type="text"
                  placeholder="Cari pesan / #TCK..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full h-7 bg-zinc-50 border border-zinc-200 rounded-md pl-8 pr-2 text-[11px] text-zinc-900 focus:outline-none focus:border-indigo-500"
                />
              </div>
              <select
                value={channelFilter}
                onChange={(e) => {
                  setChannelFilter(e.target.value);
                  setSocialAccountFilter('');
                }}
                className="h-7 bg-zinc-50 border border-zinc-200 rounded-md px-2 text-[11px] text-zinc-700"
              >
                <option value="">All</option>
                {CHANNELS.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            {channelAccounts.length > 0 && (
              <SearchableSelect
                compact
                options={channelAccounts
                  .filter((a) => !channelFilter || a.platform === channelFilter)
                  .map((a) => ({
                    value: a.id,
                    label: `${a.displayName || a.handle} (${a.platform})`,
                  }))}
                value={socialAccountFilter}
                onChange={(val) => setSocialAccountFilter(val)}
                emptyOptionLabel="Semua Akun Channel"
                searchPlaceholder="Cari nama channel..."
              />
            )}
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-zinc-100">
            {conversations.length === 0 ? (
              <div className="p-8 text-center text-xs text-zinc-400">
                Tidak ada percakapan.
              </div>
            ) : (
              conversations.map((conv) => {
                const active = conv.id === selectedId;
                return (
                  <button
                    key={conv.id}
                    onClick={() => setSelectedId(conv.id)}
                    className={`w-full text-left p-3 transition cursor-pointer ${
                      active ? 'bg-indigo-50/70 border-l-2 border-l-indigo-600' : 'hover:bg-zinc-50'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <UserAvatar name={conv.contact.name} avatarUrl={conv.contact.avatarUrl} size="md" tone="zinc" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[12px] font-semibold text-zinc-900 truncate">
                            {conv.contact.name}
                          </span>
                          <span className="text-[10px] font-mono text-zinc-400 shrink-0">
                            {new Date(conv.lastMessageAt).toLocaleTimeString('id-ID', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2 mt-1">
                          <div className="flex items-center gap-1 min-w-0">
                            {conv.ticketNumber && (
                              <span className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-indigo-50 border border-indigo-200 text-indigo-700 shrink-0">
                                #{conv.ticketNumber}
                              </span>
                            )}
                            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-zinc-100 border border-zinc-200 text-zinc-600 truncate max-w-[140px]">
                              {conv.channel}
                              {conv.socialAccount
                                ? ` · ${conv.socialAccount.displayName || conv.socialAccount.handle}`
                                : ''}
                            </span>
                          </div>
                          {conv.unreadCount > 0 && (
                            <span className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded-full bg-indigo-600 text-white">
                              {conv.unreadCount}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-zinc-500 truncate mt-1.5">
                          {conv.lastMessagePreview || 'Belum ada pesan'}
                        </p>
                      </div>
                    </div>
                  </button>
                );
              })
            )}
            <div ref={loadMoreRef} className="py-2.5 px-3 text-center text-[10px] font-mono text-zinc-400">
              {loadingMore
                ? 'Memuat percakapan lainnya...'
                : hasMore
                ? 'Scroll untuk memuat lebih banyak'
                : conversations.length > 0
                ? `${conversations.length} dari ${totalConversations} percakapan`
                : null}
            </div>
          </div>
        </div>

        {/* Center Pane: Active Thread */}
        <div className="lg:col-span-6 flex flex-col min-h-0 bg-zinc-50/50">
          {!detail ? (
            <div className="flex-1 flex flex-col items-center justify-center text-zinc-400 text-xs gap-2">
              <InboxIcon className="w-7 h-7 text-zinc-300" />
              <span>Pilih percakapan di sebelah kiri untuk mulai membalas.</span>
            </div>
          ) : (
            <>
              {/* Thread Header */}
              <div className="min-h-14 py-2 px-4 bg-white border-b border-zinc-200 flex items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <UserAvatar name={detail.contact.name} avatarUrl={detail.contact.avatarUrl} size="md" tone="zinc" />
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-[13px] font-semibold text-zinc-950 truncate">
                        {detail.contact.name}
                      </span>
                      {detail.ticketNumber && (
                        <span className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-zinc-100 border border-zinc-200 text-zinc-700 shrink-0 whitespace-nowrap">
                          #{detail.ticketNumber}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 text-[11px] text-zinc-500 min-w-0">
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-indigo-50 border border-indigo-200 text-indigo-700 font-medium text-[10px] whitespace-nowrap truncate max-w-[190px]">
                        <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 shrink-0" />
                        {detail.socialAccount
                          ? `${detail.channel} · ${detail.socialAccount.displayName || detail.socialAccount.handle}`
                          : detail.channel}
                      </span>
                      <span className="truncate">
                        · {detail.contact.company || 'Personal'} · {detail.messages.length} pesan
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <div className="w-40">
                    <SearchableSelect
                      compact
                      options={team.map((u) => ({ value: u.id, label: u.name }))}
                      value={detail.assigneeId || ''}
                      onChange={(val) => handleAssigneeChange(val)}
                      emptyOptionLabel="Unassigned"
                      searchPlaceholder="Cari agen..."
                    />
                  </div>

                  <button
                    onClick={handleStatusToggle}
                    className={`h-8 px-2.5 rounded-md text-[11px] font-medium inline-flex items-center gap-1 border transition cursor-pointer ${
                      detail.status === 'RESOLVED'
                        ? 'bg-zinc-100 border-zinc-200 text-zinc-700 hover:bg-zinc-200'
                        : 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100'
                    }`}
                  >
                    {detail.status === 'RESOLVED' ? (
                      <>
                        <RotateCcw className="w-3 h-3" /> Reopen
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-3 h-3" /> Resolve
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Message Stream */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {detail.messages.map((msg) => {
                  if (msg.isInternalNote) {
                    return (
                      <div
                        key={msg.id}
                        className="mx-auto max-w-[85%] bg-amber-50 border border-amber-200 rounded-lg px-3.5 py-2.5 text-amber-950"
                      >
                        <div className="flex items-center justify-between gap-2 text-[10px] font-medium text-amber-700 mb-1">
                          <span className="inline-flex items-center gap-1">
                            <StickyNote className="w-3 h-3" /> Internal Note · {msg.senderName}
                          </span>
                          <span className="font-mono">
                            {new Date(msg.createdAt).toLocaleTimeString('id-ID', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>
                        <p className="text-[12px] leading-relaxed">{msg.body}</p>
                      </div>
                    );
                  }

                  const isOutbound = msg.direction === 'OUTBOUND';
                  const msgAvatarUrl = isOutbound
                    ? msg.sender?.avatarUrl || null
                    : detail.contact.avatarUrl || null;
                  const msgAvatarName = isOutbound
                    ? msg.sender?.name || msg.senderName
                    : detail.contact.name;
                  return (
                    <div
                      key={msg.id}
                      className={`flex items-end gap-2 ${isOutbound ? 'justify-end' : 'justify-start'}`}
                    >
                      {!isOutbound && (
                        <UserAvatar name={msgAvatarName} avatarUrl={msgAvatarUrl} size="sm" tone="zinc" />
                      )}
                      <div className={`flex flex-col max-w-[78%] ${isOutbound ? 'items-end' : 'items-start'}`}>
                        <div
                          className={`rounded-lg px-3.5 py-2.5 text-[12px] leading-relaxed space-y-2 ${
                            isOutbound
                              ? 'bg-indigo-600 text-white'
                              : 'bg-white border border-zinc-200 text-zinc-900'
                          }`}
                        >
                        {msg.mediaUrl && msg.mediaType === 'IMAGE' && (
                          <a href={msg.mediaUrl} target="_blank" rel="noreferrer" className="block">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={msg.mediaUrl}
                              alt={msg.fileName || 'Image'}
                              className="max-h-60 rounded-md object-cover border border-black/10"
                            />
                          </a>
                        )}
                        {msg.mediaUrl && msg.mediaType === 'VIDEO' && (
                          <video controls src={msg.mediaUrl} className="max-h-60 rounded-md w-full" />
                        )}
                        {msg.mediaUrl && msg.mediaType === 'AUDIO' && (
                          <audio controls src={msg.mediaUrl} className="w-60 max-w-full" />
                        )}
                        {msg.mediaUrl && msg.mediaType === 'DOCUMENT' && (
                          <a
                            href={msg.mediaUrl}
                            target="_blank"
                            rel="noreferrer"
                            className={`flex items-center gap-2.5 p-2 rounded-md border ${
                              isOutbound
                                ? 'bg-indigo-700/60 border-indigo-400/30 text-white'
                                : 'bg-zinc-50 border-zinc-200 text-zinc-800'
                            }`}
                          >
                            <FileText className="w-4 h-4 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <div className="text-[11px] font-medium truncate">{msg.fileName || 'Document'}</div>
                              <div className="text-[10px] opacity-75 font-mono">{formatFileSize(msg.fileSize)}</div>
                            </div>
                            <Download className="w-3.5 h-3.5 shrink-0" />
                          </a>
                        )}
                        {msg.body && <p>{msg.body}</p>}
                      </div>
                      <div className="flex items-center gap-1.5 mt-1 px-1 text-[10px] text-zinc-400 font-mono">
                        <span>
                          {msg.senderName} ·{' '}
                          {new Date(msg.createdAt).toLocaleTimeString('id-ID', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                        {isOutbound && (() => {
                          const st = (msg.deliveryStatus || 'SENT').toUpperCase();
                          if (st === 'PENDING') {
                            return (
                              <span className="inline-flex items-center gap-0.5 text-amber-600" title={msg.deliveryError || 'Menunggu pengiriman'}>
                                <Clock className="w-3 h-3" /> Pending
                              </span>
                            );
                          }
                          if (st === 'FAILED') {
                            return (
                              <span className="inline-flex items-center gap-0.5 text-rose-600" title={msg.deliveryError || 'Gagal terkirim'}>
                                <AlertCircle className="w-3 h-3" /> Gagal
                              </span>
                            );
                          }
                          if (st === 'READ') {
                            return (
                              <span className="inline-flex items-center gap-0.5 text-sky-600" title="Dibaca">
                                <CheckCheck className="w-3.5 h-3.5" /> Read
                              </span>
                            );
                          }
                          if (st === 'DELIVERED') {
                            return (
                              <span className="inline-flex items-center gap-0.5 text-zinc-500" title="Diterima di perangkat">
                                <CheckCheck className="w-3.5 h-3.5" /> Delivered
                              </span>
                            );
                          }
                          return (
                            <span className="inline-flex items-center gap-0.5 text-zinc-400" title="Terkirim">
                              <Check className="w-3 h-3" /> Sent
                            </span>
                          );
                        })()}
                      </div>
                      </div>
                      {isOutbound && (
                        <UserAvatar name={msgAvatarName} avatarUrl={msgAvatarUrl} size="sm" tone="indigo" />
                      )}
                    </div>
                  );
                })}
                <div ref={messagesEndRef} />
              </div>

              {/* Reply Composer with Canned Responses */}
              <form onSubmit={handleSendMessage} className="p-3 bg-white border-t border-zinc-200 space-y-2 shrink-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setComposerMode('REPLY')}
                    className={`h-6 px-2.5 rounded text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer ${
                      composerMode === 'REPLY'
                        ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                        : 'text-zinc-500 hover:bg-zinc-100'
                    }`}
                  >
                    <MessageSquare className="w-3 h-3" /> Balas Pelanggan
                  </button>
                  <button
                    type="button"
                    onClick={() => setComposerMode('NOTE')}
                    className={`h-6 px-2.5 rounded text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer ${
                      composerMode === 'NOTE'
                        ? 'bg-amber-50 text-amber-800 border border-amber-200'
                        : 'text-zinc-500 hover:bg-zinc-100'
                    }`}
                  >
                    <StickyNote className="w-3 h-3" /> Catatan Internal
                  </button>
                </div>

                {composerMode === 'REPLY' && (
                  <>
                    {detail.channel === 'WHATSAPP' && (() => {
                      const lastInbound = [...detail.messages]
                        .reverse()
                        .find((m) => m.direction === 'INBOUND');
                      const hoursElapsed = lastInbound
                        ? (Date.now() - new Date(lastInbound.createdAt).getTime()) / (1000 * 60 * 60)
                        : Infinity;
                      const isWindowOpen = hoursElapsed <= 24;
                      const remainingHours = Math.max(0, Math.ceil(24 - hoursElapsed));
                      const isOptOut = detail.contact.wabaOptInStatus === 'OPT_OUT';

                      return (
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                                isWindowOpen
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : 'bg-amber-50 text-amber-800 border border-amber-200'
                              }`}
                            >
                              <Clock className="h-3 w-3" />
                              {isWindowOpen
                                ? `24h Window Aktif (${remainingHours}j tersisa)`
                                : '24h Window Berakhir — Gunakan Template WABA'}
                            </span>
                            {isOptOut && (
                              <span className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
                                <ShieldAlert className="h-3 w-3" />
                                Kontak Opt-Out
                              </span>
                            )}
                          </div>
                          {wabaTemplates.length > 0 && (
                            <div className="flex items-center gap-1.5">
                              <div className="w-56">
                                <SearchableSelect
                                  options={wabaTemplates.map((t) => ({
                                    value: t.id,
                                    label: `${t.name} (${t.category})`,
                                  }))}
                                  value={selectedWabaTplId}
                                  onChange={(val) => {
                                    setSelectedWabaTplId(val);
                                    const tpl = wabaTemplates.find((t) => t.id === val);
                                    if (tpl) {
                                      const vars = extractTemplateVariables(tpl.headerText, tpl.bodyText);
                                      const nextVars: Record<string, string> = {};
                                      vars.forEach((v, idx) => {
                                        nextVars[v] = idx === 0 && detail?.contact?.name ? detail.contact.name : '';
                                      });
                                      setTemplateVariables(nextVars);
                                      const parts = [tpl.headerText, tpl.bodyText, tpl.footerText].filter(Boolean);
                                      setMessageText(interpolateTemplateText(parts.join('\n\n'), nextVars));
                                    } else {
                                      setTemplateVariables({});
                                    }
                                  }}
                                  placeholder="Kirim Template WABA..."
                                />
                              </div>
                              {selectedWabaTplId && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedWabaTplId('');
                                    setTemplateVariables({});
                                  }}
                                  className="text-[10px] px-2 py-1 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100 cursor-pointer"
                                  title="Batalkan mode template"
                                >
                                  Mode Template ×
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })()}

                    {selectedWabaTplId && (() => {
                      const activeTpl = wabaTemplates.find((t) => t.id === selectedWabaTplId);
                      const vars = activeTpl ? extractTemplateVariables(activeTpl.headerText, activeTpl.bodyText) : [];
                      const hFmt = activeTpl?.headerFormat || 'NONE';
                      const needsMedia = ['IMAGE', 'VIDEO', 'DOCUMENT'].includes(hFmt);
                      if (vars.length === 0 && !activeTpl) return null;
                      return (
                        <div className="flex flex-wrap items-center gap-2 rounded-md border border-indigo-200 bg-indigo-50/40 px-2.5 py-2">
                          <span className="text-[10px] font-semibold text-indigo-700">
                            {needsMedia ? `Header wajib: ${hFmt} · ` : 'Teks-only (tanpa media header) · '}
                            {vars.length > 0 ? 'Variabel Template:' : 'Siap kirim'}
                          </span>
                          {vars.map((v) => (
                            <div key={v} className="flex items-center gap-1">
                              <span className="text-[10px] font-mono text-zinc-500">{`{{${v}}}`}</span>
                              <input
                                type="text"
                                placeholder={v}
                                value={templateVariables[v] || ''}
                                onChange={(e) => {
                                  const nextVars = { ...templateVariables, [v]: e.target.value };
                                  setTemplateVariables(nextVars);
                                  if (activeTpl) {
                                    const parts = [activeTpl.headerText, activeTpl.bodyText, activeTpl.footerText].filter(Boolean);
                                    setMessageText(interpolateTemplateText(parts.join('\n\n'), nextVars));
                                  }
                                }}
                                className="h-7 w-32 rounded border border-zinc-200 bg-white px-2 text-[11px] text-zinc-900"
                              />
                            </div>
                          ))}
                        </div>
                      );
                    })()}

                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[10px] text-zinc-400 inline-flex items-center gap-1">
                        <Zap className="w-3 h-3 text-amber-500" /> Quick Reply:
                      </span>
                      {CANNED_RESPONSES.map((tpl) => (
                        <button
                          key={tpl.label}
                          type="button"
                          onClick={() => setMessageText(tpl.text)}
                          className="text-[10px] px-2 py-0.5 rounded bg-zinc-100 hover:bg-zinc-200 text-zinc-700 cursor-pointer"
                        >
                          {tpl.label}
                        </button>
                      ))}
                    </div>
                  </>
                )}

                {uploadError && (
                  <div className="text-[11px] text-rose-600 bg-rose-50 border border-rose-200 rounded px-2.5 py-1.5">
                    {uploadError}
                  </div>
                )}

                {attachment && (
                  <div className="flex items-center justify-between gap-2 bg-zinc-50 border border-zinc-200 rounded-md px-2.5 py-1.5 text-[11px]">
                    <span className="truncate text-zinc-700 font-medium">
                      📎 {attachment.fileName} ({attachment.mediaType} · {formatFileSize(attachment.fileSize)})
                    </span>
                    <button
                      type="button"
                      onClick={() => setAttachment(null)}
                      className="text-zinc-400 hover:text-zinc-700 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                {/* Hidden File Inputs */}
                <input
                  ref={imageInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => handleFileSelect(e, 'IMAGE')}
                  className="hidden"
                />
                <input
                  ref={videoInputRef}
                  type="file"
                  accept="video/mp4,video/3gpp"
                  onChange={(e) => handleFileSelect(e, 'VIDEO')}
                  className="hidden"
                />
                <input
                  ref={audioInputRef}
                  type="file"
                  accept="audio/mpeg,audio/ogg,audio/aac,audio/mp4,audio/amr"
                  onChange={(e) => handleFileSelect(e, 'AUDIO')}
                  className="hidden"
                />
                <input
                  ref={docInputRef}
                  type="file"
                  accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv"
                  onChange={(e) => handleFileSelect(e, 'DOCUMENT')}
                  className="hidden"
                />

                {/* Full-Width Message Input Row */}
                <input
                  type="text"
                  value={messageText}
                  onChange={(e) => setMessageText(e.target.value)}
                  placeholder={
                    uploadingFile
                      ? 'Mengunggah file...'
                      : composerMode === 'NOTE'
                      ? 'Tulis catatan internal tim (tidak dikirim ke pelanggan)...'
                      : `Balas ke ${detail.contact.name} via ${detail.channel}...`
                  }
                  className={`w-full h-9 rounded-md px-3 text-[12px] border focus:outline-none ${
                    composerMode === 'NOTE'
                      ? 'bg-amber-50/50 border-amber-200 text-amber-950'
                      : 'bg-zinc-50 border-zinc-200 text-zinc-900 focus:border-indigo-500'
                  }`}
                />

                {/* Bottom Action Toolbar: Separated Media Buttons + Emoji Picker + Send */}
                <div className="flex items-center justify-between gap-2 pt-0.5 relative">
                  <div className="flex items-center gap-1 flex-wrap">
                    <button
                      type="button"
                      disabled={uploadingFile}
                      onClick={() => imageInputRef.current?.click()}
                      title="Kirim Image (JPG, PNG, WebP · Maks 5 MB WABA)"
                      className="h-7 px-2 rounded border border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-700 inline-flex items-center gap-1 text-[11px] font-medium cursor-pointer disabled:opacity-50"
                    >
                      <ImageIcon className="w-3.5 h-3.5 text-sky-600" />
                      <span>Image</span>
                      <span className="text-[9px] font-mono text-zinc-400">5M</span>
                    </button>
                    <button
                      type="button"
                      disabled={uploadingFile}
                      onClick={() => videoInputRef.current?.click()}
                      title="Kirim Video (MP4, 3GPP · Maks 16 MB WABA)"
                      className="h-7 px-2 rounded border border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-700 inline-flex items-center gap-1 text-[11px] font-medium cursor-pointer disabled:opacity-50"
                    >
                      <Video className="w-3.5 h-3.5 text-purple-600" />
                      <span>Video</span>
                      <span className="text-[9px] font-mono text-zinc-400">16M</span>
                    </button>
                    <button
                      type="button"
                      disabled={uploadingFile}
                      onClick={() => audioInputRef.current?.click()}
                      title="Kirim Audio (MP3, OGG, AAC, M4A · Maks 16 MB WABA)"
                      className="h-7 px-2 rounded border border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-700 inline-flex items-center gap-1 text-[11px] font-medium cursor-pointer disabled:opacity-50"
                    >
                      <Mic className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Audio</span>
                      <span className="text-[9px] font-mono text-zinc-400">16M</span>
                    </button>
                    <button
                      type="button"
                      disabled={uploadingFile}
                      onClick={() => docInputRef.current?.click()}
                      title="Kirim Dokumen (PDF, Office, TXT · Maks 100 MB WABA)"
                      className="h-7 px-2 rounded border border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-700 inline-flex items-center gap-1 text-[11px] font-medium cursor-pointer disabled:opacity-50"
                    >
                      <FileText className="w-3.5 h-3.5 text-amber-600" />
                      <span>Doc</span>
                      <span className="text-[9px] font-mono text-zinc-400">100M</span>
                    </button>

                    <span className="h-4 w-px bg-zinc-200 mx-0.5" />

                    <button
                      type="button"
                      onClick={() => setShowEmojiPicker((prev) => !prev)}
                      title="Sisipkan Emoticon"
                      className={`h-7 px-2 rounded border inline-flex items-center gap-1 text-[11px] font-medium cursor-pointer transition ${
                        showEmojiPicker
                          ? 'bg-indigo-50 border-indigo-200 text-indigo-700'
                          : 'bg-white border-zinc-200 text-zinc-600 hover:bg-zinc-50'
                      }`}
                    >
                      <Smile className="w-3.5 h-3.5 text-amber-500" />
                      <span>Emoji</span>
                    </button>
                  </div>

                  {showEmojiPicker && (
                    <div className="absolute bottom-9 left-0 z-40 w-64 bg-white border border-zinc-200 rounded-lg shadow-lg p-3 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                          Pilih Emoticon
                        </span>
                        <button
                          type="button"
                          onClick={() => setShowEmojiPicker(false)}
                          className="text-zinc-400 hover:text-zinc-700 cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                      {EMOJI_GROUPS.map((grp) => (
                        <div key={grp.label} className="space-y-1">
                          <div className="text-[10px] text-zinc-400">{grp.label}</div>
                          <div className="grid grid-cols-5 gap-1">
                            {grp.emojis.map((emoji) => (
                              <button
                                key={emoji}
                                type="button"
                                onClick={() => setMessageText((prev) => `${prev}${emoji}`)}
                                className="h-8 rounded hover:bg-zinc-100 text-base flex items-center justify-center cursor-pointer transition"
                              >
                                {emoji}
                              </button>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={sending || uploadingFile || (!messageText.trim() && !attachment)}
                    className={`h-8 px-4 rounded-md text-xs font-medium text-white inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0 ${
                      composerMode === 'NOTE'
                        ? 'bg-amber-600 hover:bg-amber-700'
                        : 'bg-indigo-600 hover:bg-indigo-700'
                    }`}
                  >
                    <Send className="w-3.5 h-3.5" />
                    Kirim
                  </button>
                </div>
              </form>
            </>
          )}
        </div>

        {/* Right Pane: Customer CRM Context Inspector */}
        <div className="hidden lg:flex lg:col-span-3 border-l border-zinc-200 flex-col overflow-y-auto bg-white">
          {!detail ? (
            <div className="p-6 text-xs text-zinc-400 text-center">Detail kontak akan tampil di sini.</div>
          ) : (
            <div className="divide-y divide-zinc-200">
              <div className="p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                    Profil Kontak CRM
                  </span>
                  <Link
                    href={`/crm/contacts/${detail.contact.id}`}
                    className="text-[11px] font-medium text-indigo-600 hover:text-indigo-700 inline-flex items-center gap-0.5"
                  >
                    Buka Profil <ArrowUpRight className="w-3 h-3" />
                  </Link>
                </div>
                <div className="flex items-center gap-2.5 pt-1">
                  <UserAvatar name={detail.contact.name} avatarUrl={detail.contact.avatarUrl} size="lg" tone="zinc" />
                  <div>
                    <div className="text-sm font-semibold text-zinc-950">{detail.contact.name}</div>
                    <StatusBadge label={detail.contact.status} tone="info" />
                  </div>
                </div>

                <div className="space-y-1.5 pt-2 text-[11px] text-zinc-600">
                  {detail.contact.company && (
                    <div className="flex items-center gap-2">
                      <Building2 className="w-3.5 h-3.5 text-zinc-400" />
                      <span>{detail.contact.company}</span>
                    </div>
                  )}
                  {detail.contact.email && (
                    <div className="flex items-center gap-2">
                      <Mail className="w-3.5 h-3.5 text-zinc-400" />
                      <span className="truncate">{detail.contact.email}</span>
                    </div>
                  )}
                  {detail.contact.phone && (
                    <div className="flex items-center gap-2 font-mono tabular-nums">
                      <Phone className="w-3.5 h-3.5 text-zinc-400" />
                      <span>{detail.contact.phone}</span>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2 pt-2">
                  <Link
                    href="/crm/deals/new"
                    className="h-7 rounded border border-zinc-200 bg-zinc-50 hover:bg-zinc-100 text-[11px] font-medium text-zinc-700 flex items-center justify-center gap-1"
                  >
                    <Plus className="w-3 h-3" /> Deal
                  </Link>
                  <Link
                    href="/crm/tasks/new"
                    className="h-7 rounded border border-zinc-200 bg-zinc-50 hover:bg-zinc-100 text-[11px] font-medium text-zinc-700 flex items-center justify-center gap-1"
                  >
                    <Plus className="w-3 h-3" /> Task
                  </Link>
                </div>
              </div>

              <div className="p-4 space-y-2.5">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  Tags
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {detail.contact.tags.length === 0 ? (
                    <span className="text-[11px] text-zinc-400">Tidak ada tag</span>
                  ) : (
                    detail.contact.tags.map(({ tag }) => (
                      <span
                        key={tag.id}
                        className="inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded border"
                        style={{
                          borderColor: `${tag.color}40`,
                          backgroundColor: `${tag.color}12`,
                          color: tag.color,
                        }}
                      >
                        {tag.name}
                        <button
                          type="button"
                          disabled={savingTag}
                          onClick={() =>
                            updateContactTags(
                              detail.contact.tags
                                .map((t) => t.tag.id)
                                .filter((id) => id !== tag.id)
                            )
                          }
                          className="hover:opacity-70 cursor-pointer"
                          title="Hapus tag"
                        >
                          <X className="w-2.5 h-2.5" />
                        </button>
                      </span>
                    ))
                  )}
                </div>

                {allTags.filter((t) => !detail.contact.tags.some((ct) => ct.tag.id === t.id)).length > 0 && (
                  <SearchableSelect
                    compact
                    options={allTags
                      .filter((t) => !detail.contact.tags.some((ct) => ct.tag.id === t.id))
                      .map((t) => ({ value: t.id, label: t.name }))}
                    value=""
                    onChange={(tagId) => {
                      if (!tagId) return;
                      const currentIds = detail.contact.tags.map((t) => t.tag.id);
                      updateContactTags([...currentIds, tagId]);
                    }}
                    placeholder="+ Tambah tag yang ada..."
                    searchPlaceholder="Cari tag..."
                  />
                )}

                <form onSubmit={handleCreateAndAttachTag} className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={newTagName}
                    onChange={(e) => setNewTagName(e.target.value)}
                    placeholder="Buat tag baru..."
                    className="h-7 flex-1 rounded border border-zinc-200 bg-zinc-50 px-2 text-[11px] text-zinc-900 placeholder:text-zinc-400 focus:border-indigo-500 focus:bg-white focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={savingTag || !newTagName.trim()}
                    className="h-7 px-2.5 rounded bg-zinc-900 text-[10px] font-semibold text-white hover:bg-zinc-800 disabled:opacity-40 cursor-pointer"
                  >
                    Tambah
                  </button>
                </form>
              </div>

              <div className="p-4 space-y-2.5">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  Deals Terkait ({detail.contact.deals.length})
                </div>
                {detail.contact.deals.length === 0 ? (
                  <span className="text-[11px] text-zinc-400">Belum ada deal aktif.</span>
                ) : (
                  <div className="space-y-2">
                    {detail.contact.deals.map((d) => (
                      <Link
                        key={d.id}
                        href={`/crm/deals/${d.id}`}
                        className="block p-2.5 rounded-md bg-zinc-50 border border-zinc-200 hover:border-zinc-300 space-y-1 transition"
                      >
                        <div className="text-[11px] font-medium text-zinc-900">{d.title}</div>
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-mono tabular-nums text-emerald-600 font-medium">
                            {formatIDR(d.value)}
                          </span>
                          <span className="text-[10px] font-mono text-zinc-500">{d.stage}</span>
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
