import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  BookUser,
  CalendarCheck2,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  MessageSquarePlus,
  Printer,
  Save,
  Search,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { useToast } from '../context/ToastContext';
import { formatTanggalIndo } from '../lib/format';
import type { Semester, Siswa, StatusAbsensi } from '../types/database';
import { EmptyState } from '../components/ui/EmptyState';
import { Modal } from '../components/ui/Modal';
import { RaporModal } from '../components/ui/RaporModal';

const QUICK_STATUS_PILLS: Array<{
  key: StatusAbsensi;
  code: string;
  label: string;
  activeClass: string;
}> = [
  {
    key: 'Hadir',
    code: 'H',
    label: 'Hadir',
    activeClass: 'bg-emerald-600 text-white border-emerald-600',
  },
  {
    key: 'Sakit',
    code: 'S',
    label: 'Sakit',
    activeClass: 'bg-violet-600 text-white border-violet-600',
  },
  {
    key: 'Izin',
    code: 'I',
    label: 'Izin',
    activeClass: 'bg-sky-600 text-white border-sky-600',
  },
  {
    key: 'Alpha',
    code: 'A',
    label: 'Alpa',
    activeClass: 'bg-rose-600 text-white border-rose-600',
  },
  {
    key: 'Terlambat',
    code: 'T',
    label: 'Terlambat',
    activeClass: 'bg-amber-500 text-white border-amber-500',
  },
];

function computeSemesterDateBounds(
  tahunAjaran: string,
  semester: Semester,
  todayISO: string
): { start: string; end: string } {
  const match = tahunAjaran.match(/(\d{4})\s*\/\s*(\d{4})/);
  const fallbackYear = Number(todayISO.slice(0, 4)) || 2026;
  const y1 = match ? Number(match[1]) : fallbackYear;
  const y2 = match ? Number(match[2]) : y1 + 1;

  const ayStart = `${y1}-07-01`;
  const ayEnd = `${y2}-06-30`;

  let start = semester === 'Ganjil' ? `${y1}-07-01` : `${y2}-01-01`;
  let end = semester === 'Ganjil' ? `${y1}-12-31` : `${y2}-06-30`;

  if (todayISO >= ayStart && todayISO <= ayEnd) {
    if (todayISO < start) start = todayISO;
    if (todayISO > end) end = todayISO;
  }

  return { start, end };
}

