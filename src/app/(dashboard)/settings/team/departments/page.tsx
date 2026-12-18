'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { ArrowLeft, Plus, Building2, Pencil, Trash2, Check, X } from 'lucide-react';
import { formatDateShort } from '@/lib/format';
import { PageHeader, Panel, PanelHeader, TableSkeleton } from '@/components/ui/EnterprisePrimitives';

interface Department {
  id: string;
  name: string;
  description: string | null;
  createdAt: string;
  _count: { users: number };
}

export default function DepartmentsPage() {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  const [showNewForm, setShowNewForm] = useState(false);
  const [newForm, setNewForm] = useState({ name: '', description: '' });
  const [errorMsg, setErrorMsg] = useState('');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({ name: '', description: '' });

  const loadDepartments = useCallback(async () => {
    setLoading(true);
    const res = await fetch('/api/admin/departments');
    if (res.ok) {
      const data = await res.json();
      setDepartments(data.departments);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadDepartments();
  }, [loadDepartments]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg('');
    const res = await fetch('/api/admin/departments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newForm),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || 'Gagal membuat departemen');
      return;
    }
    setShowNewForm(false);
    setNewForm({ name: '', description: '' });
    loadDepartments();
  }

  async function handleSaveEdit(id: string) {
    const res = await fetch(`/api/admin/departments/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(editForm),
    });
    if (res.ok) {
      setEditingId(null);
      loadDepartments();
    }
  }

  async function handleDelete(dept: Department) {
    if (!confirm(`Hapus departemen "${dept.name}"? Anggota di dalamnya akan dilepas dari departemen ini.`)) return;
    const res = await fetch(`/api/admin/departments/${dept.id}`, { method: 'DELETE' });
    if (res.ok) loadDepartments();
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
        title="Dynamic Departments"
        description="Kelola struktur departemen organisasi secara dinamis untuk pengelompokan anggota tim."
        actions={
          <button
            onClick={() => {
              setErrorMsg('');
              setShowNewForm(!showNewForm);
            }}
            className="h-8 px-3 rounded-md bg-indigo-600 hover:bg-indigo-700 text-xs font-medium text-white inline-flex items-center gap-1.5 cursor-pointer"
          >
            {showNewForm ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
            {showNewForm ? 'Tutup Form' : 'Tambah Departemen'}
          </button>
        }
      />

      {showNewForm && (
        <Panel>
          <PanelHeader title="Buat Departemen Baru" />
          <form onSubmit={handleCreate} className="p-4 space-y-3">
            {errorMsg && (
              <div className="bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-md px-3 py-2">
                {errorMsg}
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
              <div>
                <label className="block text-[11px] font-medium text-zinc-600 mb-1">Nama Departemen *</label>
                <input
                  required
                  placeholder="Contoh: Finance & Billing"
                  value={newForm.name}
                  onChange={(e) => setNewForm({ ...newForm, name: e.target.value })}
                  className="w-full h-8 bg-white border border-zinc-200 rounded-md px-2.5 text-[12px]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-zinc-600 mb-1">Deskripsi</label>
                <input
                  placeholder="Tanggung jawab departemen..."
                  value={newForm.description}
                  onChange={(e) => setNewForm({ ...newForm, description: e.target.value })}
                  className="w-full h-8 bg-white border border-zinc-200 rounded-md px-2.5 text-[12px]"
                />
              </div>
              <button
                type="submit"
                className="h-8 px-4 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium rounded-md cursor-pointer"
              >
                Simpan Departemen
              </button>
            </div>
          </form>
        </Panel>
      )}

      <Panel className="overflow-hidden">
        <PanelHeader title={`Daftar Departemen (${departments.length})`} right={<Building2 className="w-4 h-4 text-zinc-400" />} />
        {loading ? (
          <TableSkeleton rows={4} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[12px]">
              <thead className="bg-zinc-50 text-zinc-500 border-b border-zinc-200 uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Nama Departemen</th>
                  <th className="px-4 py-2.5 font-medium">Deskripsi</th>
                  <th className="px-4 py-2.5 font-medium text-right">Jumlah Anggota</th>
                  <th className="px-4 py-2.5 font-medium">Dibuat</th>
                  <th className="px-4 py-2.5 font-medium text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {departments.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-xs text-zinc-400">
                      Belum ada departemen.
                    </td>
                  </tr>
                ) : (
                  departments.map((d) => {
                    const isEditing = editingId === d.id;
                    return (
                      <tr key={d.id} className="hover:bg-zinc-50/80">
                        <td className="px-4 py-2.5 font-medium text-zinc-900">
                          {isEditing ? (
                            <input
                              value={editForm.name}
                              onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                              className="h-7 bg-white border border-zinc-300 rounded px-2 text-[12px] w-full"
                            />
                          ) : (
                            d.name
                          )}
                        </td>
                        <td className="px-4 py-2.5 text-zinc-500">
                          {isEditing ? (
                            <input
                              value={editForm.description}
                              onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                              className="h-7 bg-white border border-zinc-300 rounded px-2 text-[12px] w-full"
                            />
                          ) : (
                            d.description || '—'
                          )}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums text-zinc-700">
                          {d._count.users}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-[11px] text-zinc-500 tabular-nums">
                          {formatDateShort(d.createdAt)}
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          {isEditing ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                onClick={() => handleSaveEdit(d.id)}
                                className="p-1.5 rounded hover:bg-emerald-50 text-emerald-600 cursor-pointer"
                                title="Simpan"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => setEditingId(null)}
                                className="p-1.5 rounded hover:bg-zinc-100 text-zinc-500 cursor-pointer"
                                title="Batal"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1">
                              <button
                                onClick={() => {
                                  setEditingId(d.id);
                                  setEditForm({ name: d.name, description: d.description || '' });
                                }}
                                className="p-1.5 rounded hover:bg-zinc-100 text-zinc-400 hover:text-zinc-900 cursor-pointer"
                                title="Edit departemen"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => handleDelete(d)}
                                className="p-1.5 rounded hover:bg-rose-50 text-zinc-400 hover:text-rose-600 cursor-pointer"
                                title="Hapus departemen"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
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
      </Panel>
    </div>
  );
}
