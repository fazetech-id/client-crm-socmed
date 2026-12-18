'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { Plus, Search, Shield, Users, Settings2, Trash2, Lock, KeyRound, Building2 } from 'lucide-react';
import { formatDateShort } from '@/lib/format';
import {
  MetricTile,
  PageHeader,
  Panel,
  StatusBadge,
  TableSkeleton,
} from '@/components/ui/EnterprisePrimitives';
import {
  ActiveFilterChips,
  ActiveFilterItem,
  EnterprisePagination,
} from '@/components/ui/EnterprisePagination';
import { SearchableSelect } from '@/components/ui/SearchableSelect';

type UserRole = 'ADMIN' | 'SALES' | 'MARKETING';

interface TeamMember {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  customRole: { id: string; name: string } | null;
  jobTitle: string | null;
  department: string | null;
  isActive: boolean;
  createdAt: string;
  _count: { contacts: number; deals: number; tasks: number };
}

export default function TeamManagementPage() {
  const [users, setUsers] = useState<TeamMember[]>([]);
  const [roles, setRoles] = useState<{ id: string; name: string }[]>([]);
  const [departments, setDepartments] = useState<{ id: string; name: string }[]>([]);
  const [currentUser, setCurrentUser] = useState<{ id: string; role: UserRole } | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('ALL');
  const [deptFilter, setDeptFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'SUSPENDED'>('ALL');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    const [uRes, rRes, dRes, meRes] = await Promise.all([
      fetch('/api/admin/users'),
      fetch('/api/admin/roles'),
      fetch('/api/admin/departments'),
      fetch('/api/auth/me'),
    ]);
    if (uRes.ok) {
      const data = await uRes.json();
      setUsers(data.users);
    } else {
      setLoadError('Gagal memuat data anggota dari server. Pastikan server dev sudah di-restart setelah migrasi database.');
    }
    if (rRes.ok) {
      const rData = await rRes.json();
      setRoles(rData.roles);
    }
    if (dRes.ok) {
      const dData = await dRes.json();
      setDepartments(dData.departments);
    }
    if (meRes.ok) {
      const me = await meRes.json();
      setCurrentUser(me.user);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const isAdmin = currentUser?.role === 'ADMIN';

  async function handleDelete(u: TeamMember) {
    if (!confirm(`Hapus akun ${u.name} (${u.email})?`)) return;
    const res = await fetch(`/api/admin/users/${u.id}`, { method: 'DELETE' });
    const json = await res.json();
    if (!res.ok) {
      alert(json.error || 'Gagal menghapus pengguna');
      return;
    }
    loadData();
  }

  const filtered = users.filter((u) => {
    const userRoleName = u.customRole?.name || u.role;
    const matchRole = roleFilter === 'ALL' || userRoleName === roleFilter;
    const matchDept = deptFilter === 'ALL' || u.department === deptFilter;
    const matchStatus =
      statusFilter === 'ALL' ||
      (statusFilter === 'ACTIVE' && u.isActive) ||
      (statusFilter === 'SUSPENDED' && !u.isActive);
    const q = search.trim().toLowerCase();
    const matchSearch =
      !q ||
      u.name.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      (u.jobTitle || '').toLowerCase().includes(q) ||
      (u.department || '').toLowerCase().includes(q);
    return matchRole && matchDept && matchStatus && matchSearch;
  });

  const totalPages = Math.max(Math.ceil(filtered.length / pageSize), 1);
  const paginatedUsers = filtered.slice((page - 1) * pageSize, page * pageSize);

  const activeFilters: ActiveFilterItem[] = [];
  if (roleFilter !== 'ALL') activeFilters.push({ key: 'role', label: 'Role', value: roleFilter, onRemove: () => { setRoleFilter('ALL'); setPage(1); } });
  if (deptFilter !== 'ALL') activeFilters.push({ key: 'dept', label: 'Dept', value: deptFilter, onRemove: () => { setDeptFilter('ALL'); setPage(1); } });
  if (statusFilter !== 'ALL') activeFilters.push({ key: 'status', label: 'Status', value: statusFilter, onRemove: () => { setStatusFilter('ALL'); setPage(1); } });
  if (search) activeFilters.push({ key: 'search', label: 'Cari', value: search, onRemove: () => { setSearch(''); setPage(1); } });

  const activeCount = users.filter((u) => u.isActive).length;
  const adminCount = users.filter((u) => u.role === 'ADMIN').length;
  const salesCount = users.filter((u) => u.role === 'SALES').length;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Team & Access Control"
        description="Kelola anggota tim, departemen, status akun, dan penugasan Dynamic Roles & Permissions."
        actions={
          isAdmin ? (
            <>
              <Link
                href="/settings/team/departments"
                className="h-8 px-3 rounded-md bg-white border border-zinc-200 hover:border-zinc-300 text-xs font-medium text-zinc-700 inline-flex items-center gap-1.5 transition"
              >
                <Building2 className="w-3.5 h-3.5" />
                Departments
              </Link>
              <Link
                href="/settings/team/roles"
                className="h-8 px-3 rounded-md bg-white border border-zinc-200 hover:border-zinc-300 text-xs font-medium text-zinc-700 inline-flex items-center gap-1.5 transition"
              >
                <KeyRound className="w-3.5 h-3.5" />
                Roles & Permissions
              </Link>
              <Link
                href="/settings/team/new"
                className="h-8 px-3 rounded-md bg-indigo-600 hover:bg-indigo-700 text-xs font-medium text-white inline-flex items-center gap-1.5 transition"
              >
                <Plus className="w-3.5 h-3.5" />
                Tambah Anggota
              </Link>
            </>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-[11px] text-zinc-500 bg-white border border-zinc-200 px-2.5 h-8 rounded-md">
              <Lock className="w-3 h-3" /> Read-only (Admin required)
            </span>
          )
        }
      />

      {/* KPI Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <MetricTile label="Total Anggota" value={users.length} icon={<Users className="w-4 h-4" />} />
        <MetricTile
          label="Akun Aktif"
          value={activeCount}
          delta={`${users.length - activeCount} suspended`}
          deltaTone={activeCount === users.length ? 'positive' : 'neutral'}
        />
        <MetricTile label="Admin" value={adminCount} delta="Full Access" icon={<Shield className="w-4 h-4" />} />
        <MetricTile label="Sales & Marketing" value={users.length - adminCount} subtext={`${salesCount} sales`} />
      </div>

      {/* Filter Bar */}
      <div className="space-y-2">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            <button
              onClick={() => { setRoleFilter('ALL'); setPage(1); }}
              className={`h-7 px-3 rounded-md text-[11px] font-medium border transition cursor-pointer ${
                roleFilter === 'ALL'
                  ? 'bg-zinc-900 border-zinc-900 text-white'
                  : 'bg-white border-zinc-200 text-zinc-600 hover:text-zinc-900'
              }`}
            >
              Semua Role
            </button>
            {roles.map((r) => (
              <button
                key={r.id}
                onClick={() => { setRoleFilter(r.name); setPage(1); }}
                className={`h-7 px-3 rounded-md text-[11px] font-medium font-mono border transition cursor-pointer ${
                  roleFilter === r.name
                    ? 'bg-zinc-900 border-zinc-900 text-white'
                    : 'bg-white border-zinc-200 text-zinc-600 hover:text-zinc-900'
                }`}
              >
                {r.name}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="w-44">
              <SearchableSelect
                compact
                options={departments.map((d) => ({ value: d.name, label: d.name }))}
                value={deptFilter === 'ALL' ? '' : deptFilter}
                onChange={(val) => { setDeptFilter(val || 'ALL'); setPage(1); }}
                emptyOptionLabel="Semua Departemen"
                searchPlaceholder="Cari departemen..."
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => { setStatusFilter(e.target.value as 'ALL' | 'ACTIVE' | 'SUSPENDED'); setPage(1); }}
              className="h-8 bg-white border border-zinc-200 rounded-md px-2.5 text-[12px] text-zinc-700"
            >
              <option value="ALL">Semua Status</option>
              <option value="ACTIVE">Active</option>
              <option value="SUSPENDED">Suspended</option>
            </select>
            <div className="relative w-full sm:w-56">
              <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Cari nama, email, jabatan..."
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                className="w-full h-8 bg-white border border-zinc-200 rounded-md pl-8 pr-3 text-[12px] text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>
        </div>

        <ActiveFilterChips
          filters={activeFilters}
          onClearAll={() => {
            setRoleFilter('ALL');
            setDeptFilter('ALL');
            setStatusFilter('ALL');
            setSearch('');
            setPage(1);
          }}
        />
      </div>

      {loadError && (
        <div className="bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-md px-4 py-3">
          {loadError}
        </div>
      )}

      {/* Enterprise Table */}
      <Panel className="overflow-hidden">
        {loading ? (
          <TableSkeleton rows={5} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[12px]">
              <thead className="bg-zinc-50 text-zinc-500 border-b border-zinc-200 uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Anggota</th>
                  <th className="px-4 py-2.5 font-medium">Jabatan & Departemen</th>
                  <th className="px-4 py-2.5 font-medium">Dynamic Role</th>
                  <th className="px-4 py-2.5 font-medium">Status</th>
                  <th className="px-4 py-2.5 font-medium text-right">Aset CRM</th>
                  <th className="px-4 py-2.5 font-medium">Bergabung</th>
                  <th className="px-4 py-2.5 font-medium text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {paginatedUsers.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-xs text-zinc-400">
                      Tidak ada anggota tim ditemukan.
                    </td>
                  </tr>
                ) : (
                  paginatedUsers.map((u) => {
                    const initials = u.name
                      .split(' ')
                      .slice(0, 2)
                      .map((p) => p[0])
                      .join('')
                      .toUpperCase();
                    const isSelf = currentUser?.id === u.id;
                    const displayRole = u.customRole?.name || u.role;
                    return (
                      <tr key={u.id} className="hover:bg-zinc-50/80 transition">
                        <td className="px-4 py-2.5">
                          <div className="flex items-center gap-2.5">
                            <div className="w-7 h-7 rounded-md bg-zinc-100 border border-zinc-200 flex items-center justify-center text-[10px] font-semibold text-zinc-700 shrink-0">
                              {initials}
                            </div>
                            <div>
                              <div className="font-medium text-zinc-900 flex items-center gap-2">
                                <Link href={`/settings/team/${u.id}`} className="hover:text-indigo-600 transition">
                                  {u.name}
                                </Link>
                                {isSelf && (
                                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                                    YOU
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] font-mono text-zinc-500">{u.email}</div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="text-zinc-800">{u.jobTitle || '—'}</div>
                          <div className="text-[11px] text-zinc-500">{u.department || '—'}</div>
                        </td>
                        <td className="px-4 py-2.5">
                          <StatusBadge
                            label={displayRole}
                            tone={u.role === 'ADMIN' ? 'accent' : u.role === 'SALES' ? 'info' : 'warning'}
                          />
                        </td>
                        <td className="px-4 py-2.5">
                          <StatusBadge
                            label={u.isActive ? 'Active' : 'Suspended'}
                            tone={u.isActive ? 'success' : 'danger'}
                          />
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums text-zinc-600 text-[11px]">
                          {u._count.contacts}c · {u._count.deals}d · {u._count.tasks}t
                        </td>
                        <td className="px-4 py-2.5 font-mono text-[11px] text-zinc-500 tabular-nums">
                          {formatDateShort(u.createdAt)}
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          {isAdmin ? (
                            <div className="inline-flex items-center gap-1">
                              <Link
                                href={`/settings/team/${u.id}`}
                                title="Kelola anggota"
                                className="p-1.5 rounded hover:bg-zinc-100 text-zinc-400 hover:text-zinc-900"
                              >
                                <Settings2 className="w-3.5 h-3.5" />
                              </Link>
                              {!isSelf && (
                                <button
                                  onClick={() => handleDelete(u)}
                                  title="Hapus anggota"
                                  className="p-1.5 rounded hover:bg-rose-50 text-zinc-400 hover:text-rose-600 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          ) : (
                            <span className="text-[11px] text-zinc-400">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}
        <EnterprisePagination
          meta={{ page, pageSize, total: filtered.length, totalPages }}
          onPageChange={(p) => setPage(p)}
          onPageSizeChange={(s) => { setPageSize(s); setPage(1); }}
        />
      </Panel>
    </div>
  );
}