export function WaliKelasPage() {
  const { profile, hasRole, canEdit } = useAuth();
  const {
    data,
    todayISO,
    waliKelasId,
    upsertAbsensiBatch,
    upsertNilaiBatch,
  } = useData();
  const { showToast } = useToast();

  const isAdmin = hasRole('admin');
  const canEditAbsensi = canEdit('absensi');
  const canEditCatatan = hasRole('wali_kelas') || isAdmin;

  const sortedKelas = useMemo(
    () => [...data.kelas].sort((a, b) => a.nama_kelas.localeCompare(b.nama_kelas, 'id', { numeric: true })),
    [data.kelas]
  );

  const [adminSelectedKelasId, setAdminSelectedKelasId] = useState<number | null>(null);

  const activeKelasId = useMemo(() => {
    if (!isAdmin && waliKelasId !== null) return waliKelasId;
    if (adminSelectedKelasId !== null && sortedKelas.some((k) => k.id === adminSelectedKelasId)) {
      return adminSelectedKelasId;
    }
    if (waliKelasId !== null) return waliKelasId;
    return sortedKelas[0]?.id ?? null;
  }, [isAdmin, waliKelasId, adminSelectedKelasId, sortedKelas]);

  const activeKelas = useMemo(
    () => sortedKelas.find((k) => k.id === activeKelasId) ?? null,
    [sortedKelas, activeKelasId]
  );

  const siswaKelas = useMemo(() => {
    if (activeKelasId === null) return [];
    return data.siswa
      .filter((s) => s.kelas_id === activeKelasId && s.status === 'Aktif')
      .sort((a, b) => a.nama.localeCompare(b.nama));
  }, [data.siswa, activeKelasId]);

  const [search, setSearch] = useState('');
  const filteredSiswa = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return siswaKelas;
    return siswaKelas.filter(
      (s) =>
        s.nama.toLowerCase().includes(q) ||
        s.nis.toLowerCase().includes(q) ||
        (s.nisn ?? '').toLowerCase().includes(q)
    );
  }, [siswaKelas, search]);

  const semesterAktif = data.pengaturan.semester_aktif;
  const semesterBounds = useMemo(
    () =>
      computeSemesterDateBounds(
        data.pengaturan.tahun_ajaran,
        semesterAktif,
        todayISO
      ),
    [data.pengaturan.tahun_ajaran, semesterAktif, todayISO]
  );

  // Rekap ketidakhadiran otomatis per siswa dalam semester aktif
  const recapBySiswa = useMemo(() => {
    const map = new Map<
      number,
      {
        sakit: number;
        izin: number;
        alpha: number;
        hadir: number;
        terlambat: number;
        todayStatus: StatusAbsensi | null;
      }
    >();

    const siswaIdSet = new Set(siswaKelas.map((s) => s.id));
    siswaKelas.forEach((s) => {
      map.set(s.id, {
        sakit: 0,
        izin: 0,
        alpha: 0,
        hadir: 0,
        terlambat: 0,
        todayStatus: null,
      });
    });

    // Deduplikasi per (siswa_id, tanggal)
    const seenByDay = new Set<string>();
    data.absensi.forEach((a) => {
      if (!siswaIdSet.has(a.siswa_id)) return;
      const tgl = String(a.tanggal).slice(0, 10);
      const entry = map.get(a.siswa_id);
      if (!entry) return;

      if (tgl === todayISO && entry.todayStatus === null) {
        entry.todayStatus = a.status;
      }

      if (tgl < semesterBounds.start || tgl > semesterBounds.end) return;
      const dayKey = `${a.siswa_id}:${tgl}`;
      if (seenByDay.has(dayKey)) return;
      seenByDay.add(dayKey);

      if (a.status === 'Sakit') entry.sakit += 1;
      else if (a.status === 'Izin') entry.izin += 1;
      else if (a.status === 'Alpha') entry.alpha += 1;
      else if (a.status === 'Terlambat') entry.terlambat += 1;
      else if (a.status === 'Hadir') entry.hadir += 1;
    });

    return map;
  }, [siswaKelas, data.absensi, semesterBounds, todayISO]);

  // Catatan Wali Kelas per siswa pada semester aktif
  const catatanBySiswa = useMemo(() => {
    const map = new Map<number, string>();
    siswaKelas.forEach((s) => {
      const found = data.nilai.find(
        (n) =>
          n.siswa_id === s.id &&
          n.semester === semesterAktif &&
          n.catatan_wali &&
          n.catatan_wali.trim()
      );
      if (found) {
        map.set(s.id, found.catatan_wali.trim());
      }
    });
    return map;
  }, [siswaKelas, data.nilai, semesterAktif]);

  const classTotals = useMemo(() => {
    let sakit = 0;
    let izin = 0;
    let alpha = 0;
    let hadirToday = 0;
    let recordedToday = 0;

    siswaKelas.forEach((s) => {
      const r = recapBySiswa.get(s.id);
      if (!r) return;
      sakit += r.sakit;
      izin += r.izin;
      alpha += r.alpha;
      if (r.todayStatus) {
        recordedToday += 1;
        if (r.todayStatus === 'Hadir' || r.todayStatus === 'Terlambat') {
          hadirToday += 1;
        }
      }
    });

    return {
      sakit,
      izin,
      alpha,
      totalNonHadir: sakit + izin + alpha,
      hadirToday,
      recordedToday,
      catatanCount: catatanBySiswa.size,
    };
  }, [siswaKelas, recapBySiswa, catatanBySiswa]);

  // Modal Input Absensi Harian Kelas Cepat
  const [absensiModalOpen, setAbsensiModalOpen] = useState(false);
  const [absensiDate, setAbsensiDate] = useState(todayISO);
  const [absensiDraft, setAbsensiDraft] = useState<
    Record<number, { status: StatusAbsensi; keterangan: string }>
  >({});
  const [savingAbsensi, setSavingAbsensi] = useState(false);

  useEffect(() => {
    if (!absensiModalOpen) return;
    const next: Record<number, { status: StatusAbsensi; keterangan: string }> = {};
    siswaKelas.forEach((s) => {
      const rec = data.absensi.find(
        (a) => a.siswa_id === s.id && String(a.tanggal).slice(0, 10) === absensiDate
      );
      next[s.id] = {
        status: rec ? rec.status : 'Hadir',
        keterangan: rec?.keterangan ?? '',
      };
    });
    setAbsensiDraft(next);
  }, [absensiModalOpen, siswaKelas, data.absensi, absensiDate]);

  const handleSaveDailyAbsensi = async () => {
    if (!activeKelasId || siswaKelas.length === 0) return;
    setSavingAbsensi(true);
    try {
      const rows = siswaKelas.map((s) => ({
        tanggal: absensiDate,
        siswa_id: s.id,
        kelas_id: activeKelasId,
        status: absensiDraft[s.id]?.status ?? 'Hadir',
        keterangan: (absensiDraft[s.id]?.keterangan ?? '').trim(),
      }));
      await upsertAbsensiBatch(rows);
      showToast(
        `Absensi harian Kelas ${activeKelas?.nama_kelas ?? ''} (${formatTanggalIndo(absensiDate)}) berhasil disimpan.`
      );
      setAbsensiModalOpen(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menyimpan absensi kelas.', 'error');
    } finally {
      setSavingAbsensi(false);
    }
  };

  // Modal Catatan Wali Kelas
  const [catatanTarget, setCatatanTarget] = useState<Siswa | null>(null);
  const [catatanDraft, setCatatanDraft] = useState('');
  const [savingCatatan, setSavingCatatan] = useState(false);

  const openCatatanModal = (siswa: Siswa) => {
    setCatatanTarget(siswa);
    setCatatanDraft(catatanBySiswa.get(siswa.id) ?? '');
  };

  const handleSaveCatatan = async (e: FormEvent) => {
    e.preventDefault();
    if (!catatanTarget || activeKelasId === null) return;
    setSavingCatatan(true);
    try {
      const trimmed = catatanDraft.trim();
      const existingRows = data.nilai.filter(
        (n) => n.siswa_id === catatanTarget.id && n.semester === semesterAktif
      );

      if (existingRows.length > 0) {
        await upsertNilaiBatch(
          existingRows.map((row) => ({
            siswa_id: row.siswa_id,
            mapel: row.mapel,
            semester: row.semester,
            tugas: Number(row.tugas ?? 0),
            uts: Number(row.uts ?? 0),
            uas: Number(row.uas ?? 0),
            nilai_lm: Array.isArray(row.nilai_lm) ? row.nilai_lm : [],
            nilai_sas: typeof row.nilai_sas === 'number' ? row.nilai_sas : null,
            nilai_akhir: Number(row.nilai_akhir ?? 0),
            catatan_wali: trimmed,
          }))
        );
      } else {
        const fallbackMapel =
          data.jadwal.find((j) => j.kelas_id === activeKelasId)?.mapel || 'Akidah Akhlak';
        await upsertNilaiBatch([
          {
            siswa_id: catatanTarget.id,
            mapel: fallbackMapel,
            semester: semesterAktif,
            tugas: 0,
            uts: 0,
            uas: 0,
            nilai_lm: [],
            nilai_sas: null,
            nilai_akhir: 0,
            catatan_wali: trimmed,
          },
        ]);
      }

      showToast(`Catatan wali kelas untuk ${catatanTarget.nama} berhasil disimpan.`);
      setCatatanTarget(null);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Gagal menyimpan catatan wali kelas.',
        'error'
      );
    } finally {
      setSavingCatatan(false);
    }
  };

  // Pratinjau Rapor
  const [raporSiswaId, setRaporSiswaId] = useState<number | null>(null);

  const todayBadge = (st: StatusAbsensi | null) => {
    switch (st) {
      case 'Hadir':
        return { label: 'Hadir', cls: 'bg-emerald-500/15 text-emerald-700 border-emerald-500/30' };
      case 'Sakit':
        return { label: 'Sakit', cls: 'bg-violet-500/15 text-violet-700 border-violet-500/30' };
      case 'Izin':
        return { label: 'Izin', cls: 'bg-sky-500/15 text-sky-700 border-sky-500/30' };
      case 'Alpha':
        return { label: 'Alpa', cls: 'bg-rose-500/15 text-rose-700 border-rose-500/30' };
      case 'Terlambat':
        return { label: 'Terlambat', cls: 'bg-amber-500/15 text-amber-700 border-amber-500/30' };
      default:
        return { label: 'Belum Diisi', cls: 'bg-slate-500/10 text-slate-600 border-slate-400/30' };
    }
  };

  return (
    <div className="space-y-5">
      {/* Header Halaman */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-extrabold" style={{ color: 'var(--ink)' }}>
              Wali Kelas {activeKelas ? `— Kelas ${activeKelas.nama_kelas}` : ''}
            </h1>
            <span className="glass-pill px-3 py-1 rounded-full text-[11px] font-bold">
              Semester {semesterAktif} • {data.pengaturan.tahun_ajaran}
            </span>
          </div>
          <p className="text-xs sm:text-sm" style={{ color: 'var(--ink-muted)' }}>
            {activeKelas
              ? `Wali Kelas: ${activeKelas.wali_kelas || profile?.nama || '-'} • Rekap ketidakhadiran semester dan pembinaan siswa kelas binaan.`
              : 'Monitoring kehadiran semester dan catatan pembinaan wali kelas.'}
          </p>
        </div>

        {canEditAbsensi && activeKelas && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setAbsensiDate(todayISO);
                setAbsensiModalOpen(true);
              }}
              className="btn-brand px-4 py-2.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
            >
              <ClipboardCheck className="w-4 h-4" aria-hidden="true" />
              Input Absensi Harian Kelas
            </button>
          </div>
        )}
      </div>

      {/* Pemilih Rombel khusus Admin (atau jika Wali Kelas belum memiliki kelas_binaan terikat) */}
      {(isAdmin || waliKelasId === null) && sortedKelas.length > 0 && (
        <div className="glass-card p-3 sm:p-3.5 flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-bold mr-1.5" style={{ color: 'var(--ink-muted)' }}>
            {isAdmin ? 'Pilih Kelas Binaan:' : 'Kelas:'}
          </span>
          {sortedKelas.map((k) => {
            const active = k.id === activeKelasId;
            return (
              <button
                key={k.id}
                type="button"
                onClick={() => setAdminSelectedKelasId(k.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-extrabold cursor-pointer transition-colors ${
                  active ? 'btn-brand' : 'glass-pill'
                }`}
              >
                {k.nama_kelas}
              </button>
            );
          })}
        </div>
      )}

      {/* Kartu Statistik Ringkas Kelas Binaan */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="glass-card p-3.5 sm:p-4 space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold" style={{ color: 'var(--ink-muted)' }}>
              Siswa Kelas {activeKelas?.nama_kelas ?? '-'}
            </span>
            <Users className="w-4 h-4" style={{ color: 'var(--brand)' }} aria-hidden="true" />
          </div>
          <div className="text-xl sm:text-2xl font-extrabold tabular-nums" style={{ color: 'var(--ink)' }}>
            {siswaKelas.length}
          </div>
          <div className="text-[11px] tabular-nums" style={{ color: 'var(--ink-soft)' }}>
            {siswaKelas.filter((s) => s.jk === 'L').length} L •{' '}
            {siswaKelas.filter((s) => s.jk === 'P').length} P
          </div>
        </div>

        <div className="glass-card p-3.5 sm:p-4 space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold" style={{ color: 'var(--ink-muted)' }}>
              Hadir Hari Ini
            </span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" aria-hidden="true" />
          </div>
          <div className="text-xl sm:text-2xl font-extrabold tabular-nums" style={{ color: 'var(--ink)' }}>
            {classTotals.recordedToday > 0
              ? `${classTotals.hadirToday}/${siswaKelas.length}`
              : 'Belum'}
          </div>
          <div className="text-[11px] tabular-nums" style={{ color: 'var(--ink-soft)' }}>
            {formatTanggalIndo(todayISO)}
          </div>
        </div>

        <div className="glass-card p-3.5 sm:p-4 space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold" style={{ color: 'var(--ink-muted)' }}>
              Ketidakhadiran Semester
            </span>
            <CalendarCheck2 className="w-4 h-4 text-rose-600" aria-hidden="true" />
          </div>
          <div className="text-xl sm:text-2xl font-extrabold tabular-nums" style={{ color: 'var(--ink)' }}>
            {classTotals.totalNonHadir}{' '}
            <span className="text-xs font-bold" style={{ color: 'var(--ink-muted)' }}>
              hari
            </span>
          </div>
          <div className="text-[11px] font-semibold tabular-nums" style={{ color: 'var(--ink-soft)' }}>
            {classTotals.sakit} S • {classTotals.izin} I • {classTotals.alpha} A
          </div>
        </div>

        <div className="glass-card p-3.5 sm:p-4 space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold" style={{ color: 'var(--ink-muted)' }}>
              Catatan Wali Kelas
            </span>
            <FileText className="w-4 h-4" style={{ color: 'var(--brand)' }} aria-hidden="true" />
          </div>
          <div className="text-xl sm:text-2xl font-extrabold tabular-nums" style={{ color: 'var(--ink)' }}>
            {classTotals.catatanCount}/{siswaKelas.length}
          </div>
          <div className="text-[11px]" style={{ color: 'var(--ink-soft)' }}>
            Tersimpan di Rapor {semesterAktif}
          </div>
        </div>
      </div>

      {/* Daftar Siswa Kelas Binaan + Rekap S / I / A Semester */}
      <section className="glass-card overflow-hidden">
        <div
          className="p-3.5 sm:p-4 border-b flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
          style={{ borderColor: 'var(--row-divider)' }}
        >
          <div className="flex items-center gap-2">
            <BookUser className="w-4 h-4" style={{ color: 'var(--brand)' }} aria-hidden="true" />
            <h2 className="text-sm sm:text-base font-extrabold" style={{ color: 'var(--ink)' }}>
              Daftar Siswa & Rekap Ketidakhadiran Semester {semesterAktif}
            </h2>
          </div>

          <div className="relative w-full sm:w-64">
            <Search
              className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2"
              style={{ color: 'var(--ink-soft)' }}
              aria-hidden="true"
            />
            <input
              type="text"
              aria-label="Cari siswa kelas binaan"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama atau NIS…"
              className="glass-input w-full pl-9 pr-3 py-1.5 rounded-full text-xs sm:text-sm"
            />
          </div>
        </div>

        {filteredSiswa.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={BookUser}
              title="Belum ada siswa ditemukan"
              description="Periksa kata kunci pencarian atau pastikan siswa aktif telah ditempatkan di kelas binaan ini."
            />
          </div>
        ) : (
          <>
            {/* Tampilan Mobile Kompak (< 768px) — Tanpa Scroll Kanan */}
            <div className="md:hidden divide-y" style={{ borderColor: 'var(--row-divider)' }}>
              {filteredSiswa.map((s, idx) => {
                const rec = recapBySiswa.get(s.id) ?? {
                  sakit: 0,
                  izin: 0,
                  alpha: 0,
                  hadir: 0,
                  terlambat: 0,
                  todayStatus: null,
                };
                const tBadge = todayBadge(rec.todayStatus);
                const catatan = catatanBySiswa.get(s.id);

                return (
                  <div key={s.id} className="p-3 space-y-2 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-extrabold truncate" style={{ color: 'var(--ink)' }}>
                          {idx + 1}. {s.nama}
                        </div>
                        <div className="text-[11px] tabular-nums" style={{ color: 'var(--ink-muted)' }}>
                          NIS {s.nis} • {s.jk === 'L' ? 'Laki-laki' : 'Perempuan'}
                        </div>
                      </div>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border shrink-0 ${tBadge.cls}`}>
                        Hari ini: {tBadge.label}
                      </span>
                    </div>

                    {/* Rekap Sakit / Izin / Alpa Semester */}
                    <div className="grid grid-cols-3 gap-1.5 text-center tabular-nums">
                      <div className="py-1 px-2 rounded-lg bg-violet-500/10 border border-violet-500/20">
                        <span className="text-[10px] font-bold text-violet-700 block">Sakit</span>
                        <span className="text-xs font-extrabold text-violet-700">{rec.sakit} hr</span>
                      </div>
                      <div className="py-1 px-2 rounded-lg bg-sky-500/10 border border-sky-500/20">
                        <span className="text-[10px] font-bold text-sky-700 block">Izin</span>
                        <span className="text-xs font-extrabold text-sky-700">{rec.izin} hr</span>
                      </div>
                      <div className="py-1 px-2 rounded-lg bg-rose-500/10 border border-rose-500/20">
                        <span className="text-[10px] font-bold text-rose-700 block">Alpa</span>
                        <span className="text-xs font-extrabold text-rose-700">{rec.alpha} hr</span>
                      </div>
                    </div>

                    {catatan && (
                      <div
                        className="px-2.5 py-1.5 rounded-lg text-[11px] italic line-clamp-2"
                        style={{ background: 'var(--surface-subtle)', color: 'var(--ink-muted)' }}
                      >
                        “{catatan}”
                      </div>
                    )}

                    <div className="flex items-center justify-end gap-1.5 pt-0.5">
                      {canEditCatatan && (
                        <button
                          type="button"
                          onClick={() => openCatatanModal(s)}
                          className="glass-pill px-2.5 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <MessageSquarePlus className="w-3.5 h-3.5" style={{ color: 'var(--brand)' }} aria-hidden="true" />
                          {catatan ? 'Ubah Catatan' : 'Catatan Wali'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setRaporSiswaId(s.id)}
                        className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-emerald-500/15 text-emerald-700 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Printer className="w-3 h-3" aria-hidden="true" />
                        Rapor
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Tampilan Desktop (>= 768px) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr
                    className="text-[11px] uppercase tracking-wider border-b"
                    style={{ color: 'var(--ink-muted)', borderColor: 'var(--row-divider)' }}
                  >
                    <th className="py-3 px-4 font-bold w-10">No</th>
                    <th className="py-3 px-3 font-bold">Nama Siswa</th>
                    <th className="py-3 px-3 font-bold">L/P</th>
                    <th className="py-3 px-3 font-bold text-center">Hari Ini</th>
                    <th className="py-3 px-3 font-bold text-center">Sakit (S)</th>
                    <th className="py-3 px-3 font-bold text-center">Izin (I)</th>
                    <th className="py-3 px-3 font-bold text-center">Alpa (A)</th>
                    <th className="py-3 px-3 font-bold">Catatan Wali Kelas</th>
                    <th className="py-3 px-4 font-bold text-right">Aksi Cepat</th>
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: 'var(--row-divider)' }}>
                  {filteredSiswa.map((s, idx) => {
                    const rec = recapBySiswa.get(s.id) ?? {
                      sakit: 0,
                      izin: 0,
                      alpha: 0,
                      hadir: 0,
                      terlambat: 0,
                      todayStatus: null,
                    };
                    const tBadge = todayBadge(rec.todayStatus);
                    const catatan = catatanBySiswa.get(s.id);

                    return (
                      <tr key={s.id} className="hover:bg-black/[0.02] transition-colors">
                        <td className="py-3 px-4 text-xs font-bold tabular-nums" style={{ color: 'var(--ink-muted)' }}>
                          {idx + 1}
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-bold text-sm" style={{ color: 'var(--ink)' }}>
                            {s.nama}
                          </div>
                          <div className="text-[11px] font-mono tabular-nums" style={{ color: 'var(--ink-muted)' }}>
                            NIS {s.nis}
                            {s.nisn ? ` • NISN ${s.nisn}` : ''}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-xs font-bold" style={{ color: 'var(--ink-muted)' }}>
                          {s.jk}
                        </td>
                        <td className="py-3 px-3 text-center whitespace-nowrap">
                          <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${tBadge.cls}`}>
                            {tBadge.label}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-center tabular-nums">
                          <span
                            className={`inline-block min-w-[44px] px-2.5 py-0.5 rounded-full text-xs font-extrabold ${
                              rec.sakit > 0
                                ? 'bg-violet-500/15 text-violet-700'
                                : 'opacity-60'
                            }`}
                          >
                            {rec.sakit} hr
                          </span>
                        </td>
                        <td className="py-3 px-3 text-center tabular-nums">
                          <span
                            className={`inline-block min-w-[44px] px-2.5 py-0.5 rounded-full text-xs font-extrabold ${
                              rec.izin > 0
                                ? 'bg-sky-500/15 text-sky-700'
                                : 'opacity-60'
                            }`}
                          >
                            {rec.izin} hr
                          </span>
                        </td>
                        <td className="py-3 px-3 text-center tabular-nums">
                          <span
                            className={`inline-block min-w-[44px] px-2.5 py-0.5 rounded-full text-xs font-extrabold ${
                              rec.alpha > 0
                                ? 'bg-rose-500/15 text-rose-700'
                                : 'opacity-60'
                            }`}
                          >
                            {rec.alpha} hr
                          </span>
                        </td>
                        <td className="py-3 px-3 max-w-[240px]">
                          {catatan ? (
                            <p className="text-xs line-clamp-2" style={{ color: 'var(--ink)' }}>
                              {catatan}
                            </p>
                          ) : (
                            <span className="text-xs italic" style={{ color: 'var(--ink-soft)' }}>
                              Belum diisi
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap space-x-1.5">
                          {canEditCatatan && (
                            <button
                              type="button"
                              onClick={() => openCatatanModal(s)}
                              className="glass-pill px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1 cursor-pointer hover:brightness-95"
                            >
                              <MessageSquarePlus className="w-3.5 h-3.5" style={{ color: 'var(--brand)' }} aria-hidden="true" />
                              Catatan
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setRaporSiswaId(s.id)}
                            className="px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-500/15 text-emerald-700 hover:bg-emerald-500/25 inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                            Rapor
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      {/* Modal Input Absensi Harian Kelas */}
      <Modal
        open={absensiModalOpen}
        onClose={() => setAbsensiModalOpen(false)}
        title={`Input Absensi Harian — Kelas ${activeKelas?.nama_kelas ?? ''}`}
        maxWidthClass="max-w-2xl"
      >
        <div className="p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <label htmlFor="wali-absensi-date" className="block text-xs font-bold mb-1" style={{ color: 'var(--ink-muted)' }}>
                Tanggal Kehadiran
              </label>
              <input
                id="wali-absensi-date"
                type="date"
                value={absensiDate}
                onChange={(e) => setAbsensiDate(e.target.value)}
                className="glass-input px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold tabular-nums"
              />
            </div>
            <p className="text-xs max-w-xs" style={{ color: 'var(--ink-muted)' }}>
              Default seluruh siswa <strong>Hadir (H)</strong>. Ketuk <strong>S / I / A / T</strong> pada siswa yang berhalangan.
            </p>
          </div>

          <div
            className="divide-y rounded-2xl border max-h-[52vh] overflow-y-auto"
            style={{ borderColor: 'var(--row-divider)', background: 'var(--surface-subtle)' }}
          >
            {siswaKelas.map((s, idx) => {
              const cur = absensiDraft[s.id]?.status ?? 'Hadir';
              return (
                <div
                  key={s.id}
                  className="px-3 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-bold truncate" style={{ color: 'var(--ink)' }}>
                      {idx + 1}. {s.nama}
                    </div>
                    <div className="text-[10.5px] font-mono tabular-nums" style={{ color: 'var(--ink-muted)' }}>
                      NIS {s.nis}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {QUICK_STATUS_PILLS.map((pill) => {
                      const active = cur === pill.key;
                      return (
                        <button
                          key={pill.key}
                          type="button"
                          onClick={() =>
                            setAbsensiDraft((prev) => ({
                              ...prev,
                              [s.id]: {
                                status: pill.key,
                                keterangan: prev[s.id]?.keterangan ?? '',
                              },
                            }))
                          }
                          title={pill.label}
                          aria-label={`${s.nama}: ${pill.label}`}
                          className={`w-8 h-8 rounded-xl text-xs font-extrabold border cursor-pointer transition-colors ${
                            active ? pill.activeClass : 'glass-pill'
                          }`}
                        >
                          {pill.code}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setAbsensiModalOpen(false)}
              className="glass-pill px-4 py-2 rounded-full text-xs font-bold cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={savingAbsensi}
              onClick={() => void handleSaveDailyAbsensi()}
              className="btn-brand px-5 py-2 rounded-full text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <Save className="w-3.5 h-3.5" aria-hidden="true" />
              {savingAbsensi ? 'Menyimpan…' : 'Simpan Absensi Kelas'}
            </button>
          </div>
        </div>
      </Modal>

      {/* Modal Catatan Wali Kelas */}
      <Modal
        open={catatanTarget !== null}
        onClose={() => setCatatanTarget(null)}
        title={`Catatan Wali Kelas — ${catatanTarget?.nama ?? ''}`}
      >
        <form onSubmit={(e) => void handleSaveCatatan(e)} className="p-5 space-y-4">
          <div className="text-xs" style={{ color: 'var(--ink-muted)' }}>
            Catatan ini akan ditampilkan pada Rapor Resmi Semester <strong>{semesterAktif}</strong> ({data.pengaturan.tahun_ajaran}).
          </div>

          <div>
            <label htmlFor="catatan-wali-textarea" className="block text-xs font-bold mb-1.5" style={{ color: 'var(--ink-muted)' }}>
              Isi Catatan & Motivasi Pembinaan
            </label>
            <textarea
              id="catatan-wali-textarea"
              rows={4}
              value={catatanDraft}
              onChange={(e) => setCatatanDraft(e.target.value)}
              placeholder="Contoh: Alhamdulillah menunjukkan perkembangan akademik dan kedisiplinan ibadah yang sangat baik. Pertahankan semangat belajar…"
              className="glass-input w-full px-3.5 py-2.5 rounded-2xl text-sm leading-relaxed"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {[
              'Prestasi akademik dan akhlak sangat baik, pertahankan konsistensi belajar.',
              'Aktif dalam kegiatan kelas dan ibadah berjamaah, tingkatkan terus ketekunan belajar.',
              'Perlu meningkatkan kehadiran tepat waktu serta keaktifan bertanya di kelas.',
            ].map((tpl) => (
              <button
                key={tpl}
                type="button"
                onClick={() => setCatatanDraft(tpl)}
                className="glass-pill px-2.5 py-1 rounded-xl text-[11px] font-semibold text-left cursor-pointer hover:brightness-95"
              >
                + {tpl}
              </button>
            ))}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCatatanTarget(null)}
              className="glass-pill px-4 py-2 rounded-full text-xs font-bold cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={savingCatatan}
              className="btn-brand px-5 py-2 rounded-full text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <Save className="w-3.5 h-3.5" aria-hidden="true" />
              {savingCatatan ? 'Menyimpan…' : 'Simpan Catatan'}
            </button>
          </div>
        </form>
      </Modal>

      <RaporModal siswaId={raporSiswaId} onClose={() => setRaporSiswaId(null)} />
    </div>
  );
}
