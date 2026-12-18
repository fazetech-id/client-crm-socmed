'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, ShieldCheck, CheckCircle2, UserPlus } from 'lucide-react';
import { PERMISSION_CATALOG } from '@/lib/rbac';
import { PageHeader, Panel, PanelHeader, StatusBadge } from '@/components/ui/EnterprisePrimitives';
import { SearchableSelect } from '@/components/ui/SearchableSelect';

interface RoleOption {
  id: string;
  name: string;
  description: string | null;
  baseRole: 'ADMIN' | 'SALES' | 'MARKETING';
  permissions: string[];
}

export default function NewTeamMemberPage() {
  const router = useRouter();
  const [roles, setRoles] = useState<RoleOption[]>([]);
  const [departments, setDepartments] = useState<{ id: string; name: string }[]>([]);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    jobTitle: '',
    departmentId: '',
    customRoleId: '',
    isActive: true,
  });

  useEffect(() => {
    Promise.all([fetch('/api/admin/roles'), fetch('/api/admin/departments')]).then(
      async ([rRes, dRes]) => {
        if (rRes.ok) {
          const data = await rRes.json();
          setRoles(data.roles);
          const defaultSales = data.roles.find((r: RoleOption) => r.name === 'SALES') || data.roles[0];
          if (defaultSales) {
            setForm((f) => ({ ...f, customRoleId: defaultSales.id }));
          }
        }
        if (dRes.ok) {
          const dData = await dRes.json();
          setDepartments(dData.departments);
          if (dData.departments.length > 0) {
            setForm((f) => ({ ...f, departmentId: dData.departments[0].id }));
          }
        }
      }
    );
  }, []);

  const selectedRole = roles.find((r) => r.id === form.customRoleId);
  const activePerms = new Set(selectedRole?.permissions || []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg('');
    setSaving(true);

    const res = await fetch('/api/admin/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...form,
        role: selectedRole?.baseRole || 'SALES',
      }),
    });

    const json = await res.json();
    setSaving(false);

    if (!res.ok) {
      setErrorMsg(json.error || 'Gagal menambahkan anggota tim');
      return;
    }

    router.push('/settings/team');
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Link
          href="/settings/team"
          className="inline-flex items-center gap-1.5 text-xs text-zinc-500 hover:text-zinc-900"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Kembali ke Team & Access
        </Link>
      </div>

      <PageHeader
        title="Tambah Anggota Tim"
        description="Buat akun pengguna baru, tentukan departemen, dan tetapkan Dynamic Role RBAC."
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
              title="Identitas & Kredensial Akun"
              subtitle="Informasi dasar pengguna untuk masuk ke PulseCRM"
              right={<UserPlus className="w-4 h-4 text-zinc-400" />}
            />
            <div className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-medium text-zinc-600 mb-1.5">
                    Nama Lengkap *
                  </label>
                  <input
                    required
                    placeholder="Contoh: Nadia Kusuma"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full h-9 bg-white border border-zinc-200 rounded-md px-3 text-[13px] text-zinc-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-zinc-600 mb-1.5">
                    Email Perusahaan *
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="nadia@perusahaan.com"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="w-full h-9 bg-white border border-zinc-200 rounded-md px-3 text-[13px] text-zinc-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-medium text-zinc-600 mb-1.5">
                    Jabatan (Job Title)
                  </label>
                  <input
                    placeholder="Account Executive / Social Specialist"
                    value={form.jobTitle}
                    onChange={(e) => setForm({ ...form, jobTitle: e.target.value })}
                    className="w-full h-9 bg-white border border-zinc-200 rounded-md px-3 text-[13px] text-zinc-900"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-[11px] font-medium text-zinc-600">
                      Departemen
                    </label>
                    <Link href="/settings/team/departments" className="text-[10px] text-indigo-600 hover:underline">
                      Kelola Departemen
                    </Link>
                  </div>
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
                    Password Awal *
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    placeholder="Minimal 6 karakter"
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
                    <span>Aktifkan akun segera setelah dibuat</span>
                  </label>
                </div>
              </div>
            </div>
          </Panel>

          <Panel>
            <PanelHeader
              title="Penugasan Dynamic Role"
              subtitle="Pilih role yang menentukan hak akses pengguna"
              right={
                <Link href="/settings/team/roles" className="text-[11px] font-medium text-indigo-600 hover:text-indigo-700">
                  Kelola Roles & Permissions →
                </Link>
              }
            />
            <div className="p-5 grid grid-cols-1 sm:grid-cols-3 gap-3">
              {roles.map((r) => {
                const selected = form.customRoleId === r.id;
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

          <div className="flex justify-end gap-3">
            <Link
              href="/settings/team"
              className="h-9 px-4 rounded-md border border-zinc-200 bg-white text-xs font-medium text-zinc-700 inline-flex items-center"
            >
              Batal
            </Link>
            <button
              type="submit"
              disabled={saving}
              className="h-9 px-5 rounded-md bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-xs font-medium text-white cursor-pointer"
            >
              {saving ? 'Menyimpan...' : 'Buat Akun Anggota'}
            </button>
          </div>
        </div>

        {/* Right Column: Live Permission Preview */}
        <Panel>
          <PanelHeader
            title="Pratinjau Hak Akses"
            subtitle={selectedRole ? `Role: ${selectedRole.name}` : 'Pilih role'}
            right={<ShieldCheck className="w-4 h-4 text-zinc-400" />}
          />
          <div className="p-4 space-y-4">
            {PERMISSION_CATALOG.map((grp) => {
              const granted = grp.permissions.filter((p) => activePerms.has(p.key));
              return (
                <div key={grp.group} className="space-y-1.5">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                    {grp.group} ({granted.length}/{grp.permissions.length})
                  </div>
                  <div className="space-y-1">
                    {grp.permissions.map((perm) => {
                      const has = activePerms.has(perm.key);
                      return (
                        <div
                          key={perm.key}
                          className={`flex items-center gap-2 text-[11px] ${
                            has ? 'text-zinc-800' : 'text-zinc-400 line-through'
                          }`}
                        >
                          <CheckCircle2
                            className={`w-3.5 h-3.5 shrink-0 ${
                              has ? 'text-emerald-600' : 'text-zinc-300'
                            }`}
                          />
                          <span>{perm.label}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </Panel>
      </form>
    </div>
  );
}
