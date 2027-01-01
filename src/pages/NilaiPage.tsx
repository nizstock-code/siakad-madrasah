import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Download,
  Edit3,
  Eye,
  FileSpreadsheet,
  FileText,
  Plus,
  Save,
  Trash2,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData, type UpsertNilaiBatchRow } from '../context/DataContext';
import { useToast } from '../context/ToastContext';
import {
  calcNilaiRdm,
  getPredikatBadgeClass,
} from '../lib/format';
import { downloadRdmExcel, type RdmLmColumn } from '../lib/rdmExport';
import {
  estimateJpFromJam,
  getJadwalForTeacher,
  getMapelRumpun,
  RUMPUN_META,
} from '../lib/scheduleUtils';
import type { Nilai, NilaiLingkupMateri, Semester } from '../types/database';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { Modal } from '../components/ui/Modal';
import { RaporModal } from '../components/ui/RaporModal';

interface DraftStudentScore {
  lm: Record<string, string>;
  sas: string;
  catatan_wali: string;
}

interface TeachingPairCard {
  key: string;
  mapel: string;
  kelasId: number;
  kelasNama: string;
  guruNama: string;
  totalJp: number;
  slotCount: number;
}

const DEFAULT_LM_COLUMNS: RdmLmColumn[] = [
  { id: 'lm-1', kode: 'LM 1', nama: 'Bab 1' },
  { id: 'lm-2', kode: 'LM 2', nama: 'Bab 2' },
];

function parseScoreInput(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed === '') return null;
  const num = Number(trimmed.replace(',', '.'));
  if (Number.isNaN(num)) return null;
  return Math.max(0, Math.min(100, Math.round(num * 100) / 100));
}

function hasActualGradeRecord(record: Nilai | undefined): boolean {
  if (!record) return false;
  const hasLm =
    Array.isArray(record.nilai_lm) &&
    record.nilai_lm.some((item) => typeof item?.nilai === 'number');
  const hasSas = typeof record.nilai_sas === 'number';
  const hasLegacyOrFinal =
    Number(record.nilai_akhir ?? 0) > 0 ||
    Number(record.tugas ?? 0) > 0 ||
    Number(record.uts ?? 0) > 0 ||
    Number(record.uas ?? 0) > 0;
  return hasLm || hasSas || hasLegacyOrFinal;
}

function getNormalizedLmList(record: Nilai | undefined): NilaiLingkupMateri[] {
  if (!record) return [];
  if (Array.isArray(record.nilai_lm) && record.nilai_lm.length > 0) {
    return record.nilai_lm;
  }
  const hasLegacy =
    Number(record.tugas || 0) > 0 || Number(record.uts || 0) > 0;
  if (hasLegacy) {
    return [
      { id: 'lm-1', kode: 'LM 1', nama: 'Bab 1', nilai: Number(record.tugas || 0) },
      { id: 'lm-2', kode: 'LM 2', nama: 'Bab 2', nilai: Number(record.uts || 0) },
    ];
  }
  return [];
}

function getNormalizedSas(record: Nilai | undefined): number | null {
  if (!record) return null;
  if (typeof record.nilai_sas === 'number' && !Number.isNaN(record.nilai_sas)) {
    return record.nilai_sas;
  }
  if (record.nilai_sas === null) return null;
  if (Number(record.uas || 0) > 0) return Number(record.uas);
  return null;
}

