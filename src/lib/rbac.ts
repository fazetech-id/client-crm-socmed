export interface PermissionDef {
  key: string;
  label: string;
  description: string;
}

export interface PermissionGroup {
  group: string;
  permissions: PermissionDef[];
}

export const PERMISSION_CATALOG: PermissionGroup[] = [
  {
    group: 'CRM & Sales Pipeline',
    permissions: [
      { key: 'crm.contacts.read', label: 'Lihat Kontak & Leads', description: 'Melihat direktori dan detail profil pelanggan' },
      { key: 'crm.contacts.write', label: 'Buat & Edit Kontak', description: 'Menambah dan memperbarui data kontak serta tags' },
      { key: 'crm.contacts.delete', label: 'Hapus Kontak', description: 'Menghapus permanen record kontak dari database' },
      { key: 'crm.deals.read', label: 'Lihat Sales Pipeline', description: 'Mengakses Kanban board dan tabel deals' },
      { key: 'crm.deals.write', label: 'Kelola Deals', description: 'Membuat deal dan memindahkan stage pipeline' },
      { key: 'crm.tasks.manage', label: 'Kelola Follow-up Tasks', description: 'Membuat dan menyelesaikan task tindak lanjut' },
    ],
  },
  {
    group: 'Omnichannel Inbox',
    permissions: [
      { key: 'inbox.read', label: 'Baca Percakapan', description: 'Melihat antrean chat masuk dari semua channel' },
      { key: 'inbox.reply', label: 'Balas Chat Pelanggan', description: 'Mengirim balasan keluar ke pelanggan' },
      { key: 'inbox.assign', label: 'Assign & Resolve Chat', description: 'Menetapkan agen dan menutup percakapan' },
      { key: 'inbox.internal_notes', label: 'Catatan Internal', description: 'Menulis catatan internal tim di dalam thread chat' },
    ],
  },
  {
    group: 'Social Media & Channels',
    permissions: [
      { key: 'social.analytics.read', label: 'Lihat Social Analytics', description: 'Mengakses dashboard metrik lintas platform' },
      { key: 'social.metrics.import', label: 'Import Metrik CSV', description: 'Mengunggah atau memperbarui data metrik' },
      { key: 'channels.read', label: 'Lihat Channels', description: 'Melihat daftar koneksi API platform' },
      { key: 'channels.manage', label: 'Kelola Channels & API Keys', description: 'Menghubungkan, edit kredensial, dan menghapus channel' },
    ],
  },
  {
    group: 'Administration & RBAC',
    permissions: [
      { key: 'team.read', label: 'Lihat Anggota Tim', description: 'Melihat daftar user dan departemen' },
      { key: 'team.manage', label: 'Kelola Anggota Tim', description: 'Menambah, edit, suspend, dan menghapus user' },
      { key: 'roles.manage', label: 'Kelola Dynamic Roles', description: 'Membuat role kustom dan mengatur matriks permission' },
    ],
  },
];

export const ALL_PERMISSION_KEYS = PERMISSION_CATALOG.flatMap((g) =>
  g.permissions.map((p) => p.key)
);

export const DEFAULT_ROLE_PERMISSIONS: Record<'ADMIN' | 'SALES' | 'MARKETING', string[]> = {
  ADMIN: ALL_PERMISSION_KEYS,
  SALES: [
    'crm.contacts.read',
    'crm.contacts.write',
    'crm.contacts.delete',
    'crm.deals.read',
    'crm.deals.write',
    'crm.tasks.manage',
    'inbox.read',
    'inbox.reply',
    'inbox.assign',
    'inbox.internal_notes',
    'social.analytics.read',
    'channels.read',
    'team.read',
  ],
  MARKETING: [
    'crm.contacts.read',
    'crm.contacts.write',
    'crm.tasks.manage',
    'inbox.read',
    'inbox.reply',
    'inbox.internal_notes',
    'social.analytics.read',
    'social.metrics.import',
    'channels.read',
    'channels.manage',
    'team.read',
  ],
};
