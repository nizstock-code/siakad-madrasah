import { useState, type FormEvent } from 'react';
import { Info } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { useToast } from '../context/ToastContext';
import { ROLE_META } from '../lib/constants';
import { penggunaUpdateSchema } from '../lib/validation';
import type { Pengguna, RoleKey } from '../types/database';
import { EmptyState } from '../components/ui/EmptyState';
import { Modal } from '../components/ui/Modal';

export function PenggunaPage() {
  const { authUser } = useAuth();
  const { data, updateRow } = useData();
  const { showToast } = useToast();

  const [editing, setEditing] = useState<Pengguna | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    nama: '',
    username: '',
    role: 'guru' as RoleKey,
    kelas_binaan: '',
    mapel_ampu: '',
    is_active: true,
  });

  const openEdit = (u: Pengguna) => {
    setEditing(u);
    setForm({
      nama: u.nama,
      username: u.username || '',
      role: u.role,
      kelas_binaan: u.kelas_binaan || '',
      mapel_ampu: u.mapel_ampu || '',
      is_active: u.is_active,
    });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const parsed = penggunaUpdateSchema.safeParse(form);
    if (!parsed.success) {
      showToast(parsed.error.issues[0]?.message || 'Periksa kembali data pengguna.', 'error');
      return;
    }

    setSaving(true);
    try {
      await updateRow('pengguna', editing.id, {
        ...parsed.data,
        username: parsed.data.username ? parsed.data.username : null,
      });
      showToast('Peran dan lingkup tugas pengguna berhasil diperbarui.');
      setEditing(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memperbarui pengguna.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-[#23213D]">Manajemen Pengguna & Role</h1>
        <p className="text-sm text-[#6E6D86]">
          Atur peran 6 aktor, kelas binaan wali kelas, dan mapel ampu guru. Perubahan langsung aktif
          pada kebijakan RLS database.
        </p>
      </div>

      <div className="rounded-2xl bg-[#E7F1FF]/80 border border-[#5CA6F6]/30 p-4 text-xs text-[#1E3A8A] flex items-start gap-2.5">
        <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#2563EB]" />
        <p className="leading-relaxed">
          Demi keamanan, pembuatan akun login (email & kata sandi) dikelola di{' '}
          <strong>Supabase Dashboard → Authentication → Users</strong> (atau Edge Function admin).
          Setelah user dibuat, profilnya otomatis muncul di sini dengan role default{' '}
          <code className="font-mono bg-white/70 px-1 rounded">guru</code> dan dapat Anda ubah.
        </p>
      </div>

      <div className="soft-card p-5 overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[740px]">
          <thead>
            <tr className="text-[11px] uppercase text-[#6E6D86] border-b border-[#F0F0F7]">
              <th className="py-3 px-4 font-bold">Nama</th>
              <th className="py-3 px-4 font-bold">Email</th>
              <th className="py-3 px-4 font-bold">Role</th>
              <th className="py-3 px-4 font-bold">Lingkup Tugas</th>
              <th className="py-3 px-4 font-bold">Status</th>
              <th className="py-3 px-4 font-bold text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F4F4FA] text-sm">
            {data.pengguna.length > 0 ? (
              data.pengguna.map((u) => {
                const meta = ROLE_META[u.role] || ROLE_META.guru;
                const isSelf = authUser?.id === u.id;
                return (
                  <tr key={u.id} className="hover:bg-[#F9F9FE]">
                    <td className="py-3 px-4 font-bold text-[#23213D]">
                      {u.nama}{' '}
                      {isSelf && (
                        <span className="ml-1 text-[10px] font-bold text-[#6D58C8]">(Anda)</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs text-[#6E6D86] font-mono">{u.email}</td>
                    <td className="py-3 px-4">
                      <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${meta.color}`}>
                        {meta.label}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-xs text-[#6E6D86]">
                      {u.kelas_binaan ? `Wali ${u.kelas_binaan}` : ''}
                      {u.kelas_binaan && u.mapel_ampu ? ' • ' : ''}
                      {u.mapel_ampu ? `Mapel ${u.mapel_ampu}` : ''}
                      {!u.kelas_binaan && !u.mapel_ampu ? '-' : ''}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                          u.is_active
                            ? 'bg-[#E6FAF2] text-[#059669]'
                            : 'bg-[#FFEBE5] text-[#E11D48]'
                        }`}
                      >
                        {u.is_active ? 'Aktif' : 'Nonaktif'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => openEdit(u)}
                        className="px-3 py-1.5 rounded-xl bg-[#E7F1FF] text-[#2563EB] text-xs font-bold hover:bg-[#D4E6FF]"
                      >
                        Atur Role
                      </button>
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan={6}>
                  <EmptyState title="Belum ada profil pengguna" />
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <Modal
        open={editing !== null}
        onClose={() => setEditing(null)}
        title="Atur Role & Lingkup Pengguna"
        subtitle={editing?.email}
      >
        <form onSubmit={(e) => void handleSubmit(e)} className="p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#6E6D86] mb-1">Nama Lengkap *</label>
              <input
                required
                value={form.nama}
                onChange={(e) => setForm({ ...form, nama: e.target.value })}
                className="w-full px-4 py-2.5 rounded-2xl bg-[#F3F4FA] text-sm outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#6E6D86] mb-1">Username</label>
              <input
                value={form.username}
                onChange={(e) => setForm({ ...form, username: e.target.value })}
                className="w-full px-4 py-2.5 rounded-2xl bg-[#F3F4FA] text-sm font-mono outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#6E6D86] mb-1">Role / Peran</label>
            <select
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value as RoleKey })}
              className="w-full px-4 py-2.5 rounded-2xl bg-[#F3F4FA] text-sm outline-none"
            >
              {(Object.keys(ROLE_META) as RoleKey[]).map((r) => (
                <option key={r} value={r}>
                  {ROLE_META[r].label} — {ROLE_META[r].short}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#6E6D86] mb-1">
                Kelas Binaan (Wali Kelas)
              </label>
              <input
                list="kelas-binaan-list"
                placeholder="Contoh: XII IPA 1"
                value={form.kelas_binaan}
                onChange={(e) => setForm({ ...form, kelas_binaan: e.target.value })}
                className="w-full px-4 py-2.5 rounded-2xl bg-[#F3F4FA] text-sm outline-none"
              />
              <datalist id="kelas-binaan-list">
                {data.kelas.map((k) => (
                  <option key={k.id} value={k.nama_kelas} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#6E6D86] mb-1">
                Mapel Ampu (Guru / Wali)
              </label>
              <input
                placeholder="Contoh: Matematika"
                value={form.mapel_ampu}
                onChange={(e) => setForm({ ...form, mapel_ampu: e.target.value })}
                className="w-full px-4 py-2.5 rounded-2xl bg-[#F3F4FA] text-sm outline-none"
              />
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-xs font-bold text-[#23213D] cursor-pointer">
            <input
              type="checkbox"
              checked={form.is_active}
              onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
              className="w-4 h-4 rounded"
            />
            Akun aktif (izinkan akses ke aplikasi)
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="px-5 py-2.5 rounded-full bg-[#F3F4FA] text-[#6E6D86] text-xs font-bold"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-full bg-[#846EDE] hover:bg-[#6D58C8] text-white text-xs font-bold shadow-md disabled:opacity-60"
            >
              {saving ? 'Menyimpan...' : 'Simpan Perubahan'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