export function NilaiPage() {
  const { profile, effectiveRole, canEdit, hasRole } = useAuth();
  const { data, upsertNilaiBatch } = useData();
  const { showToast } = useToast();

  const editable = canEdit('nilai');
  // Hanya Admin, Waka Kurikulum, dan Kepala Madrasah (monitoring) yang dapat melihat seluruh mapel/kelas
  const canViewAllMadrasah =
    hasRole('admin') || hasRole('waka_kurikulum') || hasRole('kepsek');
  const showCatatanField =
    hasRole('admin') || hasRole('wali_kelas') || hasRole('waka_kurikulum');

  const [semester, setSemester] = useState<Semester>(data.pengaturan.semester_aktif);

  // Jadwal yang benar-benar diampu oleh guru aktif
  const myJadwal = useMemo(
    () => getJadwalForTeacher(data.jadwal, profile, data.guru),
    [data.jadwal, profile, data.guru]
  );

  // Untuk Waka Kurikulum yang juga mengajar, sediakan filter cepat "Ampuan Saya" vs "Seluruh Madrasah"
  const [scopeMode, setScopeMode] = useState<'saya' | 'semua'>(() =>
    canViewAllMadrasah && myJadwal.length === 0 ? 'semua' : 'saya'
  );

  useEffect(() => {
    if (!canViewAllMadrasah) {
      setScopeMode('saya');
    } else if (myJadwal.length === 0) {
      setScopeMode('semua');
    }
  }, [canViewAllMadrasah, myJadwal.length]);

  // Jangan langsung menampilkan daftar siswa saat halaman baru dibuka / berganti akun
  const [isGradingOpen, setIsGradingOpen] = useState(false);
  const [selectedMapel, setSelectedMapel] = useState<string>('');
  const [selectedKelasId, setSelectedKelasId] = useState<number | null>(null);
  const [filterCardMapel, setFilterCardMapel] = useState<string>('');

  useEffect(() => {
    setIsGradingOpen(false);
    setFilterCardMapel('');
  }, [profile?.id, effectiveRole]);

  const kelasMap = useMemo(() => {
    const m = new Map<number, string>();
    data.kelas.forEach((k) => m.set(k.id, k.nama_kelas));
    return m;
  }, [data.kelas]);

  // Daftar pasangan (Mapel, Kelas) yang valid sesuai jadwal
  const teachingPairs = useMemo<TeachingPairCard[]>(() => {
    const sourceJadwal =
      canViewAllMadrasah && scopeMode === 'semua' ? data.jadwal : myJadwal;

    const pairMap = new Map<string, TeachingPairCard>();
    sourceJadwal.forEach((j) => {
      const mapelClean = j.mapel.trim();
      if (!mapelClean) return;
      const key = `${mapelClean.toLowerCase()}::${j.kelas_id}`;
      const existing = pairMap.get(key);
      const jp = estimateJpFromJam(j.jam);
      if (existing) {
        existing.totalJp += jp;
        existing.slotCount += 1;
      } else {
        pairMap.set(key, {
          key,
          mapel: mapelClean,
          kelasId: j.kelas_id,
          kelasNama: kelasMap.get(j.kelas_id) ?? `Kelas #${j.kelas_id}`,
          guruNama: j.guru_nama,
          totalJp: jp,
          slotCount: 1,
        });
      }
    });

    return Array.from(pairMap.values()).sort((a, b) => {
      const byMapel = a.mapel.localeCompare(b.mapel, 'id');
      if (byMapel !== 0) return byMapel;
      return a.kelasNama.localeCompare(b.kelasNama, 'id', { numeric: true });
    });
  }, [canViewAllMadrasah, scopeMode, data.jadwal, myJadwal, kelasMap]);

  const distinctMapels = useMemo(
    () => Array.from(new Set(teachingPairs.map((p) => p.mapel))),
    [teachingPairs]
  );

  const visibleCards = useMemo(() => {
    if (!filterCardMapel) return teachingPairs;
    return teachingPairs.filter(
      (p) => p.mapel.toLowerCase() === filterCardMapel.toLowerCase()
    );
  }, [teachingPairs, filterCardMapel]);

  const activePair = useMemo(() => {
    if (!selectedMapel || selectedKelasId === null) return null;
    return (
      teachingPairs.find(
        (p) =>
          p.mapel.toLowerCase() === selectedMapel.toLowerCase() &&
          p.kelasId === selectedKelasId
      ) ?? null
    );
  }, [teachingPairs, selectedMapel, selectedKelasId]);

  const activeMapel = activePair?.mapel ?? '';
  const activeKelasId = activePair?.kelasId ?? null;
  const activeKelas = useMemo(
    () => data.kelas.find((k) => k.id === activeKelasId) ?? null,
    [data.kelas, activeKelasId]
  );

  // Kelas lain yang diampu pada mapel yang sama (untuk berpindah kelas cepat saat form nilai sudah dibuka)
  const siblingClassesForActiveMapel = useMemo(
    () =>
      teachingPairs.filter(
        (p) => p.mapel.toLowerCase() === activeMapel.toLowerCase()
      ),
    [teachingPairs, activeMapel]
  );

  const [lmColumns, setLmColumns] = useState<RdmLmColumn[]>(DEFAULT_LM_COLUMNS);
  const [drafts, setDrafts] = useState<Record<number, DraftStudentScore>>({});
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);

  // Modal tambah / edit nama bab LM
  const [lmModalOpen, setLmModalOpen] = useState(false);
  const [editingLm, setEditingLm] = useState<RdmLmColumn | null>(null);
  const [lmNameInput, setLmNameInput] = useState('');
  const [deletingLm, setDeletingLm] = useState<RdmLmColumn | null>(null);
  const [raporSiswaId, setRaporSiswaId] = useState<number | null>(null);

  const studentsInClass = useMemo(() => {
    if (!isGradingOpen || activeKelasId === null) return [];
    return data.siswa
      .filter((s) => s.kelas_id === activeKelasId && s.status === 'Aktif')
      .sort((a, b) => a.nama.localeCompare(b.nama));
  }, [isGradingOpen, data.siswa, activeKelasId]);

  const savedNilaiBySiswa = useMemo(() => {
    const map = new Map<number, Nilai>();
    if (!activeMapel) return map;
    data.nilai.forEach((n) => {
      if (
        n.mapel.toLowerCase().trim() === activeMapel.toLowerCase().trim() &&
        n.semester === semester
      ) {
        map.set(n.siswa_id, n);
      }
    });
    return map;
  }, [data.nilai, activeMapel, semester]);

  useEffect(() => {
    if (!isGradingOpen || !activePair) return;
    const colMap = new Map<string, RdmLmColumn>();
    studentsInClass.forEach((s) => {
      const rec = savedNilaiBySiswa.get(s.id);
      const lmList = getNormalizedLmList(rec);
      lmList.forEach((item) => {
        if (!colMap.has(item.id)) {
          colMap.set(item.id, {
            id: item.id,
            kode: item.kode,
            nama: item.nama || item.kode,
          });
        }
      });
    });

    const nextCols =
      colMap.size > 0
        ? Array.from(colMap.values())
        : DEFAULT_LM_COLUMNS.map((c) => ({ ...c }));

    const nextDrafts: Record<number, DraftStudentScore> = {};
    studentsInClass.forEach((s) => {
      const rec = savedNilaiBySiswa.get(s.id);
      const lmList = getNormalizedLmList(rec);
      const lmScores: Record<string, string> = {};
      nextCols.forEach((col) => {
        const hit = lmList.find((x) => x.id === col.id);
        lmScores[col.id] =
          hit && typeof hit.nilai === 'number' && !Number.isNaN(hit.nilai)
            ? String(hit.nilai)
            : '';
      });
      const sasNum = getNormalizedSas(rec);
      nextDrafts[s.id] = {
        lm: lmScores,
        sas: sasNum !== null ? String(sasNum) : '',
        catatan_wali: rec?.catatan_wali ?? '',
      };
    });

    setLmColumns(nextCols);
    setDrafts(nextDrafts);
    setDirty(false);
  }, [isGradingOpen, activePair, semester, studentsInClass, savedNilaiBySiswa]);

  const activeGuruNama = activePair?.guruNama || profile?.nama || '-';

  const computedRows = useMemo(() => {
    return studentsInClass.map((siswa) => {
      const draft = drafts[siswa.id] ?? { lm: {}, sas: '', catatan_wali: '' };
      const lmItems: NilaiLingkupMateri[] = lmColumns.map((col) => ({
        id: col.id,
        kode: col.kode,
        nama: col.nama,
        nilai: parseScoreInput(draft.lm[col.id] ?? ''),
      }));
      const sas = parseScoreInput(draft.sas);
      const calc = calcNilaiRdm(lmItems, sas);
      const savedRec = savedNilaiBySiswa.get(siswa.id);
      const saved = hasActualGradeRecord(savedRec);
      return {
        siswa,
        draft,
        lmItems,
        sas,
        calc,
        saved,
      };
    });
  }, [studentsInClass, drafts, lmColumns, savedNilaiBySiswa]);

  const classStats = useMemo(() => {
    const scored = computedRows.filter((r) => r.calc.hasScore);
    const avg =
      scored.length > 0
        ? (
            scored.reduce((acc, r) => acc + r.calc.nilaiAkhir, 0) / scored.length
          ).toFixed(1)
        : '—';
    const tuntas = scored.filter((r) => r.calc.nilaiAkhir >= 70).length;
    const savedCount = computedRows.filter((r) => r.saved).length;
    return { avg, tuntas, scoredCount: scored.length, savedCount };
  }, [computedRows]);

  // Statistik ringkas untuk tiap kartu pilihan Mapel & Kelas
  const cardProgressMap = useMemo(() => {
    const map = new Map<string, { studentCount: number; gradedCount: number; avg: string }>();
    teachingPairs.forEach((pair) => {
      const classSiswa = data.siswa.filter(
        (s) => s.kelas_id === pair.kelasId && s.status === 'Aktif'
      );
      const siswaIds = new Set(classSiswa.map((s) => s.id));
      const gradedRows = data.nilai.filter(
        (n) =>
          siswaIds.has(n.siswa_id) &&
          n.semester === semester &&
          n.mapel.toLowerCase().trim() === pair.mapel.toLowerCase().trim() &&
          hasActualGradeRecord(n)
      );
      const avg =
        gradedRows.length > 0
          ? (
              gradedRows.reduce((acc, r) => acc + Number(r.nilai_akhir ?? 0), 0) /
              gradedRows.length
            ).toFixed(1)
          : '—';
      map.set(pair.key, {
        studentCount: classSiswa.length,
        gradedCount: gradedRows.length,
        avg,
      });
    });
    return map;
  }, [teachingPairs, data.siswa, data.nilai, semester]);

  const handleOpenPair = (pair: TeachingPairCard) => {
    setSelectedMapel(pair.mapel);
    setSelectedKelasId(pair.kelasId);
    setIsGradingOpen(true);
  };

  const handleUpdateLmScore = (siswaId: number, colId: string, value: string) => {
    setDrafts((prev) => {
      const current = prev[siswaId] ?? { lm: {}, sas: '', catatan_wali: '' };
      return {
        ...prev,
        [siswaId]: {
          ...current,
          lm: { ...current.lm, [colId]: value },
        },
      };
    });
    setDirty(true);
  };

  const handleUpdateSas = (siswaId: number, value: string) => {
    setDrafts((prev) => {
      const current = prev[siswaId] ?? { lm: {}, sas: '', catatan_wali: '' };
      return {
        ...prev,
        [siswaId]: { ...current, sas: value },
      };
    });
    setDirty(true);
  };

  const handleUpdateCatatan = (siswaId: number, value: string) => {
    setDrafts((prev) => {
      const current = prev[siswaId] ?? { lm: {}, sas: '', catatan_wali: '' };
      return {
        ...prev,
        [siswaId]: { ...current, catatan_wali: value },
      };
    });
    setDirty(true);
  };

  const openAddLm = () => {
    setEditingLm(null);
    setLmNameInput(`Bab ${lmColumns.length + 1}`);
    setLmModalOpen(true);
  };

  const openRenameLm = (col: RdmLmColumn) => {
    setEditingLm(col);
    setLmNameInput(col.nama);
    setLmModalOpen(true);
  };

  const handleSaveLmModal = (e: FormEvent) => {
    e.preventDefault();
    const cleanName = lmNameInput.trim();
    if (!cleanName) {
      showToast('Masukkan nama bab atau lingkup materi.', 'error');
      return;
    }

    if (editingLm) {
      setLmColumns((prev) =>
        prev.map((c) => (c.id === editingLm.id ? { ...c, nama: cleanName } : c))
      );
      setDirty(true);
      showToast(`${editingLm.kode} diperbarui menjadi "${cleanName}".`);
    } else {
      const nextNum = lmColumns.length + 1;
      const newCol: RdmLmColumn = {
        id: `lm-${Date.now()}-${nextNum}`,
        kode: `LM ${nextNum}`,
        nama: cleanName,
      };
      setLmColumns((prev) => [...prev, newCol]);
      setDrafts((prev) => {
        const next: Record<number, DraftStudentScore> = {};
        Object.entries(prev).forEach(([k, v]) => {
          next[Number(k)] = {
            ...v,
            lm: { ...v.lm, [newCol.id]: '' },
          };
        });
        return next;
      });
      setDirty(true);
      showToast(`${newCol.kode} (${cleanName}) ditambahkan.`);
    }
    setLmModalOpen(false);
  };

  const requestDeleteLm = (col: RdmLmColumn) => {
    if (lmColumns.length <= 1) {
      showToast('Minimal harus ada 1 kolom Sumatif Lingkup Materi (LM).', 'error');
      return;
    }
    setDeletingLm(col);
  };

  const confirmDeleteLm = () => {
    if (!deletingLm) return;
    setLmColumns((prev) => {
      const filtered = prev.filter((c) => c.id !== deletingLm.id);
      return filtered.map((c, idx) => ({ ...c, kode: `LM ${idx + 1}` }));
    });
    setDrafts((prev) => {
      const next: Record<number, DraftStudentScore> = {};
      Object.entries(prev).forEach(([k, v]) => {
        const lmCopy = { ...v.lm };
        delete lmCopy[deletingLm.id];
        next[Number(k)] = { ...v, lm: lmCopy };
      });
      return next;
    });
    setDirty(true);
    setDeletingLm(null);
    showToast(`Kolom ${deletingLm.kode} dihapus.`);
  };

  const handleSaveAll = async () => {
    if (!editable || !activeMapel || studentsInClass.length === 0) return;

    const payload: UpsertNilaiBatchRow[] = [];
    for (const row of computedRows) {
      if (!row.calc.hasScore && !row.saved && !row.draft.catatan_wali.trim()) {
        continue;
      }
      const avgLmRounded = row.calc.avgLm ?? 0;
      payload.push({
        siswa_id: row.siswa.id,
        mapel: activeMapel,
        semester,
        tugas: avgLmRounded,
        uts: avgLmRounded,
        uas: row.sas ?? 0,
        nilai_lm: row.lmItems,
        nilai_sas: row.sas,
        nilai_akhir: row.calc.nilaiAkhir,
        catatan_wali: row.draft.catatan_wali.trim(),
      });
    }

    if (payload.length === 0) {
      showToast('Masukkan minimal satu nilai siswa sebelum menyimpan.', 'error');
      return;
    }

    setSaving(true);
    try {
      await upsertNilaiBatch(payload);
      setDirty(false);
      showToast(
        `Nilai RDM ${activeMapel} (${activeKelas?.nama_kelas ?? '-'}) untuk ${payload.length} siswa berhasil disimpan!`
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menyimpan nilai.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleExportRdm = () => {
    if (!activeMapel || !activeKelas || studentsInClass.length === 0) {
      showToast('Belum ada data siswa pada kelas yang dipilih.', 'error');
      return;
    }
    const exportRows = computedRows.map((row) => {
      const lmValues: Record<string, number | null> = {};
      row.lmItems.forEach((item) => {
        lmValues[item.id] = item.nilai;
      });
      return {
        nis: row.siswa.nis,
        nisn: row.siswa.nisn || '',
        nama: row.siswa.nama,
        lmValues,
        sas: row.sas,
        catatan: row.draft.catatan_wali,
      };
    });
    const fileName = downloadRdmExcel(
      {
        namaMadrasah: data.pengaturan.nama_madrasah,
        tahunAjaran: data.pengaturan.tahun_ajaran,
        semester,
        mapel: activeMapel,
        kelas: activeKelas.nama_kelas,
        guruNama: activeGuruNama,
      },
      lmColumns,
      exportRows
    );
    showToast(`File Excel RDM diunduh: ${fileName}`);
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Header Halaman */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-xl sm:text-2xl font-extrabold" style={{ color: 'var(--ink)' }}>
            Input Nilai RDM
          </h1>
          <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--ink-muted)' }}>
            {isGradingOpen && activePair
              ? `${activePair.mapel} • Kelas ${activePair.kelasNama} (${activePair.totalJp} JP/pekan) — Semester ${semester}.`
              : 'Pilih kartu Mata Pelajaran & Kelas yang Anda ampu, lalu klik tombol "Isi Nilai" untuk membuka tabel penilaian RDM.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Toggle Ampuan Saya vs Seluruh Madrasah khusus Waka Kurikulum / Admin yang mengajar */}
          {canViewAllMadrasah && myJadwal.length > 0 && (
            <div className="glass-pill p-1 rounded-full inline-flex items-center gap-0.5">
              <button
                type="button"
                onClick={() => {
                  setScopeMode('saya');
                  setIsGradingOpen(false);
                  setFilterCardMapel('');
                }}
                className={`px-3 py-1.5 rounded-full text-xs font-bold cursor-pointer transition-colors ${
                  scopeMode === 'saya' ? 'btn-brand' : ''
                }`}
                style={scopeMode === 'saya' ? undefined : { color: 'var(--ink-muted)' }}
              >
                Mapel Saya
              </button>
              <button
                type="button"
                onClick={() => {
                  setScopeMode('semua');
                  setIsGradingOpen(false);
                  setFilterCardMapel('');
                }}
                className={`px-3 py-1.5 rounded-full text-xs font-bold cursor-pointer transition-colors ${
                  scopeMode === 'semua' ? 'btn-brand' : ''
                }`}
                style={scopeMode === 'semua' ? undefined : { color: 'var(--ink-muted)' }}
              >
                Seluruh Madrasah
              </button>
            </div>
          )}

          {/* Switch Semester */}
          <div className="glass-pill p-1 rounded-full inline-flex items-center gap-0.5">
            {(['Ganjil', 'Genap'] as Semester[]).map((sem) => (
              <button
                key={sem}
                type="button"
                onClick={() => setSemester(sem)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                  semester === sem ? 'btn-brand' : 'hover:opacity-80'
                }`}
                style={semester === sem ? undefined : { color: 'var(--ink-muted)' }}
              >
                {sem}
              </button>
            ))}
          </div>

          {isGradingOpen && activePair && (
            <>
              <button
                type="button"
                onClick={handleExportRdm}
                className="glass-pill px-3.5 py-2 rounded-full text-xs font-bold inline-flex items-center gap-1.5 hover:brightness-95 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                Ekspor Excel RDM
              </button>

              {editable && (
                <button
                  type="button"
                  disabled={saving || studentsInClass.length === 0}
                  onClick={() => void handleSaveAll()}
                  className="btn-brand px-4 sm:px-5 py-2 rounded-full text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" aria-hidden="true" />
                  {saving ? 'Menyimpan…' : 'Simpan Semua Nilai'}
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* =====================================================================
          TAHAP 1: PILIHAN KARTU MAPEL & KELAS YANG DIAMPU (TOMBOL "ISI NILAI")
         ===================================================================== */}
      {(!isGradingOpen || !activePair) && (
        <section className="space-y-4">
          {teachingPairs.length === 0 ? (
            <div className="glass-card p-6">
              <EmptyState
                icon={BookOpen}
                title="Belum ada jadwal mata pelajaran yang diampu"
                description="Daftar mata pelajaran dan kelas pada Input Nilai RDM otomatis menyesuaikan jadwal mengajar resmi dari Waka Kurikulum."
              />
            </div>
          ) : (
            <>
              {/* Filter Pill Mapel jika mengampu > 1 mata pelajaran */}
              {distinctMapels.length > 1 && (
                <div className="glass-card p-3.5 sm:p-4 flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-bold mr-1" style={{ color: 'var(--ink-muted)' }}>
                    Filter Mapel ({distinctMapels.length}):
                  </span>
                  <button
                    type="button"
                    onClick={() => setFilterCardMapel('')}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold cursor-pointer transition-colors ${
                      filterCardMapel === '' ? 'btn-brand' : 'glass-pill'
                    }`}
                  >
                    Semua ({teachingPairs.length} Kelas)
                  </button>
                  {distinctMapels.map((m) => {
                    const active = filterCardMapel.toLowerCase() === m.toLowerCase();
                    return (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setFilterCardMapel(m)}
                        className={`px-3 py-1.5 rounded-full text-xs font-bold cursor-pointer transition-colors ${
                          active ? 'btn-brand' : 'glass-pill'
                        }`}
                      >
                        {m}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Grid Kartu Mapel & Kelas */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {visibleCards.map((pair) => {
                  const rumpun = RUMPUN_META[getMapelRumpun(pair.mapel)];
                  const prog = cardProgressMap.get(pair.key) ?? {
                    studentCount: 0,
                    gradedCount: 0,
                    avg: '—',
                  };
                  const pct =
                    prog.studentCount > 0
                      ? Math.round((prog.gradedCount / prog.studentCount) * 100)
                      : 0;

                  return (
                    <div
                      key={pair.key}
                      className="glass-card p-4 sm:p-5 flex flex-col justify-between gap-3.5"
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <span
                            className="px-3 py-1 rounded-xl text-xs font-extrabold"
                            style={{
                              background: 'var(--brand-soft, rgba(5, 150, 105, 0.12))',
                              color: 'var(--brand)',
                            }}
                          >
                            Kelas {pair.kelasNama}
                          </span>
                          <span className="glass-pill px-2.5 py-0.5 rounded-full text-[11px] font-bold tabular-nums">
                            {pair.totalJp} JP / pekan
                          </span>
                        </div>

                        <div>
                          <span
                            className={`${rumpun.cardClass} inline-block px-2.5 py-0.5 rounded-lg text-[10.5px] font-extrabold mb-1`}
                          >
                            Rumpun {rumpun.label}
                          </span>
                          <h2 className="text-base font-extrabold leading-snug" style={{ color: 'var(--ink)' }}>
                            {pair.mapel}
                          </h2>
                          {canViewAllMadrasah && scopeMode === 'semua' && (
                            <p className="text-xs mt-0.5 truncate" style={{ color: 'var(--ink-muted)' }}>
                              Pengampu: {pair.guruNama}
                            </p>
                          )}
                        </div>

                        <div className="space-y-1.5 pt-1">
                          <div className="flex items-center justify-between text-[11px] font-semibold tabular-nums" style={{ color: 'var(--ink-muted)' }}>
                            <span>
                              Nilai Terisi: {prog.gradedCount}/{prog.studentCount} siswa
                            </span>
                            <span>Rata-rata NA: {prog.avg}</span>
                          </div>
                          <div className="h-1.5 rounded-full bg-black/10 overflow-hidden">
                            <div
                              className="h-full rounded-full transition-all"
                              style={{
                                width: `${pct}%`,
                                background: 'var(--brand)',
                              }}
                            />
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleOpenPair(pair)}
                        className="btn-brand w-full py-2.5 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
                      >
                        {editable ? (
                          <>
                            <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                            Isi Nilai
                          </>
                        ) : (
                          <>
                            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                            Lihat Nilai
                          </>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </section>
      )}

      {/* =====================================================================
          TAHAP 2: TABEL PENGISIAN NILAI RDM SISWA (SETELAH KLIK "ISI NILAI")
         ===================================================================== */}
      {isGradingOpen && activePair && (
        <div className="glass-card p-3.5 sm:p-5 space-y-4">
          {/* Bar Navigasi Kembali + Pindah Kelas Ampuan & Tambah LM */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setIsGradingOpen(false)}
                className="glass-pill px-3.5 py-1.5 rounded-full text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer hover:brightness-95"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                Pilih Mapel &amp; Kelas Lain
              </button>

              {siblingClassesForActiveMapel.length > 1 && (
                <div className="flex flex-wrap items-center gap-1">
                  {siblingClassesForActiveMapel.map((sib) => {
                    const active = sib.kelasId === activeKelasId;
                    return (
                      <button
                        key={sib.key}
                        type="button"
                        onClick={() => setSelectedKelasId(sib.kelasId)}
                        className={`px-3 py-1.5 rounded-full text-xs font-bold cursor-pointer transition-colors ${
                          active ? 'btn-brand' : 'glass-pill'
                        }`}
                      >
                        {sib.kelasNama}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {editable && (
              <button
                type="button"
                onClick={openAddLm}
                className="px-3.5 py-1.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5 bg-emerald-500/15 text-emerald-700 border border-emerald-500/30 hover:brightness-95 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" /> Tambah Bab / LM
              </button>
            )}
          </div>

          {/* Ringkasan Live Kelas & Status Perubahan */}
          <div
            className="pt-3 border-t flex flex-wrap items-center justify-between gap-2 text-xs"
            style={{ borderColor: 'var(--row-divider)' }}
          >
            <div className="flex flex-wrap items-center gap-1.5 font-bold">
              <span className="glass-pill px-2.5 py-1 rounded-full inline-flex items-center gap-1.5 tabular-nums">
                <Users className="w-3.5 h-3.5" style={{ color: 'var(--brand)' }} aria-hidden="true" />
                {studentsInClass.length} Siswa ({activeKelas?.nama_kelas ?? '-'})
              </span>
              <span className="glass-pill px-2.5 py-1 rounded-full tabular-nums">
                Rata-rata NA: <strong>{classStats.avg}</strong>
              </span>
              <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-700 tabular-nums">
                Tuntas (≥70): {classStats.tuntas}/{classStats.scoredCount}
              </span>
              <span className="glass-pill px-2.5 py-1 rounded-full tabular-nums">
                Tersimpan: {classStats.savedCount}/{studentsInClass.length}
              </span>
            </div>

            <div aria-live="polite" className="font-bold">
              {dirty ? (
                <span className="px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-700 border border-amber-500/30">
                  Belum disimpan
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-emerald-700">
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  Tersinkron
                </span>
              )}
            </div>
          </div>

          {studentsInClass.length === 0 ? (
            <EmptyState
              icon={FileSpreadsheet}
              title="Belum ada siswa aktif di kelas ini"
              description="Tambahkan data siswa pada kelas terkait untuk mulai mengisi nilai RDM."
            />
          ) : (
            <>
              {/* Tampilan Mobile Kompak (< 768px) — 3 kolom skor padat tanpa scroll kanan */}
              <div className="md:hidden space-y-2.5">
                {computedRows.map(({ siswa, draft, calc }, idx) => (
                  <div
                    key={siswa.id}
                    className="p-3 rounded-2xl border space-y-2"
                    style={{
                      background: 'var(--surface-subtle)',
                      borderColor: 'var(--row-divider)',
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold truncate" style={{ color: 'var(--ink)' }}>
                          {idx + 1}. {siswa.nama}
                        </div>
                        <div className="text-[10.5px] font-mono tabular-nums" style={{ color: 'var(--ink-soft)' }}>
                          NIS {siswa.nis} • Rata LM: {calc.avgLm ?? '—'}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold tabular-nums ${getPredikatBadgeClass(
                            calc.predikat
                          )}`}
                        >
                          {calc.hasScore ? `${calc.nilaiAkhir} (${calc.predikat})` : '—'}
                        </span>
                        <button
                          type="button"
                          onClick={() => setRaporSiswaId(siswa.id)}
                          aria-label={`Lihat rapor ${siswa.nama}`}
                          className="p-1.5 rounded-lg bg-emerald-500/15 text-emerald-700 cursor-pointer"
                        >
                          <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-1.5">
                      {lmColumns.map((col) => (
                        <label key={col.id} className="space-y-0.5">
                          <span className="block text-[10px] font-bold truncate" style={{ color: 'var(--ink-muted)' }}>
                            {col.kode}
                          </span>
                          <input
                            type="number"
                            inputMode="decimal"
                            min={0}
                            max={100}
                            step="1"
                            disabled={!editable}
                            value={draft.lm[col.id] ?? ''}
                            onChange={(e) => handleUpdateLmScore(siswa.id, col.id, e.target.value)}
                            placeholder="0–100"
                            className="glass-input w-full px-2 py-1.5 rounded-lg text-xs font-bold text-center tabular-nums disabled:opacity-65"
                          />
                        </label>
                      ))}
                      <label className="space-y-0.5">
                        <span className="block text-[10px] font-extrabold" style={{ color: 'var(--brand)' }}>
                          SAS / PAS
                        </span>
                        <input
                          type="number"
                          inputMode="decimal"
                          min={0}
                          max={100}
                          step="1"
                          disabled={!editable}
                          value={draft.sas}
                          onChange={(e) => handleUpdateSas(siswa.id, e.target.value)}
                          placeholder="0–100"
                          className="glass-input w-full px-2 py-1.5 rounded-lg text-xs font-bold text-center tabular-nums disabled:opacity-65"
                        />
                      </label>
                    </div>

                    {showCatatanField && (
                      <input
                        type="text"
                        aria-label={`Catatan wali untuk ${siswa.nama}`}
                        disabled={!editable}
                        value={draft.catatan_wali}
                        onChange={(e) => handleUpdateCatatan(siswa.id, e.target.value)}
                        placeholder="Catatan capaian…"
                        className="glass-input w-full px-2.5 py-1.5 rounded-lg text-[11px] disabled:opacity-65"
                      />
                    )}
                  </div>
                ))}
              </div>

              {/* Tabel Spreadsheet Inline Desktop (>= 768px) */}
              <div
                className="hidden md:block overflow-x-auto rounded-2xl border"
                style={{ borderColor: 'var(--row-divider)' }}
              >
                <table className="frosted-table w-full text-left border-collapse">
                  <thead>
                    <tr
                      className="text-[11px] uppercase tracking-wider"
                      style={{ color: 'var(--ink-muted)' }}
                    >
                      <th className="py-3 px-3 font-bold text-center w-10">No</th>
                      <th
                        className="py-3 px-3.5 font-bold sticky left-0 z-10 min-w-[190px] border-r"
                        style={{ background: 'var(--table-head-bg)', borderColor: 'var(--row-divider)' }}
                      >
                        Nama Siswa / NIS
                      </th>
                      {lmColumns.map((col) => (
                        <th key={col.id} className="py-2.5 px-2 font-bold text-center min-w-[108px]">
                          <div className="flex flex-col items-center gap-0.5">
                            <div className="inline-flex items-center gap-1">
                              <span>{col.kode}</span>
                              {editable && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => openRenameLm(col)}
                                    aria-label={`Ubah nama ${col.kode}`}
                                    title="Ubah nama bab/materi"
                                    className="p-0.5 rounded hover:bg-black/10 cursor-pointer"
                                  >
                                    <Edit3 className="w-3 h-3" aria-hidden="true" />
                                  </button>
                                  {lmColumns.length > 1 && (
                                    <button
                                      type="button"
                                      onClick={() => requestDeleteLm(col)}
                                      aria-label={`Hapus ${col.kode}`}
                                      title="Hapus kolom LM"
                                      className="p-0.5 rounded text-rose-500 hover:bg-rose-500/15 cursor-pointer"
                                    >
                                      <Trash2 className="w-3 h-3" aria-hidden="true" />
                                    </button>
                                  )}
                                </>
                              )}
                            </div>
                            <span
                              className="text-[10px] font-semibold normal-case truncate max-w-[100px]"
                              style={{ color: 'var(--ink-soft)' }}
                              title={col.nama}
                            >
                              {col.nama}
                            </span>
                          </div>
                        </th>
                      ))}
                      <th className="py-3 px-2.5 font-bold text-center min-w-[78px]">Rata² LM</th>
                      <th className="py-3 px-2.5 font-bold text-center min-w-[92px]" style={{ color: 'var(--brand)' }}>
                        SAS / PAS
                      </th>
                      <th className="py-3 px-2.5 font-bold text-center min-w-[82px]">Nilai Akhir</th>
                      <th className="py-3 px-2 font-bold text-center w-16">Pred.</th>
                      {showCatatanField && (
                        <th className="py-3 px-3 font-bold min-w-[170px]">Catatan Wali</th>
                      )}
                      <th className="py-3 px-3 font-bold text-right w-18">Rapor</th>
                    </tr>
                  </thead>
                  <tbody className="text-sm">
                    {computedRows.map(({ siswa, draft, calc }, idx) => (
                      <tr key={siswa.id}>
                        <td
                          className="py-2.5 px-3 text-center text-xs font-bold tabular-nums"
                          style={{ color: 'var(--ink-muted)' }}
                        >
                          {idx + 1}
                        </td>
                        <td
                          className="py-2.5 px-3.5 sticky left-0 z-10 border-r"
                          style={{ background: 'var(--surface-strong)', borderColor: 'var(--row-divider)' }}
                        >
                          <div className="font-bold text-sm leading-tight truncate max-w-[210px]" style={{ color: 'var(--ink)' }}>
                            {siswa.nama}
                          </div>
                          <div className="text-[11px] font-mono tabular-nums mt-0.5" style={{ color: 'var(--ink-soft)' }}>
                            NIS {siswa.nis}
                          </div>
                        </td>
                        {lmColumns.map((col) => (
                          <td key={col.id} className="py-2 px-2 text-center">
                            <input
                              type="number"
                              inputMode="decimal"
                              min={0}
                              max={100}
                              step="1"
                              aria-label={`${siswa.nama} ${col.kode} (${col.nama})`}
                              disabled={!editable}
                              value={draft.lm[col.id] ?? ''}
                              onChange={(e) => handleUpdateLmScore(siswa.id, col.id, e.target.value)}
                              placeholder="—"
                              className="glass-input w-20 px-2 py-1.5 rounded-xl text-sm font-bold text-center tabular-nums disabled:opacity-65"
                            />
                          </td>
                        ))}
                        <td className="py-2.5 px-2.5 text-center font-bold text-xs tabular-nums" style={{ color: 'var(--ink-muted)' }}>
                          {calc.avgLm !== null ? calc.avgLm.toFixed(1) : '—'}
                        </td>
                        <td className="py-2 px-2 text-center">
                          <input
                            type="number"
                            inputMode="decimal"
                            min={0}
                            max={100}
                            step="1"
                            aria-label={`${siswa.nama} SAS/PAS`}
                            disabled={!editable}
                            value={draft.sas}
                            onChange={(e) => handleUpdateSas(siswa.id, e.target.value)}
                            placeholder="—"
                            className="glass-input w-20 px-2 py-1.5 rounded-xl text-sm font-bold text-center tabular-nums disabled:opacity-65"
                          />
                        </td>
                        <td className="py-2.5 px-2.5 text-center">
                          <span
                            className="inline-flex items-center justify-center min-w-[52px] px-2.5 py-1 rounded-xl text-xs font-extrabold tabular-nums"
                            style={{
                              background: 'var(--brand-soft, rgba(5, 150, 105, 0.14))',
                              color: 'var(--brand)',
                            }}
                          >
                            {calc.hasScore ? calc.nilaiAkhir.toFixed(1) : '—'}
                          </span>
                        </td>
                        <td className="py-2.5 px-2 text-center">
                          <span
                            className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-extrabold ${getPredikatBadgeClass(
                              calc.predikat
                            )}`}
                          >
                            {calc.predikat}
                          </span>
                        </td>
                        {showCatatanField && (
                          <td className="py-2 px-3">
                            <input
                              type="text"
                              aria-label={`Catatan wali untuk ${siswa.nama}`}
                              disabled={!editable}
                              value={draft.catatan_wali}
                              onChange={(e) => handleUpdateCatatan(siswa.id, e.target.value)}
                              placeholder="Catatan capaian…"
                              className="glass-input w-full px-3 py-1.5 rounded-xl text-xs disabled:opacity-65"
                            />
                          </td>
                        )}
                        <td className="py-2.5 px-3 text-right">
                          <button
                            type="button"
                            onClick={() => setRaporSiswaId(siswa.id)}
                            aria-label={`Lihat rapor ${siswa.nama}`}
                            className="px-2.5 py-1.5 rounded-xl bg-emerald-500/15 text-emerald-700 text-xs font-bold hover:bg-emerald-500/25 cursor-pointer"
                          >
                            Rapor
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {editable && (
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <p className="text-[11.5px]" style={{ color: 'var(--ink-muted)' }}>
                    Nilai Akhir = (Rata-rata LM + SAS/PAS) ÷ 2. Gunakan{' '}
                    <strong>Ekspor Excel RDM</strong> untuk file siap unggah ke RDM Kemenag.
                  </p>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleSaveAll()}
                    className="btn-brand px-6 py-2.5 rounded-full text-xs font-bold inline-flex items-center gap-2 disabled:opacity-60 cursor-pointer"
                  >
                    <Save className="w-4 h-4" aria-hidden="true" />
                    {saving ? 'Menyimpan…' : 'Simpan Semua Nilai'}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* Modal Tambah / Edit Nama Bab LM */}
      <Modal
        open={lmModalOpen}
        onClose={() => setLmModalOpen(false)}
        title={editingLm ? `Ubah Nama ${editingLm.kode}` : 'Tambah Bab / Lingkup Materi (LM)'}
      >
        <form onSubmit={handleSaveLmModal} className="p-5 space-y-4">
          <div>
            <label
              htmlFor="lm-nama-input"
              className="block text-xs font-bold mb-1.5"
              style={{ color: 'var(--ink-muted)' }}
            >
              Nama Bab / Lingkup Materi *
            </label>
            <input
              id="lm-nama-input"
              type="text"
              required
              value={lmNameInput}
              onChange={(e) => setLmNameInput(e.target.value)}
              placeholder="Contoh: Bab 3 — Matriks & Determinan…"
              className="glass-input w-full px-4 py-2.5 rounded-2xl text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setLmModalOpen(false)}
              className="glass-pill px-5 py-2.5 rounded-full text-xs font-bold cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="btn-brand px-5 py-2.5 rounded-full text-xs font-bold cursor-pointer"
            >
              {editingLm ? 'Simpan Perubahan' : 'Tambahkan LM'}
            </button>
          </div>
        </form>
      </Modal>

      <RaporModal
        siswaId={raporSiswaId}
        initialSemester={semester}
        onClose={() => setRaporSiswaId(null)}
      />

      <ConfirmDialog
        open={deletingLm !== null}
        title={`Hapus ${deletingLm?.kode ?? 'LM'}`}
        message={`Hapus kolom "${deletingLm?.kode ?? ''} (${deletingLm?.nama ?? ''})"? Perubahan tersimpan setelah Anda menekan Simpan Semua Nilai.`}
        onCancel={() => setDeletingLm(null)}
        onConfirm={confirmDeleteLm}
      />
    </div>
  );
}
