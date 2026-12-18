'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  Inbox,
  Users,
  Kanban,
  CheckSquare,
  BarChart3,
  Shield,
  Share2,
  HardDrive,
  LogOut,
  Menu,
  X,
  Search,
  ChevronRight,
  Command,
  Megaphone,
  Bell,
  History,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { SessionUser } from '@/lib/auth';
import { CommandPalette } from '@/components/CommandPalette';

const NAV_GROUPS = [
  {
    group: 'Intelligence',
    items: [
      { href: '/', label: 'Overview', icon: LayoutDashboard },
      { href: '/social', label: 'Social Analytics', icon: BarChart3 },
    ],
  },
  {
    group: 'Revenue CRM',
    items: [
      { href: '/inbox', label: 'Omnichannel Inbox', icon: Inbox },
      { href: '/waba', label: 'WhatsApp (WABA)', icon: Megaphone },
      { href: '/crm/contacts', label: 'Kontak & Leads', icon: Users },
      { href: '/crm/deals', label: 'Sales Pipeline', icon: Kanban },
      { href: '/crm/tasks', label: 'Follow-up Tasks', icon: CheckSquare },
    ],
  },
  {
    group: 'Workspace',
    items: [
      { href: '/settings/team', label: 'Team & Access', icon: Shield },
      { href: '/settings/channels', label: 'Channels & Adapters', icon: Share2 },
      { href: '/settings/storage', label: 'Media & Storage', icon: HardDrive },
      { href: '/settings/audit', label: 'Audit Trail', icon: History },
    ],
  },
];

function getBreadcrumb(pathname: string): string {
  if (pathname === '/') return 'Overview';
  if (pathname.startsWith('/inbox')) return 'CRM / Omnichannel Inbox';
  if (pathname.startsWith('/waba/templates/new')) return 'WABA / Buat Template';
  if (pathname.startsWith('/waba/broadcasts/new')) return 'WABA / Buat Broadcast';
  if (pathname.startsWith('/waba/automations/new')) return 'WABA / Buat Otomasi';
  if (pathname.startsWith('/waba')) return 'CRM / WhatsApp Business (WABA)';
  if (pathname.startsWith('/crm/contacts/')) return 'CRM / Kontak / Detail';
  if (pathname.startsWith('/crm/contacts')) return 'CRM / Kontak & Leads';
  if (pathname.startsWith('/crm/deals')) return 'CRM / Sales Pipeline';
  if (pathname.startsWith('/crm/tasks')) return 'CRM / Follow-up Tasks';
  if (pathname.startsWith('/social')) return 'Intelligence / Social Analytics';
  if (pathname.startsWith('/settings/team')) return 'Workspace / Team & Access';
  if (pathname.startsWith('/settings/channels')) return 'Workspace / Channels & Adapters';
  if (pathname.startsWith('/settings/storage')) return 'Workspace / Media & Storage';
  if (pathname.startsWith('/settings/audit')) return 'Workspace / Audit Trail';
  if (pathname.startsWith('/settings')) return 'Workspace';
  return 'Workspace';
}

