'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Search,
  LayoutDashboard,
  Inbox,
  Users,
  Kanban,
  CheckSquare,
  BarChart3,
  Shield,
  Share2,
  HardDrive,
  ArrowRight,
  User,
  Megaphone,
  History,
} from 'lucide-react';

interface ContactHit {
  id: string;
  name: string;
  company: string | null;
  status: string;
}

const QUICK_ROUTES = [
  { href: '/', label: 'Executive Overview', group: 'Navigasi', icon: LayoutDashboard },
  { href: '/inbox', label: 'Omnichannel Inbox', group: 'Navigasi', icon: Inbox },
  { href: '/waba', label: 'WhatsApp Business (WABA)', group: 'Navigasi', icon: Megaphone },
  { href: '/waba/templates/new', label: 'Buat Template WABA', group: 'Navigasi', icon: Megaphone },
  { href: '/waba/broadcasts/new', label: 'Buat Broadcast WABA', group: 'Navigasi', icon: Megaphone },
  { href: '/settings/audit', label: 'Audit Trail & Keamanan', group: 'Navigasi', icon: History },
  { href: '/crm/contacts', label: 'Kontak & Leads', group: 'Navigasi', icon: Users },
  { href: '/crm/deals', label: 'Sales Pipeline', group: 'Navigasi', icon: Kanban },
  { href: '/crm/tasks', label: 'Follow-up Tasks', group: 'Navigasi', icon: CheckSquare },
  { href: '/social', label: 'Social Media Analytics', group: 'Navigasi', icon: BarChart3 },
  { href: '/settings/team', label: 'Team & Access Control', group: 'Navigasi', icon: Shield },
  { href: '/settings/team/roles', label: 'Dynamic Roles & Permissions', group: 'Navigasi', icon: Shield },
  { href: '/settings/team/departments', label: 'Dynamic Departments', group: 'Navigasi', icon: Shield },
  { href: '/settings/channels', label: 'Channels & Adapters', group: 'Navigasi', icon: Share2 },
  { href: '/settings/storage', label: 'Media & Storage Settings', group: 'Navigasi', icon: HardDrive },
];

export function CommandPalette({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [contacts, setContacts] = useState<ContactHit[]>([]);

  useEffect(() => {
    if (!open) {
      setQuery('');
      setContacts([]);
      return;
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (!open || query.trim().length < 2) {
      setContacts([]);
      return;
    }
    const timer = setTimeout(async () => {
      const res = await fetch(`/api/crm/contacts?search=${encodeURIComponent(query.trim())}`);
      if (res.ok) {
        const data = await res.json();
        setContacts((data.contacts || []).slice(0, 5));
      }
    }, 180);
    return () => clearTimeout(timer);
  }, [query, open]);

  if (!open) return null;

  const filteredRoutes = QUICK_ROUTES.filter((r) =>
    r.label.toLowerCase().includes(query.toLowerCase())
  );

  function go(href: string) {
    onClose();
    router.push(href);
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/30 backdrop-blur-[2px] flex items-start justify-center pt-[14vh] p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-white border border-zinc-200 rounded-xl overflow-hidden shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 px-3.5 h-11 border-b border-zinc-200">
          <Search className="w-4 h-4 text-zinc-400 shrink-0" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari halaman, kontak, atau perusahaan..."
            className="w-full bg-transparent text-[13px] text-zinc-900 placeholder:text-zinc-400 focus:outline-none"
          />
          <kbd className="text-[10px] font-mono text-zinc-500 bg-zinc-100 border border-zinc-200 px-1.5 py-0.5 rounded">
            ESC
          </kbd>
        </div>

        <div className="max-h-80 overflow-y-auto p-1.5 space-y-2">
          {contacts.length > 0 && (
            <div>
              <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                Kontak CRM
              </div>
              {contacts.map((c) => (
                <button
                  key={c.id}
                  onClick={() => go(`/crm/contacts/${c.id}`)}
                  className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-left text-[13px] text-zinc-800 hover:bg-zinc-100 transition cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    <User className="w-3.5 h-3.5 text-zinc-400" />
                    <span className="font-medium">{c.name}</span>
                    {c.company && <span className="text-zinc-500 text-xs">· {c.company}</span>}
                  </span>
                  <span className="text-[11px] font-mono text-zinc-500">{c.status}</span>
                </button>
              ))}
            </div>
          )}

          <div>
            <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
              Navigasi Cepat
            </div>
            {filteredRoutes.length === 0 ? (
              <div className="px-3 py-4 text-xs text-zinc-400 text-center">
                Tidak ada hasil untuk &ldquo;{query}&rdquo;
              </div>
            ) : (
              filteredRoutes.map((r) => {
                const Icon = r.icon;
                return (
                  <button
                    key={r.href}
                    onClick={() => go(r.href)}
                    className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-left text-[13px] text-zinc-800 hover:bg-zinc-100 transition cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="w-3.5 h-3.5 text-zinc-400" />
                      <span>{r.label}</span>
                    </span>
                    <ArrowRight className="w-3.5 h-3.5 text-zinc-400" />
                  </button>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
