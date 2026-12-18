'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { ArrowLeft, Plus, Shield, Trash2, Check, Save, X } from 'lucide-react';
import { ALL_PERMISSION_KEYS, PERMISSION_CATALOG } from '@/lib/rbac';
import { PageHeader, Panel, PanelHeader, StatusBadge } from '@/components/ui/EnterprisePrimitives';

interface DynamicRole {
  id: string;
  name: string;
  description: string | null;
  isSystem: boolean;
  permissions: string[];
  _count: { users: number };
}

export default function RolesMatrixPage() {
  const [roles, setRoles] = useState<DynamicRole[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editingPerms, setEditingPerms] = useState<string[]>([]);
  const [editingDesc, setEditingDesc] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);

  const [showNewForm, setShowNewForm] = useState(false);
  const [createError, setCreateError] = useState('');
  const [newRole, setNewRole] = useState({
    name: '',
    description: '',
    permissions: [] as string[],
  });

  const loadRoles = useCallback(async () => {
    const res = await fetch('/api/admin/roles');
    if (res.ok) {
      const data = await res.json();
      setRoles(data.roles);
      if (data.roles.length > 0 && !selectedId) {
        const first = data.roles[0];
        setSelectedId(first.id);
        setEditingPerms(first.permissions);
        setEditingDesc(first.description || '');
      }
    }
  }, [selectedId]);

  useEffect(() => {
    loadRoles();
  }, [loadRoles]);

  const selectedRole = roles.find((r) => r.id === selectedId) || null;

  function selectRole(role: DynamicRole) {
    setSelectedId(role.id);
    setEditingPerms(role.permissions);
    setEditingDesc(role.description || '');
    setSavedBanner(false);
  }

  function togglePermission(key: string) {
    setEditingPerms((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
    setSavedBanner(false);
  }

  function toggleNewRolePerm(key: string) {
    setNewRole((prev) => ({
      ...prev,
      permissions: prev.permissions.includes(key)
        ? prev.permissions.filter((k) => k !== key)
        : [...prev.permissions, key],
    }));
  }

  async function handleSavePermissions() {
    if (!selectedRole) return;
    setSaving(true);
    setSavedBanner(false);
    const res = await fetch(`/api/admin/roles/${selectedRole.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        description: editingDesc,
        permissions: editingPerms,
      }),
    });
    setSaving(false);
    if (res.ok) {
      setSavedBanner(true);
      loadRoles();
    }
  }

  async function handleCreateRole(e: React.FormEvent) {
    e.preventDefault();
    setCreateError('');
    const res = await fetch('/api/admin/roles', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newRole),
    });
    const data = await res.json();
    if (!res.ok) {
      setCreateError(data.error || 'Gagal membuat role');
      return;
    }
    setShowNewForm(false);
    setNewRole({ name: '', description: '', permissions: [] });
    await loadRoles();
    selectRole(data.role);
  }

  async function handleDeleteRole(role: DynamicRole) {
    if (role.isSystem) return;
    if (!confirm(`Hapus custom role ${role.name}?`)) return;
    const res = await fetch(`/api/admin/roles/${role.id}`, { method: 'DELETE' });
    if (res.ok) {
      setSelectedId(null);
      loadRoles();
    }
  }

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
        title="Dynamic Roles & Permission Matrix"
        description="Setiap role memiliki daftar permission independen. Buat role baru dan pilih izinnya secara langsung."
        actions={
          <button
            onClick={() => {
              setCreateError('');
              setShowNewForm(!showNewForm);
            }}
            className="h-8 px-3 rounded-md bg-indigo-600 hover:bg-indigo-700 text-xs font-medium text-white inline-flex items-center gap-1.5 cursor-pointer"
          >
            {showNewForm ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
            {showNewForm ? 'Tutup Form' : 'Buat Role Baru'}
          </button>
        }
      />

      {showNewForm && (
        <Panel>
          <PanelHeader
            title="Buat Dynamic Role Baru"
            subtitle="Tentukan nama role dan pilih langsung permission yang dimiliki"
          />
          <form onSubmit={handleCreateRole} className="p-5 space-y-5">
            {createError && (
              <div className="bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-md px-3 py-2">
                {createError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] font-medium text-zinc-600 mb-1.5">Nama Role *</label>
                <input
                  required
                  placeholder="Contoh: SUPPORT_LEAD, FINANCE, SOCIAL_ADMIN"
                  value={newRole.name}
                  onChange={(e) => setNewRole({ ...newRole, name: e.target.value })}
                  className="w-full h-9 bg-white border border-zinc-200 rounded-md px-3 text-[12px] font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-zinc-600 mb-1.5">Deskripsi</label>
                <input
                  placeholder="Ringkasan tanggung jawab role ini..."
                  value={newRole.description}
                  onChange={(e) => setNewRole({ ...newRole, description: e.target.value })}
                  className="w-full h-9 bg-white border border-zinc-200 rounded-md px-3 text-[12px]"
                />
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                  Pilih Permissions ({newRole.permissions.length}/{ALL_PERMISSION_KEYS.length})
                </span>
                <div className="flex gap-2 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setNewRole({ ...newRole, permissions: ALL_PERMISSION_KEYS })}
                    className="text-indigo-600 hover:text-indigo-700 cursor-pointer"
                  >
                    Pilih Semua
                  </button>
                  <span className="text-zinc-300">|</span>
                  <button
                    type="button"
                    onClick={() => setNewRole({ ...newRole, permissions: [] })}
                    className="text-zinc-500 hover:text-zinc-800 cursor-pointer"
                  >
                    Kosongkan
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-zinc-50 border border-zinc-200 rounded-lg p-4">
                {PERMISSION_CATALOG.map((grp) => (
                  <div key={grp.group} className="space-y-2">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                      {grp.group}
                    </div>
                    <div className="space-y-1.5">
                      {grp.permissions.map((perm) => {
                        const checked = newRole.permissions.includes(perm.key);
                        return (
                          <button
                            key={perm.key}
                            type="button"
                            onClick={() => toggleNewRolePerm(perm.key)}
                            className={`w-full text-left p-2 rounded-md border transition cursor-pointer flex items-start gap-2 ${
                              checked
                                ? 'bg-white border-indigo-300 ring-1 ring-indigo-500/20'
                                : 'bg-white border-zinc-200 hover:border-zinc-300'
                            }`}
                          >
                            <div
                              className={`w-4 h-4 rounded flex items-center justify-center mt-0.5 shrink-0 border ${
                                checked
                                  ? 'bg-indigo-600 border-indigo-600 text-white'
                                  : 'bg-white border-zinc-300'
                              }`}
                            >
                              {checked && <Check className="w-3 h-3" />}
                            </div>
                            <div>
                              <div className="text-[12px] font-medium text-zinc-900">{perm.label}</div>
                              <div className="text-[10px] text-zinc-500">{perm.description}</div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-zinc-200">
              <button
                type="button"
                onClick={() => setShowNewForm(false)}
                className="h-8 px-3 text-xs text-zinc-500 hover:text-zinc-900 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="h-8 px-4 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium rounded-md cursor-pointer"
              >
                Buat Role
              </button>
            </div>
          </form>
        </Panel>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Role List */}
        <Panel className="lg:col-span-4 divide-y divide-zinc-100 overflow-hidden">
          <PanelHeader title={`Daftar Roles (${roles.length})`} right={<Shield className="w-4 h-4 text-zinc-400" />} />
          {roles.map((r) => {
            const active = r.id === selectedId;
            return (
              <div
                key={r.id}
                onClick={() => selectRole(r)}
                className={`p-3.5 cursor-pointer transition flex items-start justify-between gap-2 ${
                  active ? 'bg-indigo-50/70 border-l-2 border-l-indigo-600' : 'hover:bg-zinc-50'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[12px] font-semibold text-zinc-950 font-mono">{r.name}</span>
                    {r.isSystem && <StatusBadge label="Default" tone="neutral" />}
                  </div>
                  <p className="text-[11px] text-zinc-500 mt-0.5 truncate">{r.description || 'Custom role'}</p>
                  <div className="text-[10px] font-mono text-zinc-400 mt-1">
                    {r.permissions.length} permissions · {r._count.users} users
                  </div>
                </div>
                {!r.isSystem && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteRole(r);
                    }}
                    className="p-1 text-zinc-400 hover:text-rose-600 cursor-pointer"
                    title="Hapus role"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </Panel>

        {/* Right: Permission Matrix */}
        <Panel className="lg:col-span-8">
          {!selectedRole ? (
            <div className="p-8 text-center text-xs text-zinc-400">Pilih role untuk mengatur permissions.</div>
          ) : (
            <>
              <PanelHeader
                title={`Matriks Permission: ${selectedRole.name}`}
                subtitle={`${editingPerms.length} dari ${ALL_PERMISSION_KEYS.length} izin aktif`}
                right={
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleSavePermissions}
                    className="h-8 px-3 rounded-md bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-xs font-medium text-white inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    {saving ? 'Menyimpan...' : 'Simpan Permissions'}
                  </button>
                }
              />

              <div className="p-5 space-y-5">
                {savedBanner && (
                  <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-md px-3.5 py-2">
                    Perubahan matriks permission untuk role <strong>{selectedRole.name}</strong> berhasil disimpan.
                  </div>
                )}

                <div>
                  <label className="block text-[11px] font-medium text-zinc-600 mb-1">Deskripsi Role</label>
                  <input
                    value={editingDesc}
                    onChange={(e) => setEditingDesc(e.target.value)}
                    className="w-full h-8 bg-zinc-50 border border-zinc-200 rounded-md px-3 text-[12px] text-zinc-900"
                  />
                </div>

                <div className="space-y-5">
                  {PERMISSION_CATALOG.map((grp) => (
                    <div key={grp.group} className="space-y-2">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 pb-1 border-b border-zinc-100">
                        {grp.group}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {grp.permissions.map((perm) => {
                          const checked = editingPerms.includes(perm.key);
                          return (
                            <button
                              key={perm.key}
                              type="button"
                              onClick={() => togglePermission(perm.key)}
                              className={`text-left p-2.5 rounded-lg border transition cursor-pointer flex items-start gap-2.5 ${
                                checked
                                  ? 'bg-indigo-50/50 border-indigo-200'
                                  : 'bg-white border-zinc-200 hover:border-zinc-300'
                              }`}
                            >
                              <div
                                className={`w-4 h-4 rounded flex items-center justify-center mt-0.5 shrink-0 border ${
                                  checked
                                    ? 'bg-indigo-600 border-indigo-600 text-white'
                                    : 'bg-white border-zinc-300'
                                }`}
                              >
                                {checked && <Check className="w-3 h-3" />}
                              </div>
                              <div>
                                <div className="text-[12px] font-medium text-zinc-900">{perm.label}</div>
                                <div className="text-[11px] text-zinc-500">{perm.description}</div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </Panel>
      </div>
    </div>
  );
}
