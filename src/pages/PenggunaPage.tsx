import { useState, type FormEvent } from 'react';
import { AlertTriangle, Info, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { useToast } from '../context/ToastContext';
import { getPrimaryRole, normalizeRoles, ROLE_META, ROLE_PRIORITY } from '../lib/constants';
import { penggunaUpdateSchema } from '../lib/validation';
import type { Pengguna, RoleKey } from '../types/database';
import { EmptyState } from '../components/ui/EmptyState';
import { Modal } from '../components/ui/Modal';

export function PenggunaPage() {
  const { authUser, profile } = useAuth();
  const { data, getGuruById, updateRow } = useData();
  const { showToast } = useToast();

  const [editing, setEditing] = useState<Pengguna | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    nama: '',
    username: '',
    roles: ['guru'] as RoleKey[],
    guru_id: '',
    kelas_binaan: '',
    mapel_ampu: '',
    is_active: true,
  });

  const openEdit = (u: Pengguna) => {
    setEditing(u);
    setForm({
      nama: u.nama,
      username: u.username || '',
      roles: normalizeRoles(u.roles, u.role),
      guru_id: u.guru_id ? String(u.guru_id) : '',
      kelas_binaan: u.kelas_binaan || '',
      mapel_ampu: u.mapel_ampu || '',
      is_active: u.is_active,
    });
  };

  const toggleRole = (rk: RoleKey) => {
    setForm((prev) => {
      const exists = prev.roles.includes(rk);
      const next = exists
        ? prev.roles.filter((r) => r !== rk)
        : [...prev.roles, rk];
      return { ...prev, roles: ROLE_PRIORITY.filter((r) => next.includes(r)) };
    });
  };

  const isEditingSelf = Boolean(editing && (authUser?.id === editing.id || profile?.id === editing.id));
  const willLoseOwnAdmin = isEditingSelf && (!form.roles.includes('admin') || !form.is_active);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    if (form.roles.length === 0) {
      showToast('Pilih minimal 1 peran untuk akun pengguna.', 'error');
      return;
    }

    const parsed = penggunaUpdateSchema.safeParse({
      nama: form.nama,
      username: form.username,
      roles: form.roles,
      guru_id: form.guru_id ? Number(form.guru_id) : null,
      kelas_binaan: form.kelas_binaan,
      mapel_ampu: form.mapel_ampu,
      is_active: form.is_active,
    });
    if (!parsed.success) {
      showToast(parsed.error.issues[0]?.message || 'Periksa kembali data pengguna.', 'error');
      return;
    }

    const normalized = normalizeRoles(parsed.data.roles, null);
    setSaving(true);
    try {
      await updateRow('pengguna', editing.id, {
        ...parsed.data,
        roles: normalized,
        role: getPrimaryRole(normalized),
        username: parsed.data.username ? parsed.data.username : null,
      });
      showToast('Multi-role dan lingkup tugas pengguna berhasil diperbarui.');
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
        <h1 className="text-2xl font-extrabold text-[#23213D]">Manajemen Akun Multi-Role</h1>
        <p className="text-sm text-[#6E6D86]">
          Tetapkan 1 atau beberapa peran sekaligus (misal: Guru + Waka Kurikulum, Guru + Wali
          Kelas) dan tautkan akun ke data guru. Perubahan langsung berlaku di kebijakan RLS.
        </p>
      </div>

      <div className="glass-card rounded-2xl border border-[#5CA6F6]/30 p-4 text-xs text-[#1E3A8A] flex items-start gap-2.5">
        <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#2563EB]" />
        <p className="leading-relaxed">
          Pembuatan akun login (email & kata sandi) dikelola di{' '}
          <strong>Supabase Dashboard → Authentication → Users</strong>. Setiap user baru otomatis
          memiliki <code className="font-mono bg-white/70 px-1 rounded">roles: [&apos;guru&apos;]</code>{' '}
          dan dapat dicentang menjadi multi-role di sini.
        </p>
      </div>

      <div className="glass-card p-5 overflow-x-auto">
        <table className="frosted-table w-full text-left border-collapse min-w-[780px]">
          <thead>
            <tr className="text-[11px] uppercase text-[#6E6D86]">
              <th className="py-3 px-4 font-bold">Nama & Email</th>
              <th className="py-3 px-4 font-bold">Multi-Role Aktif</th>
              <th className="py-3 px-4 font-bold">Tautan Guru</th>
              <th className="py-3 px-4 font-bold">Lingkup Tugas</th>
              <th className="py-3 px-4 font-bold">Status</th>
              <th className="py-3 px-4 font-bold text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="text-sm">
            {data.pengguna.length > 0 ? (
              data.pengguna.map((u) => {
                const roles = normalizeRoles(u.roles, u.role);
                const isSelf = authUser?.id === u.id || profile?.id === u.id;
                const linkedGuru = getGuruById(u.guru_id);
                return (
                  <tr key={u.id}>
                    <td className="py-3 px-4">
                      <div className="font-bold text-[#23213D]">
                        {u.nama}{' '}
                        {isSelf && (
                          <span className="ml-1 text-[10px] font-bold text-[#6D58C8]">(Anda)</span>
                        )}
                      </div>
                      <div className="text-xs text-[#6E6D86] font-mono">{u.email}</div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex flex-wrap gap-1.5">
                        {roles.map((rk) => {
                          const meta = ROLE_META[rk] ?? ROLE_META.guru;
                          return (
                            <span
                              key={rk}
                              className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${meta.color}`}
                            >
                              {meta.label}
                            </span>
                          );
                        })}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs text-[#6E6D86]">
                      {linkedGuru ? (
                        <span className="font-semibold text-[#23213D]">{linkedGuru.nama}</span>
                      ) : (
                        '-'
                      )}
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
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEdit(u)}
                        className="px-3 py-1.5 rounded-xl bg-[#E7F1FF] text-[#2563EB] text-xs font-bold hover:brightness-95 cursor-pointer"
                      >
                        Atur Multi-Role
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
        title="Atur Multi-Role & Lingkup Pengguna"
        subtitle={editing?.email}
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={(e) => void handleSubmit(e)} className="p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#6E6D86] mb-1">Nama Lengkap *</label>
              <input
                required
                value={form.nama}
                onChange={(e) => setForm({ ...form, nama: e.target.value })}
                className="glass-input w-full px-4 py-2.5 rounded-2xl text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#6E6D86] mb-1">Username</label>
              <input
                value={form.username}
                onChange={(e) => setForm({ ...form, username: e.target.value })}
                className="glass-input w-full px-4 py-2.5 rounded-2xl text-sm font-mono"
              />
            </div>
          </div>

          {/* Centang Multi-Role */}
          <div className="space-y-2">
            <div className="text-xs font-bold text-[#6E6D86] flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4" style={{ color: 'var(--brand)' }} />
              <span>Pilih Peran Akun (boleh lebih dari satu — mis. Guru + Waka / Wali Kelas)</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {ROLE_PRIORITY.map((rk) => {
                const meta = ROLE_META[rk];
                const checked = form.roles.includes(rk);
                return (
                  <label
                    key={rk}
                    className="flex items-start gap-2.5 p-3 rounded-2xl border cursor-pointer transition"
                    style={{
                      background: checked ? 'var(--surface-hover)' : 'var(--surface-subtle)',
                      borderColor: checked ? 'var(--brand)' : 'var(--row-divider)',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleRole(rk)}
                      className="w-4 h-4 mt-0.5 rounded shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-[#23213D]">{meta.label}</div>
                      <div className="text-[10.5px] text-[#6E6D86] leading-snug">{meta.short}</div>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#6E6D86] mb-1">
              Tautkan ke Data Guru (opsional — untuk auto-isi Jurnal & Absensi Guru)
            </label>
            <select
              value={form.guru_id}
              onChange={(e) => setForm({ ...form, guru_id: e.target.value })}
              className="glass-input w-full px-4 py-2.5 rounded-2xl text-sm"
            >
              <option value="">Tidak ditautkan</option>
              {data.guru.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.nama} — {g.mapel}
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
                className="glass-input w-full px-4 py-2.5 rounded-2xl text-sm"
              />
              <datalist id="kelas-binaan-list">
                {data.kelas.map((k) => (
                  <option key={k.id} value={k.nama_kelas} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#6E6D86] mb-1">
                Mapel Ampu (Guru / Rangkap)
              </label>
              <input
                placeholder="Contoh: Matematika"
                value={form.mapel_ampu}
                onChange={(e) => setForm({ ...form, mapel_ampu: e.target.value })}
                className="glass-input w-full px-4 py-2.5 rounded-2xl text-sm"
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

          {willLoseOwnAdmin && (
            <div className="p-3 rounded-2xl bg-amber-500/15 border border-amber-500/35 text-xs text-amber-700 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
              <span>
                Peringatan: Anda sedang menghapus peran <strong>TU / Admin</strong> atau menonaktifkan
                akun Anda sendiri. Anda bisa kehilangan akses ke halaman ini.
              </span>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="glass-pill px-5 py-2.5 rounded-full text-xs font-bold cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="btn-brand px-5 py-2.5 rounded-full text-xs font-bold disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'Menyimpan...' : 'Simpan Multi-Role'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
