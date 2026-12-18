'use client';

import { useEffect, useState, useCallback, use } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Trash2, ShieldCheck, CheckCircle2, Activity } from 'lucide-react';
import { PERMISSION_CATALOG } from '@/lib/rbac';
import { formatDateShort } from '@/lib/format';
import {
  PageHeader,
  Panel,
  PanelHeader,
  StatusBadge,
  TableSkeleton,
} from '@/components/ui/EnterprisePrimitives';
import { SearchableSelect } from '@/components/ui/SearchableSelect';

interface RoleOption {
  id: string;
  name: string;
  description: string | null;
  baseRole: 'ADMIN' | 'SALES' | 'MARKETING';
  permissions: string[];
}

interface UserDetail {
  id: string;
  name: string;
  email: string;
  role: 'ADMIN' | 'SALES' | 'MARKETING';
  customRoleId: string | null;
  jobTitle: string | null;
  department: string | null;
  departmentId: string | null;
  isActive: boolean;
  createdAt: string;
  _count: { contacts: number; deals: number; tasks: number; activities: number };
}

export default function TeamMemberDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const [user, setUser] = useState<UserDetail | null>(null);
  const [roles, setRoles] = useState<RoleOption[]>([]);
  const [departments, setDepartments] = useState<{ id: string; name: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [form, setForm] = useState({
    name: '',
    email: '',
    jobTitle: '',
    departmentId: '',
    customRoleId: '',
    isActive: true,
    password: '',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    const [uRes, rRes, dRes] = await Promise.all([
      fetch(`/api/admin/users/${id}`),
      fetch('/api/admin/roles'),
      fetch('/api/admin/departments'),
    ]);
    if (rRes.ok) {
      const rData = await rRes.json();
      setRoles(rData.roles);
    }
    if (dRes.ok) {
      const dData = await dRes.json();
      setDepartments(dData.departments);
    }
    if (uRes.ok) {
      const uData = await uRes.json();
      const u: UserDetail = uData.user;
      setUser(u);
      setForm({
        name: u.name,
        email: u.email,
        jobTitle: u.jobTitle || '',
        departmentId: u.departmentId || '',
        customRoleId: u.customRoleId || '',
        isActive: u.isActive,
        password: '',
      });
    }
    setLoading(false);
  }, [id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const selectedRole =
    roles.find((r) => r.id === form.customRoleId) ||
    roles.find((r) => r.name === user?.role);
  const activePerms = new Set(selectedRole?.permissions || []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSavedBanner(false);
    setErrorMsg('');

    const res = await fetch(`/api/admin/users/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });
    const json = await res.json();
    setSaving(false);

    if (!res.ok) {
      setErrorMsg(json.error || 'Gagal menyimpan perubahan');
      return;
    }

    setSavedBanner(true);
    setForm((f) => ({ ...f, password: '' }));
    loadData();
  }

  async function handleDelete() {
    if (!user) return;
    if (!confirm(`Hapus akun ${user.name} (${user.email})?`)) return;
    const res = await fetch(`/api/admin/users/${id}`, { method: 'DELETE' });
    const json = await res.json();
    if (!res.ok) {
      setErrorMsg(json.error || 'Gagal menghapus pengguna');
      return;
    }
    router.push('/settings/team');
    router.refresh();
  }

  if (loading) return <Panel><TableSkeleton rows={6} /></Panel>;
  if (!user) return <div className="p-6 text-sm text-rose-600">Anggota tidak ditemukan.</div>;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <Link
          href="/settings/team"
          className="inline-flex items-center gap-1.5 text-xs text-zinc-500 hover:text-zinc-900"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Kembali ke Team & Access
        </Link>
      </div>

      <PageHeader
        title={user.name}
        description={`${user.email} · ${user.jobTitle || 'Anggota Tim'} · Bergabung ${formatDateShort(user.createdAt)}`}
        actions={
          <button
            type="button"
            onClick={handleDelete}
            className="h-8 px-3 rounded-md bg-rose-50 border border-rose-200 hover:bg-rose-100 text-xs font-medium text-rose-700 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" /> Hapus Akun
          </button>
        }
      />

      {savedBanner && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-md px-4 py-2.5">
          Data anggota tim dan role berhasil diperbarui.
        </div>
      )}
      {errorMsg && (
        <div className="bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-md px-4 py-2.5">
          {errorMsg}
        </div>
      )}

      <form onSubmit={handleSave} className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
        <div className="lg:col-span-2 space-y-5">
          <Panel>
            <PanelHeader title="Profil & Status Akun" />
            <div className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-medium text-zinc-600 mb-1.5">Nama Lengkap *</label>
                  <input
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full h-9 bg-white border border-zinc-200 rounded-md px-3 text-[13px] text-zinc-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-zinc-600 mb-1.5">Email *</label>
                  <input
                    type="email"
                    required
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="w-full h-9 bg-white border border-zinc-200 rounded-md px-3 text-[13px] text-zinc-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-medium text-zinc-600 mb-1.5">Jabatan</label>
                  <input
                    value={form.jobTitle}
                    onChange={(e) => setForm({ ...form, jobTitle: e.target.value })}
                    className="w-full h-9 bg-white border border-zinc-200 rounded-md px-3 text-[13px] text-zinc-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-zinc-600 mb-1.5">Departemen</label>
                  <SearchableSelect
                    options={departments.map((d) => ({ value: d.id, label: d.name }))}
                    value={form.departmentId}
                    onChange={(val) => setForm({ ...form, departmentId: val })}
                    emptyOptionLabel="— Tanpa Departemen —"
                    searchPlaceholder="Cari departemen..."
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-medium text-zinc-600 mb-1.5">
                    Reset Password (Opsional)
                  </label>
                  <input
                    type="password"
                    placeholder="Kosongkan jika tidak diubah"
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    className="w-full h-9 bg-white border border-zinc-200 rounded-md px-3 text-[13px] text-zinc-900"
                  />
                </div>
                <div className="flex items-end pb-1.5">
                  <label className="flex items-center gap-2 text-xs text-zinc-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.isActive}
                      onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                      className="rounded border-zinc-300"
                    />
                    <span>Akun Aktif (dapat login & menerima assignment)</span>
                  </label>
                </div>
              </div>
            </div>
          </Panel>

          <Panel>
            <PanelHeader
              title="Dynamic Role & Hak Akses"
              right={
                <Link href="/settings/team/roles" className="text-[11px] font-medium text-indigo-600 hover:text-indigo-700">
                  Edit Matriks Permission →
                </Link>
              }
            />
            <div className="p-5 grid grid-cols-1 sm:grid-cols-3 gap-3">
              {roles.map((r) => {
                const selected = form.customRoleId === r.id || (!form.customRoleId && r.name === user.role);
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setForm({ ...form, customRoleId: r.id })}
                    className={`text-left p-3.5 rounded-lg border transition cursor-pointer ${
                      selected
                        ? 'bg-indigo-50/70 border-indigo-500 ring-1 ring-indigo-500/30'
                        : 'bg-white border-zinc-200 hover:border-zinc-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[12px] font-semibold text-zinc-950">{r.name}</span>
                      <StatusBadge label={`${r.permissions.length} izin`} tone={selected ? 'accent' : 'neutral'} />
                    </div>
                    <p className="text-[11px] text-zinc-500 mt-1.5 line-clamp-2">
                      {r.description || 'Custom role'}
                    </p>
                  </button>
                );
              })}
            </div>
          </Panel>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="h-9 px-5 rounded-md bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-xs font-medium text-white cursor-pointer"
            >
              {saving ? 'Menyimpan...' : 'Simpan Perubahan'}
            </button>
          </div>
        </div>

        {/* Right Column: Owned Assets & Permissions */}
        <div className="space-y-4">
          <Panel>
            <PanelHeader title="Kepemilikan Aset CRM" right={<Activity className="w-4 h-4 text-zinc-400" />} />
            <div className="p-4 space-y-2 text-[12px]">
              <div className="flex justify-between">
                <span className="text-zinc-500">Status Akun</span>
                <StatusBadge label={user.isActive ? 'Active' : 'Suspended'} tone={user.isActive ? 'success' : 'danger'} />
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">Kontak Dikelola</span>
                <span className="font-mono text-zinc-900">{user._count.contacts}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">Deals Aktif</span>
                <span className="font-mono text-zinc-900">{user._count.deals}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">Follow-up Tasks</span>
                <span className="font-mono text-zinc-900">{user._count.tasks}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">Log Aktivitas</span>
                <span className="font-mono text-zinc-900">{user._count.activities}</span>
              </div>
            </div>
          </Panel>

          <Panel>
            <PanelHeader
              title="Izin Aktif"
              subtitle={selectedRole ? `Role: ${selectedRole.name}` : ''}
              right={<ShieldCheck className="w-4 h-4 text-zinc-400" />}
            />
            <div className="p-4 space-y-3">
              {PERMISSION_CATALOG.map((grp) => (
                <div key={grp.group} className="space-y-1">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                    {grp.group}
                  </div>
                  {grp.permissions.map((perm) => {
                    const has = activePerms.has(perm.key);
                    return (
                      <div
                        key={perm.key}
                        className={`flex items-center gap-2 text-[11px] ${
                          has ? 'text-zinc-800' : 'text-zinc-400 line-through'
                        }`}
                      >
                        <CheckCircle2 className={`w-3.5 h-3.5 shrink-0 ${has ? 'text-emerald-600' : 'text-zinc-300'}`} />
                        <span>{perm.label}</span>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </Panel>
        </div>
      </form>
    </div>
  );
}
