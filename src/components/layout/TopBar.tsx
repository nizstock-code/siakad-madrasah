import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  Calendar,
  FileSpreadsheet,
  GraduationCap,
  Megaphone,
  Plus,
  Printer,
  School,
  Search,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useData } from '../../context/DataContext';
import { formatTanggalIndo } from '../../lib/format';
import type { MenuKey } from '../../types/database';
import { ThemeSwitcher } from '../ui/ThemeSwitcher';

interface TopBarProps {
  activePage: MenuKey;
  onNavigate: (page: MenuKey) => void;
}

export function TopBar({ activePage, onNavigate }: TopBarProps) {
  const { profile, hasMenu, canEdit, isPreviewingRole, effectiveRole, setViewRole } = useAuth();
  const { data, scopedSiswa, todayISO, getKelasById, getAbsensiStats } = useData();

  const [query, setQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSearchOpen(false);
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return { siswa: [], guru: [], kelas: [] };
    return {
      siswa: scopedSiswa
        .filter(
          (s) =>
            s.nama.toLowerCase().includes(q) ||
            s.nis.toLowerCase().includes(q) ||
            (s.nisn ?? '').toLowerCase().includes(q)
        )
        .slice(0, 4),
      guru: data.guru
        .filter(
          (g) =>
            g.nama.toLowerCase().includes(q) ||
            g.mapel.toLowerCase().includes(q) ||
            (g.nip ?? '').toLowerCase().includes(q)
        )
        .slice(0, 3),
      kelas: data.kelas
        .filter(
          (k) =>
            k.nama_kelas.toLowerCase().includes(q) ||
            k.jurusan.toLowerCase().includes(q)
        )
        .slice(0, 3),
    };
  }, [query, scopedSiswa, data.guru, data.kelas]);

  const totalMatches =
    searchResults.siswa.length + searchResults.guru.length + searchResults.kelas.length;

  const absStats = useMemo(
    () => getAbsensiStats(scopedSiswa, todayISO),
    [getAbsensiStats, scopedSiswa, todayISO]
  );

  const notifCount = Math.min(99, data.pengumuman.length + (absStats.nonHadir > 0 ? 1 : 0));

  const shortDate = useMemo(() => {
    const d = new Date(`${todayISO}T12:00:00+07:00`);
    const days = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
    return `${days[d.getDay()]}, ${formatTanggalIndo(todayISO)}`;
  }, [todayISO]);

  const firstName = useMemo(() => {
    if (!profile) return 'ADMIN';
    if (effectiveRole === 'admin') return 'ADMIN';
    return (profile.nama || 'Pengguna').split(' ')[0].toUpperCase();
  }, [profile, effectiveRole]);

  const go = (page: MenuKey) => {
    setSearchOpen(false);
    setNotifOpen(false);
    setQuery('');
    if (hasMenu(page)) onNavigate(page);
  };

  if (!profile) return null;

  return (
    <header className="glass-topbar rounded-[28px] px-4 sm:px-6 py-4 no-print relative z-20">
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        {/* Kiri: Sapaan */}
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1
              className="text-lg sm:text-[22px] font-extrabold tracking-tight leading-tight"
              style={{ color: 'var(--ink)' }}
            >
              Selamat Bertugas, {firstName}!
            </h1>
            <Sparkles className="w-5 h-5 shrink-0" style={{ color: 'var(--accent-gold)' }} />
            {isPreviewingRole && (
              <button
                type="button"
                onClick={() => setViewRole(null)}
                className="px-2.5 py-0.5 rounded-full text-[10.5px] font-bold bg-[#FFF5D9] text-[#B45309] border border-[#F59E0B]/30 hover:brightness-95 transition cursor-pointer"
                title="Klik untuk kembali ke tampilan Admin"
              >
                Pratinjau UI • Reset
              </button>
            )}
          </div>
          <p
            className="text-xs sm:text-[13px] mt-0.5 truncate"
            style={{ color: 'var(--ink-muted)' }}
          >
            Sistem Informasi Akademik {data.pengaturan.nama_madrasah} • Semester{' '}
            {data.pengaturan.semester_aktif} • TA {data.pengaturan.tahun_ajaran}
          </p>
        </div>

        {/* Kanan: Search, Notifikasi, Tanggal, Theme Switcher, Aksi Cepat */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
          {/* Global Search */}
          <div ref={searchRef} className="relative flex-1 sm:flex-none min-w-[180px] sm:w-[220px]">
            <Search
              className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              style={{ color: 'var(--ink-soft)' }}
            />
            <input
              type="text"
              value={query}
              onFocus={() => setSearchOpen(true)}
              onChange={(e) => {
                setQuery(e.target.value);
                setSearchOpen(true);
              }}
              placeholder="Cari siswa, guru, kelas..."
              aria-label="Cari siswa, guru, atau kelas"
              className="glass-input w-full h-10 pl-9 pr-8 rounded-full text-xs font-medium"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Bersihkan pencarian"
                className="p-1 absolute right-2 top-1/2 -translate-y-1/2 opacity-70 hover:opacity-100"
              >
                <X className="w-3.5 h-3.5" style={{ color: 'var(--ink-muted)' }} />
              </button>
            )}

            {searchOpen && query.trim().length > 0 && (
              <div className="glass-popover absolute left-0 right-0 sm:right-auto sm:w-[300px] top-full mt-2 rounded-3xl p-3 z-[85] space-y-2.5 fade-in max-h-[340px] overflow-y-auto">
                {totalMatches === 0 ? (
                  <p className="text-xs py-4 text-center" style={{ color: 'var(--ink-muted)' }}>
                    Tidak ada hasil untuk “{query.trim()}”.
                  </p>
                ) : (
                  <>
                    {searchResults.siswa.length > 0 && (
                      <div>
                        <div
                          className="px-2 text-[10px] font-extrabold uppercase tracking-wider mb-1 flex items-center gap-1"
                          style={{ color: 'var(--ink-soft)' }}
                        >
                          <Users className="w-3 h-3" /> Siswa
                        </div>
                        {searchResults.siswa.map((s) => {
                          const k = getKelasById(s.kelas_id);
                          return (
                            <button
                              key={s.id}
                              type="button"
                              onClick={() => go('siswa')}
                              className="w-full px-2.5 py-2 rounded-xl flex items-center justify-between gap-2 text-left hover:bg-[var(--surface-hover)] transition cursor-pointer"
                            >
                              <span className="text-xs font-bold truncate" style={{ color: 'var(--ink)' }}>
                                {s.nama}
                              </span>
                              <span className="text-[10.5px] font-mono shrink-0" style={{ color: 'var(--ink-muted)' }}>
                                {k?.nama_kelas ?? s.nis}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                    {searchResults.guru.length > 0 && (
                      <div>
                        <div
                          className="px-2 text-[10px] font-extrabold uppercase tracking-wider mb-1 flex items-center gap-1"
                          style={{ color: 'var(--ink-soft)' }}
                        >
                          <GraduationCap className="w-3 h-3" /> Guru & Staf
                        </div>
                        {searchResults.guru.map((g) => (
                          <button
                            key={g.id}
                            type="button"
                            onClick={() => go('guru')}
                            className="w-full px-2.5 py-2 rounded-xl flex items-center justify-between gap-2 text-left hover:bg-[var(--surface-hover)] transition cursor-pointer"
                          >
                            <span className="text-xs font-bold truncate" style={{ color: 'var(--ink)' }}>
                              {g.nama}
                            </span>
                            <span className="text-[10.5px] truncate shrink-0" style={{ color: 'var(--ink-muted)' }}>
                              {g.mapel}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                    {searchResults.kelas.length > 0 && (
                      <div>
                        <div
                          className="px-2 text-[10px] font-extrabold uppercase tracking-wider mb-1 flex items-center gap-1"
                          style={{ color: 'var(--ink-soft)' }}
                        >
                          <School className="w-3 h-3" /> Kelas
                        </div>
                        {searchResults.kelas.map((k) => (
                          <button
                            key={k.id}
                            type="button"
                            onClick={() => go('kelas')}
                            className="w-full px-2.5 py-2 rounded-xl flex items-center justify-between gap-2 text-left hover:bg-[var(--surface-hover)] transition cursor-pointer"
                          >
                            <span className="text-xs font-bold" style={{ color: 'var(--ink)' }}>
                              {k.nama_kelas}
                            </span>
                            <span className="text-[10.5px]" style={{ color: 'var(--ink-muted)' }}>
                              {k.jurusan}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </div>

          {/* Notifikasi */}
          <div ref={notifRef} className="relative">
            <button
              type="button"
              onClick={() => setNotifOpen((v) => !v)}
              aria-label="Notifikasi"
              className="glass-pill w-10 h-10 rounded-full flex items-center justify-center relative hover:brightness-105 transition cursor-pointer"
            >
              <Bell className="w-4 h-4" style={{ color: 'var(--ink)' }} />
              {notifCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-gradient-to-r from-[#F43F5E] to-[#FB7185] text-white text-[10px] font-extrabold flex items-center justify-center shadow-md tabular-nums">
                  {notifCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="glass-popover absolute right-0 top-full mt-2.5 w-[290px] rounded-3xl p-3.5 z-[85] space-y-2.5 fade-in">
                <div className="flex items-center justify-between pb-1.5 border-b border-[var(--row-divider)]">
                  <span className="text-xs font-extrabold" style={{ color: 'var(--ink)' }}>
                    Notifikasi Madrasah
                  </span>
                  <span className="text-[10.5px] font-bold" style={{ color: 'var(--brand)' }}>
                    {notifCount} info
                  </span>
                </div>
                {absStats.nonHadir > 0 && (
                  <button
                    type="button"
                    onClick={() => go('absensi')}
                    className="w-full p-2.5 rounded-2xl text-left transition hover:brightness-95 cursor-pointer"
                    style={{ background: 'rgba(244, 63, 94, 0.12)' }}
                  >
                    <div className="text-xs font-bold text-[#E11D48]">
                      {absStats.nonHadir} siswa non-hadir hari ini
                    </div>
                    <div className="text-[10.5px] mt-0.5" style={{ color: 'var(--ink-muted)' }}>
                      Klik untuk memantau rekap absensi harian.
                    </div>
                  </button>
                )}
                {data.pengumuman.slice(0, 3).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => go('pengumuman')}
                    className="w-full p-2.5 rounded-2xl text-left hover:bg-[var(--surface-hover)] transition flex items-start gap-2 cursor-pointer"
                  >
                    <Megaphone className="w-3.5 h-3.5 mt-0.5 shrink-0" style={{ color: 'var(--brand)' }} />
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate" style={{ color: 'var(--ink)' }}>
                        {p.judul}
                      </div>
                      <div className="text-[10.5px] tabular-nums" style={{ color: 'var(--ink-muted)' }}>
                        {p.kategori} • {formatTanggalIndo(p.tanggal)}
                      </div>
                    </div>
                  </button>
                ))}
                {data.pengumuman.length === 0 && absStats.nonHadir === 0 && (
                  <p className="text-xs py-3 text-center" style={{ color: 'var(--ink-muted)' }}>
                    Belum ada notifikasi baru.
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Tanggal */}
          <div className="glass-pill hidden md:flex items-center gap-1.5 h-10 px-3.5 rounded-full text-[11.5px] font-bold tabular-nums shrink-0">
            <Calendar className="w-3.5 h-3.5" style={{ color: 'var(--accent-cyan)' }} />
            <span>{shortDate}</span>
          </div>

          {/* Theme Switcher */}
          <ThemeSwitcher variant="header" />

          {/* Aksi Cepat (terlihat rapi pada desktop / sesuai izin) */}
          {hasMenu('nilai') && activePage !== 'nilai' && (
            <button
              type="button"
              onClick={() => onNavigate('nilai')}
              className="btn-brand h-10 px-4 rounded-full text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer"
            >
              {canEdit('nilai') ? (
                <>
                  <Plus className="w-3.5 h-3.5" />
                  <span>Input Nilai Cepat</span>
                </>
              ) : (
                <>
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>Lihat Nilai</span>
                </>
              )}
            </button>
          )}
          {hasMenu('rekap') && activePage !== 'rekap' && (
            <button
              type="button"
              onClick={() => onNavigate('rekap')}
              className="glass-pill h-10 px-4 rounded-full text-xs font-bold flex items-center gap-1.5 hover:brightness-105 transition shrink-0 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" style={{ color: 'var(--brand)' }} />
              <span>Cetak Rapor</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
