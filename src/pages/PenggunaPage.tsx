import { useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Eye,
  EyeOff,
  Info,
  Pencil,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { useToast } from '../context/ToastContext';
import { getPrimaryRole, normalizeRoles, ROLE_META, ROLE_PRIORITY } from '../lib/constants';
import { requireSupabase } from '../lib/supabase';
import { penggunaCreateSchema, penggunaUpdateSchema } from '../lib/validation';
import type { Guru, Kelas, Pengguna, RoleKey } from '../types/database';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { Modal } from '../components/ui/Modal';

function suggestUsernameFromName(fullName: string): string {
  // Strip common Indonesian academic prefixes and suffixes after comma
  const beforeComma = fullName.split(',')[0] ?? fullName;
  const cleaned = beforeComma
    .replace(/\b(drs|dra|dr|prof|ir|ust|ustadz|ustadzah|h|hj|kh)\.?\s+/gi, '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, '')
    .split(/\s+/)
    .filter(Boolean);
  if (cleaned.length === 0) return 'guru';
  if (cleaned.length === 1) return cleaned[0].slice(0, 24);
  return `${cleaned[0]}.${cleaned[1]}`.slice(0, 32);
}

function suggestRolesForGuru(guru: Guru, kelasList: Kelas[]): { roles: RoleKey[]; kelasBinaan: string } {
  const jab = (guru.jabatan || '').toLowerCase();
  const roles = new Set<RoleKey>(['guru']);
  let kelasBinaan = '';

  if (jab.includes('waka kurikulum') || jab.includes('wakil kepala kurikulum')) {
    roles.add('waka_kurikulum');
  }
  if (jab.includes('waka kesiswaan') || jab.includes('wakil kepala kesiswaan')) {
    roles.add('waka_kesiswaan');
  }
  if (jab.includes('kepala madrasah') || jab.includes('kepala sekolah')) {
    roles.add('kepsek');
  }
  if (jab.includes('wali kelas')) {
    roles.add('wali_kelas');
    const matched = kelasList.find(
      (k) =>
        jab.includes(k.nama_kelas.toLowerCase()) ||
        (k.wali_kelas && k.wali_kelas.toLowerCase().trim() === guru.nama.toLowerCase().trim())
    );
    if (matched) kelasBinaan = matched.nama_kelas;
  }

  return {
    roles: ROLE_PRIORITY.filter((r) => roles.has(r)),
    kelasBinaan,
  };
}

async function extractEdgeFunctionError(error: unknown, data: unknown): Promise<string> {
  if (data && typeof data === 'object' && 'error' in data) {
    const msg = (data as { error?: unknown }).error;
    if (typeof msg === 'string' && msg.trim()) return msg;
  }
  if (error && typeof error === 'object') {
    const errObj = error as { message?: string; context?: Response };
    if (errObj.context && typeof errObj.context.json === 'function') {
      try {
        const body = (await errObj.context.json()) as { error?: string; message?: string };
        if (body?.error) return body.error;
        if (body?.message) return body.message;
      } catch {
        // Fallback to message
      }
    }
    if (errObj.message) return errObj.message;
  }
  return 'Terjadi kesalahan saat menghubungi server manajemen pengguna.';
}

export function PenggunaPage() {
  const { authUser, profile, canEdit, hasRole, isDemoMode, refreshProfile } = useAuth();
  const { data, getGuruById, insertRow, updateRow, deleteRow, refreshAll } = useData();
  const { showToast } = useToast();

  const isAdminAllowed = canEdit('pengguna') && hasRole('admin');

  const [query, setQuery] = useState('');
  const [modalMode, setModalMode] = useState<'create' | 'edit' | null>(null);
  const [editing, setEditing] = useState<Pengguna | null>(null);
  const [deleting, setDeleting] = useState<Pengguna | null>(null);
  const [saving, setSaving] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const [form, setForm] = useState({
    nama: '',
    email: '',
    username: '',
    password: '',
    roles: ['guru'] as RoleKey[],
    guru_id: '',
    kelas_binaan: '',
    mapel_ampu: '',
    is_active: true,
  });

  const filteredUsers = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return data.pengguna;
    return data.pengguna.filter((u) => {
      const linkedGuru = getGuruById(u.guru_id);
      return (
        u.nama.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.username ?? '').toLowerCase().includes(q) ||
        (u.mapel_ampu ?? '').toLowerCase().includes(q) ||
        (u.kelas_binaan ?? '').toLowerCase().includes(q) ||
        (linkedGuru?.nama ?? '').toLowerCase().includes(q)
      );
    });
  }, [data.pengguna, query, getGuruById]);

  const unlinkedTeachers = useMemo(() => {
    const linkedGuruIds = new Set(
      data.pengguna.filter((u) => u.guru_id !== null).map((u) => Number(u.guru_id))
    );
    const existingNames = new Set(data.pengguna.map((u) => u.nama.toLowerCase().trim()));
    return data.guru.filter(
      (g) =>
        g.status === 'Aktif' &&
        !linkedGuruIds.has(g.id) &&
        !existingNames.has(g.nama.toLowerCase().trim())
    );
  }, [data.guru, data.pengguna]);

  if (!isAdminAllowed) {
    return (
      <div className="glass-card p-8">
        <EmptyState
          icon={ShieldAlert}
          title="Akses Khusus Admin / TU"
          description="Halaman Manajemen Pengguna (tambah, ubah, dan hapus akun) hanya tersedia untuk peran TU / Admin."
        />
      </div>
    );
  }

  const openCreateEmpty = () => {
    setEditing(null);
    setShowPassword(false);
    setForm({
      nama: '',
      email: '',
      username: '',
      password: '',
      roles: ['guru'],
      guru_id: '',
      kelas_binaan: '',
      mapel_ampu: '',
      is_active: true,
    });
    setModalMode('create');
  };

  const openCreateFromGuru = (guru: Guru) => {
    const username = suggestUsernameFromName(guru.nama);
    const { roles, kelasBinaan } = suggestRolesForGuru(guru, data.kelas);
    setEditing(null);
    setShowPassword(false);
    setForm({
      nama: guru.nama,
      email: `${username}@manista.sch.id`,
      username,
      password: '',
      roles,
      guru_id: String(guru.id),
      kelas_binaan: kelasBinaan,
      mapel_ampu: guru.mapel || '',
      is_active: true,
    });
    setModalMode('create');
  };

  const openEdit = (u: Pengguna) => {
    setEditing(u);
    setShowPassword(false);
    setForm({
      nama: u.nama,
      email: u.email,
      username: u.username || '',
      password: '',
      roles: normalizeRoles(u.roles, u.role),
      guru_id: u.guru_id ? String(u.guru_id) : '',
      kelas_binaan: u.kelas_binaan || '',
      mapel_ampu: u.mapel_ampu || '',
      is_active: u.is_active,
    });
    setModalMode('edit');
  };

  const toggleRole = (rk: RoleKey) => {
    setForm((prev) => {
      const exists = prev.roles.includes(rk);
      const next = exists ? prev.roles.filter((r) => r !== rk) : [...prev.roles, rk];
      return { ...prev, roles: ROLE_PRIORITY.filter((r) => next.includes(r)) };
    });
  };

  const handleSelectGuru = (guruIdStr: string) => {
    const nextGuru = guruIdStr ? getGuruById(Number(guruIdStr)) : null;
    setForm((prev) => {
      if (!nextGuru) return { ...prev, guru_id: '' };
      const shouldFillName = modalMode === 'create' && !prev.nama.trim();
      const shouldFillMapel = !prev.mapel_ampu.trim();
      const suggested = suggestRolesForGuru(nextGuru, data.kelas);
      return {
        ...prev,
        guru_id: guruIdStr,
        nama: shouldFillName ? nextGuru.nama : prev.nama,
        mapel_ampu: shouldFillMapel ? nextGuru.mapel : prev.mapel_ampu,
        kelas_binaan: !prev.kelas_binaan.trim() && suggested.kelasBinaan ? suggested.kelasBinaan : prev.kelas_binaan,
      };
    });
  };

  const isEditingSelf = Boolean(
    modalMode === 'edit' && editing && (authUser?.id === editing.id || profile?.id === editing.id)
  );
  const willLoseOwnAdmin = isEditingSelf && (!form.roles.includes('admin') || !form.is_active);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (form.roles.length === 0) {
      showToast('Pilih minimal 1 peran untuk akun pengguna.', 'error');
      return;
    }

    if (modalMode === 'create') {
      const parsed = penggunaCreateSchema.safeParse({
        nama: form.nama,
        email: form.email,
        username: form.username,
        password: form.password,
        roles: form.roles,
        guru_id: form.guru_id ? Number(form.guru_id) : null,
        kelas_binaan: form.kelas_binaan,
        mapel_ampu: form.mapel_ampu,
        is_active: form.is_active,
      });
      if (!parsed.success) {
        showToast(parsed.error.issues[0]?.message || 'Periksa kembali data akun baru.', 'error');
        return;
      }

      const normalized = normalizeRoles(parsed.data.roles, null);
      setSaving(true);
      try {
        if (isDemoMode) {
          await insertRow('pengguna', {
            nama: parsed.data.nama,
            email: parsed.data.email.toLowerCase(),
            username: parsed.data.username ? parsed.data.username : null,
            role: getPrimaryRole(normalized),
            roles: normalized,
            guru_id: parsed.data.guru_id,
            kelas_binaan: parsed.data.kelas_binaan,
            mapel_ampu: parsed.data.mapel_ampu,
            is_active: parsed.data.is_active,
          });
          showToast(`Akun ${parsed.data.nama} berhasil ditambahkan (Mode Demo).`);
        } else {
          const client = requireSupabase();
          const { data: resData, error } = await client.functions.invoke('admin-users', {
            body: {
              action: 'create',
              nama: parsed.data.nama,
              email: parsed.data.email.toLowerCase(),
              username: parsed.data.username || null,
              password: parsed.data.password,
              roles: normalized,
              guru_id: parsed.data.guru_id,
              kelas_binaan: parsed.data.kelas_binaan,
              mapel_ampu: parsed.data.mapel_ampu,
              is_active: parsed.data.is_active,
            },
          });
          if (error || (resData && typeof resData === 'object' && 'error' in resData)) {
            const msg = await extractEdgeFunctionError(error, resData);
            throw new Error(msg);
          }
          await refreshAll();
          showToast(`Akun ${parsed.data.nama} berhasil dibuat dan siap digunakan login.`);
        }
        setModalMode(null);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Gagal membuat akun pengguna.', 'error');
      } finally {
        setSaving(false);
      }
      return;
    }

    if (modalMode === 'edit' && editing) {
      const parsed = penggunaUpdateSchema.safeParse({
        nama: form.nama,
        email: form.email,
        username: form.username,
        password: form.password,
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
        if (isDemoMode) {
          await updateRow('pengguna', editing.id, {
            nama: parsed.data.nama,
            email: parsed.data.email?.toLowerCase() ?? editing.email,
            username: parsed.data.username ? parsed.data.username : null,
            roles: normalized,
            role: getPrimaryRole(normalized),
            guru_id: parsed.data.guru_id,
            kelas_binaan: parsed.data.kelas_binaan,
            mapel_ampu: parsed.data.mapel_ampu,
            is_active: parsed.data.is_active,
          });
          showToast(`Data pengguna ${parsed.data.nama} berhasil diperbarui.`);
        } else {
          const client = requireSupabase();
          const { data: resData, error } = await client.functions.invoke('admin-users', {
            body: {
              action: 'update',
              user_id: editing.id,
              nama: parsed.data.nama,
              email: parsed.data.email?.toLowerCase() ?? editing.email,
              username: parsed.data.username || null,
              password: parsed.data.password || undefined,
              roles: normalized,
              guru_id: parsed.data.guru_id,
              kelas_binaan: parsed.data.kelas_binaan,
              mapel_ampu: parsed.data.mapel_ampu,
              is_active: parsed.data.is_active,
            },
          });
          if (error || (resData && typeof resData === 'object' && 'error' in resData)) {
            const msg = await extractEdgeFunctionError(error, resData);
            throw new Error(msg);
          }
          await refreshAll();
          if (profile && String(editing.id) === String(profile.id)) {
            await refreshProfile();
          }
          showToast(`Data pengguna ${parsed.data.nama} berhasil diperbarui.`);
        }
        setModalMode(null);
        setEditing(null);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Gagal memperbarui pengguna.', 'error');
      } finally {
        setSaving(false);
      }
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleting) return;
    setSaving(true);
    try {
      if (isDemoMode) {
        await deleteRow('pengguna', deleting.id);
        showToast(`Akun ${deleting.nama} berhasil dihapus (Mode Demo).`);
      } else {
        const client = requireSupabase();
        const { data: resData, error } = await client.functions.invoke('admin-users', {
          body: {
            action: 'delete',
            user_id: deleting.id,
          },
        });
        if (error || (resData && typeof resData === 'object' && 'error' in resData)) {
          const msg = await extractEdgeFunctionError(error, resData);
          throw new Error(msg);
        }
        await refreshAll();
        showToast(`Akun ${deleting.nama} berhasil dihapus.`);
      }
      setDeleting(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menghapus akun pengguna.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#23213D]">Manajemen Pengguna</h1>
          <p className="text-sm text-[#6E6D86]">
            Kelola akun login, kata sandi, dan hak akses Multi-Role (Admin/TU).
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateEmpty}
          className="btn-brand px-5 py-2.5 rounded-full text-xs font-bold flex items-center gap-2 self-start cursor-pointer"
        >
          <Plus className="w-4 h-4" /> Tambah Pengguna
        </button>
      </div>

      {/* Info keamanan Edge Function */}
      <div className="glass-card rounded-2xl border border-[#5CA6F6]/30 p-4 text-xs text-[#1E3A8A] flex items-start gap-2.5">
        <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#2563EB]" />
        <p className="leading-relaxed">
          {isDemoMode ? (
            <>
              Anda berada di <strong>Mode Demo Lokal</strong>. Penambahan, perubahan, dan penghapusan
              akun disimpan di browser (<code className="font-mono">localStorage</code>).
            </>
          ) : (
            <>
              Terhubung ke <strong>Supabase Edge Function</strong> (<code className="font-mono">admin-users</code>).
              Setiap akun yang dibuat dari sini otomatis terverifikasi di Supabase Auth dan langsung
              sinkron dengan kebijakan RLS Multi-Role.
            </>
          )}
        </p>
      </div>

      {/* Sinkronisasi Cepat dari Daftar Guru Aktif */}
      {unlinkedTeachers.length > 0 && (
        <div className="glass-card p-5 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-extrabold text-[#23213D] flex items-center gap-2">
                <UserPlus className="w-4 h-4" style={{ color: 'var(--brand)' }} />
                Sinkron dari Data Guru ({unlinkedTeachers.length} Belum Punya Akun)
              </h2>
              <p className="text-xs text-[#6E6D86] mt-0.5">
                Klik <strong>Buat Akun</strong> untuk mengisi otomatis nama lengkap + gelar, mapel,
                peran, dan kelas binaan guru.
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5">
            {unlinkedTeachers.map((g) => (
              <div
                key={g.id}
                className="p-3.5 rounded-2xl border flex items-center justify-between gap-3"
                style={{
                  background: 'var(--surface-subtle)',
                  borderColor: 'var(--row-divider)',
                }}
              >
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-[#23213D] truncate">{g.nama}</div>
                  <div className="text-[11px] text-[#6E6D86] truncate mt-0.5">
                    {g.mapel} • {g.jabatan}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => openCreateFromGuru(g)}
                  className="shrink-0 px-3 py-1.5 rounded-xl bg-[#EFEAFF] text-[#6D58C8] text-[11px] font-bold hover:brightness-95 transition cursor-pointer"
                >
                  Buat Akun
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Daftar Pengguna */}
      <div className="glass-card p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 sm:max-w-xs">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#6E6D86]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari nama, email, username, mapel..."
              className="glass-input w-full pl-10 pr-4 py-2 rounded-full text-xs font-medium"
            />
          </div>
          <div className="text-xs font-semibold text-[#6E6D86]">
            Total: <span className="font-extrabold text-[#23213D] tabular-nums">{filteredUsers.length}</span> akun
          </div>
        </div>

        {/* Tampilan Kartu Mobile */}
        <div className="md:hidden space-y-3">
          {filteredUsers.length > 0 ? (
            filteredUsers.map((u) => {
              const roles = normalizeRoles(u.roles, u.role);
              const isSelf = authUser?.id === u.id || profile?.id === u.id;
              const linkedGuru = getGuruById(u.guru_id);
              return (
                <div
                  key={u.id}
                  className="p-4 rounded-2xl border space-y-3"
                  style={{
                    background: 'var(--surface-subtle)',
                    borderColor: 'var(--row-divider)',
                  }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-extrabold text-sm text-[#23213D] leading-snug">
                        {u.nama}
                        {isSelf && (
                          <span className="ml-1.5 text-[10px] font-bold text-[#6D58C8]">(Anda)</span>
                        )}
                      </div>
                      <div className="text-xs text-[#6E6D86] font-mono break-all mt-0.5">
                        {u.email}
                      </div>
                      {u.username && (
                        <div className="text-[11px] text-[#6E6D86] font-mono">@{u.username}</div>
                      )}
                    </div>
                    <span
                      className={`shrink-0 px-2.5 py-0.5 rounded-full text-[10.5px] font-bold ${
                        u.is_active
                          ? 'bg-[#E6FAF2] text-[#059669]'
                          : 'bg-[#FFEBE5] text-[#E11D48]'
                      }`}
                    >
                      {u.is_active ? 'Aktif' : 'Nonaktif'}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {roles.map((rk) => {
                      const meta = ROLE_META[rk] ?? ROLE_META.guru;
                      return (
                        <span
                          key={rk}
                          className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold ${meta.color}`}
                        >
                          {meta.label}
                        </span>
                      );
                    })}
                  </div>

                  {(linkedGuru || u.kelas_binaan || u.mapel_ampu) && (
                    <div className="text-[11px] text-[#6E6D86] space-y-0.5">
                      {linkedGuru && <div>Guru: <strong className="text-[#23213D]">{linkedGuru.nama}</strong></div>}
                      {(u.kelas_binaan || u.mapel_ampu) && (
                        <div>
                          {u.kelas_binaan ? `Wali ${u.kelas_binaan}` : ''}
                          {u.kelas_binaan && u.mapel_ampu ? ' • ' : ''}
                          {u.mapel_ampu ? `Mapel ${u.mapel_ampu}` : ''}
                        </div>
                      )}
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => openEdit(u)}
                      className="py-2 rounded-xl bg-[#E7F1FF] text-[#2563EB] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" /> Edit
                    </button>
                    <button
                      type="button"
                      disabled={isSelf}
                      onClick={() => setDeleting(u)}
                      className="py-2 rounded-xl bg-[#FFEBE5] text-[#E05A40] text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Hapus
                    </button>
                  </div>
                </div>
              );
            })
          ) : (
            <EmptyState title="Tidak ada pengguna yang cocok" />
          )}
        </div>

        {/* Tampilan Tabel Desktop */}
        <div className="hidden md:block overflow-x-auto rounded-2xl border" style={{ borderColor: 'var(--row-divider)' }}>
          <table className="frosted-table w-full text-left border-collapse min-w-[820px]">
            <thead>
              <tr className="text-[11px] uppercase text-[#6E6D86]">
                <th className="py-3 px-4 font-bold">Nama Lengkap & Gelar</th>
                <th className="py-3 px-4 font-bold">Multi-Role Aktif</th>
                <th className="py-3 px-4 font-bold">Tautan Guru</th>
                <th className="py-3 px-4 font-bold">Lingkup Tugas</th>
                <th className="py-3 px-4 font-bold">Status</th>
                <th className="py-3 px-4 font-bold text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="text-sm">
              {filteredUsers.length > 0 ? (
                filteredUsers.map((u) => {
                  const roles = normalizeRoles(u.roles, u.role);
                  const isSelf = authUser?.id === u.id || profile?.id === u.id;
                  const linkedGuru = getGuruById(u.guru_id);
                  return (
                    <tr key={u.id}>
                      <td className="py-3 px-4">
                        <div className="font-bold text-[#23213D]">
                          {u.nama}
                          {isSelf && (
                            <span className="ml-1.5 text-[10px] font-bold text-[#6D58C8]">(Anda)</span>
                          )}
                        </div>
                        <div className="text-xs text-[#6E6D86] font-mono">
                          {u.email}
                          {u.username ? ` • @${u.username}` : ''}
                        </div>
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
                      <td className="py-3 px-4 text-right space-x-1.5 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openEdit(u)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#E7F1FF] text-[#2563EB] text-xs font-bold hover:brightness-95 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" /> Edit
                        </button>
                        <button
                          type="button"
                          disabled={isSelf}
                          onClick={() => setDeleting(u)}
                          title={isSelf ? 'Tidak dapat menghapus akun sendiri' : 'Hapus akun pengguna'}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#FFEBE5] text-[#E05A40] text-xs font-bold hover:brightness-95 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Hapus
                        </button>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={6}>
                    <EmptyState title="Belum ada profil pengguna yang sesuai" />
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Tambah / Edit Pengguna */}
      <Modal
        open={modalMode !== null}
        onClose={() => {
          setModalMode(null);
          setEditing(null);
        }}
        title={modalMode === 'create' ? 'Tambah Pengguna Baru' : 'Edit Data & Multi-Role Pengguna'}
        subtitle={
          modalMode === 'create'
            ? 'Akun langsung aktif dan dapat digunakan untuk login ke SIAKAD.'
            : editing?.email
        }
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={(e) => void handleSubmit(e)} className="p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-[#6E6D86] mb-1">
                Nama Lengkap & Gelar *
              </label>
              <input
                required
                placeholder="Contoh: Siti Aminah, S.Si., M.Pd."
                value={form.nama}
                onChange={(e) => setForm({ ...form, nama: e.target.value })}
                className="glass-input w-full px-4 py-2.5 rounded-2xl text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#6E6D86] mb-1">Email Login *</label>
              <input
                type="email"
                required
                placeholder="guru@manista.sch.id"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="glass-input w-full px-4 py-2.5 rounded-2xl text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#6E6D86] mb-1">Username</label>
              <input
                placeholder="siti.aminah"
                value={form.username}
                onChange={(e) => setForm({ ...form, username: e.target.value })}
                className="glass-input w-full px-4 py-2.5 rounded-2xl text-sm font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#6E6D86] mb-1">
              {modalMode === 'create'
                ? 'Password Login (minimal 6 karakter) *'
                : 'Password Baru (kosongkan jika tidak diubah)'}
            </label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required={modalMode === 'create'}
                minLength={modalMode === 'create' ? 6 : undefined}
                placeholder={
                  modalMode === 'create'
                    ? 'Minimal 6 karakter'
                    : 'Isi hanya jika ingin mengganti kata sandi'
                }
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                autoComplete="new-password"
                className="glass-input w-full pl-4 pr-11 py-2.5 rounded-2xl text-sm"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                className="p-1.5 absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6E6D86] hover:opacity-80 cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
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
              Tautkan ke Data Guru (opsional — auto-isi Jurnal & Absensi Guru)
            </label>
            <select
              value={form.guru_id}
              onChange={(e) => handleSelectGuru(e.target.value)}
              className="glass-input w-full px-4 py-2.5 rounded-2xl text-sm"
            >
              <option value="">Tidak ditautkan</option>
              {data.guru.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.nama} — {g.mapel} ({g.jabatan})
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
            Akun aktif (izinkan akses login ke aplikasi)
          </label>

          {willLoseOwnAdmin && (
            <div className="p-3 rounded-2xl bg-amber-500/15 border border-amber-500/35 text-xs text-amber-700 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
              <span>
                Peringatan: Anda tidak dapat menghapus peran <strong>TU / Admin</strong> atau
                menonaktifkan akun Anda sendiri.
              </span>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => {
                setModalMode(null);
                setEditing(null);
              }}
              className="glass-pill px-5 py-2.5 rounded-full text-xs font-bold cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving || willLoseOwnAdmin}
              className="btn-brand px-5 py-2.5 rounded-full text-xs font-bold disabled:opacity-60 cursor-pointer"
            >
              {saving
                ? 'Menyimpan...'
                : modalMode === 'create'
                  ? 'Buat Akun'
                  : 'Simpan Perubahan'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={deleting !== null}
        title="Hapus Akun Pengguna"
        message={`Yakin ingin menghapus permanen akun "${deleting?.nama ?? ''}" (${deleting?.email ?? ''})? Tindakan ini juga menghapus akses login dari Supabase Auth.`}
        busy={saving}
        onCancel={() => setDeleting(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}