export function SidebarNav({
  user,
  children,
}: {
  user: SessionUser;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifCount, setNotifCount] = useState(0);
  const [notifItems, setNotifItems] = useState<
    { id: string; type: string; title: string; subtitle: string; href: string }[]
  >([]);

  useEffect(() => {
    fetch('/api/notifications')
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (json) {
          setNotifCount(json.unreadCount || 0);
          setNotifItems(json.items || []);
        }
      })
      .catch(() => {});
  }, [pathname]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  async function handleLogout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
    router.refresh();
  }

  const initials = user.name
    .split(' ')
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();

  const railContent = (
    <div className="flex flex-col h-full bg-white">
      {/* Workspace Brand */}
      <div className="h-12 px-4 border-b border-zinc-200 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="w-6 h-6 rounded-md bg-indigo-600 flex items-center justify-center">
            <div className="w-2 h-2 rounded-sm bg-white" />
          </div>
          <span className="font-semibold text-[13px] tracking-tight text-zinc-950">
            PulseCRM
          </span>
        </Link>
        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-zinc-100 text-zinc-600 border border-zinc-200">
          ENT
        </span>
      </div>

      {/* Quick Search Trigger */}
      <div className="px-3 pt-3 pb-1">
        <button
          onClick={() => setCmdOpen(true)}
          className="w-full flex items-center justify-between px-2.5 h-8 rounded-md bg-zinc-50 border border-zinc-200 hover:border-zinc-300 text-xs text-zinc-500 transition cursor-pointer"
        >
          <span className="flex items-center gap-2">
            <Search className="w-3.5 h-3.5 text-zinc-400" />
            <span>Cari cepat...</span>
          </span>
          <kbd className="inline-flex items-center gap-0.5 text-[10px] font-mono text-zinc-400">
            <Command className="w-2.5 h-2.5" />K
          </kbd>
        </button>
      </div>

      {/* Grouped Navigation */}
      <nav className="flex-1 px-2.5 py-3 space-y-5 overflow-y-auto">
        {NAV_GROUPS.map((section) => (
          <div key={section.group}>
            <div className="px-2.5 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
              {section.group}
            </div>
            <div className="space-y-0.5">
              {section.items.map((item) => {
                const Icon = item.icon;
                const active =
                  item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={`flex items-center gap-2.5 px-2.5 h-8 rounded-md text-[13px] font-medium transition ${
                      active
                        ? 'bg-zinc-100 text-zinc-950 border border-zinc-200/80'
                        : 'text-zinc-600 hover:text-zinc-950 hover:bg-zinc-50 border border-transparent'
                    }`}
                  >
                    <Icon className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-indigo-600' : 'text-zinc-400'}`} />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* User Footer */}
      <div className="p-3 border-t border-zinc-200">
        <div className="flex items-center gap-2.5 px-1.5 py-1.5">
          <div className="w-7 h-7 rounded-md bg-zinc-100 border border-zinc-200 flex items-center justify-center text-[11px] font-semibold text-zinc-700 shrink-0">
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[12px] font-medium text-zinc-900 truncate">{user.name}</div>
            <div className="text-[10px] font-mono text-zinc-500 truncate">{user.role}</div>
          </div>
          <button
            onClick={handleLogout}
            title="Keluar"
            className="p-1.5 rounded-md text-zinc-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-zinc-900 flex">
      {/* Desktop Left Rail */}
      <aside className="hidden lg:block w-60 shrink-0 border-r border-zinc-200 sticky top-0 h-screen">
        {railContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div
          className="lg:hidden fixed inset-0 z-40 bg-black/30 backdrop-blur-[1px]"
          onClick={() => setMobileOpen(false)}
        >
          <aside
            className="w-60 h-full border-r border-zinc-200"
            onClick={(e) => e.stopPropagation()}
          >
            {railContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Sticky Topbar */}
        <header className="sticky top-0 z-30 h-12 bg-white/90 backdrop-blur-md border-b border-zinc-200 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              onClick={() => setMobileOpen(!mobileOpen)}
              className="lg:hidden p-1.5 rounded-md text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100"
            >
              {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
            <div className="flex items-center gap-1.5 text-[12px] text-zinc-500 truncate">
              <span>Workspace</span>
              <ChevronRight className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
              <span className="text-zinc-900 font-medium truncate">{getBreadcrumb(pathname)}</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((prev) => !prev)}
                className="relative inline-flex h-7 w-7 items-center justify-center rounded-md border border-zinc-200 bg-zinc-50 text-zinc-600 hover:border-zinc-300 hover:text-zinc-900 cursor-pointer"
                title="Notifikasi"
              >
                <Bell className="h-3.5 w-3.5" />
                {notifCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[9px] font-bold text-white tabular-nums">
                    {notifCount > 9 ? '9+' : notifCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-xl border border-zinc-200 bg-white shadow-lg z-50 overflow-hidden">
                  <div className="flex items-center justify-between border-b border-zinc-100 px-3.5 py-2.5">
                    <span className="text-xs font-semibold text-zinc-900">
                      Notifikasi ({notifCount})
                    </span>
                    <button
                      type="button"
                      onClick={() => setNotifOpen(false)}
                      className="text-[11px] text-zinc-400 hover:text-zinc-700"
                    >
                      Tutup
                    </button>
                  </div>
                  <div className="max-h-80 divide-y divide-zinc-100 overflow-y-auto">
                    {notifItems.length === 0 ? (
                      <div className="py-8 text-center text-xs text-zinc-500">
                        Tidak ada notifikasi baru.
                      </div>
                    ) : (
                      notifItems.map((n) => (
                        <Link
                          key={n.id}
                          href={n.href}
                          onClick={() => setNotifOpen(false)}
                          className="block px-3.5 py-2.5 hover:bg-zinc-50 transition"
                        >
                          <div className="text-xs font-semibold text-zinc-900">{n.title}</div>
                          <div className="mt-0.5 text-[11px] text-zinc-500 line-clamp-2">
                            {n.subtitle}
                          </div>
                        </Link>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <button
              onClick={() => setCmdOpen(true)}
              className="hidden sm:inline-flex items-center gap-2 px-2.5 h-7 rounded-md bg-zinc-50 border border-zinc-200 hover:border-zinc-300 text-[11px] text-zinc-600 transition cursor-pointer"
            >
              <Search className="w-3 h-3 text-zinc-400" />
              <span>Command</span>
              <kbd className="font-mono text-[10px] text-zinc-400">⌘K</kbd>
            </button>
            <span className="text-[10px] font-mono px-2 py-1 rounded bg-zinc-100 border border-zinc-200 text-zinc-700">
              {user.role}
            </span>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-7 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>

      <CommandPalette open={cmdOpen} onClose={() => setCmdOpen(false)} />
    </div>
  );
}
