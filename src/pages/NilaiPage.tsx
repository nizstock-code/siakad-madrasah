import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Download,
  Edit3,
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
import { MAPEL_LIST } from '../lib/constants';
import {
  calcNilaiRdm,
  getPredikatBadgeClass,
} from '../lib/format';
import { downloadRdmExcel, type RdmLmColumn } from '../lib/rdmExport';
import { getJadwalForTeacher } from '../lib/scheduleUtils';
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
  const { profile, canEdit, hasRole } = useAuth();
  const {
    data,
    waliKelasId,
    upsertNilaiBatch,
  } = useData();
  const { showToast } = useToast();

  const editable = canEdit('nilai');
  const isFullViewer =
    hasRole('admin') || hasRole('kepsek') || hasRole('waka_kurikulum');
  const showCatatanField =
    hasRole('admin') || hasRole('wali_kelas') || hasRole('waka_kurikulum');

  const [semester, setSemester] = useState<Semester>(data.pengaturan.semester_aktif);
  const [selectedMapel, setSelectedMapel] = useState<string>('');
  const [selectedKelasId, setSelectedKelasId] = useState<number | null>(null);

  const [lmColumns, setLmColumns] = useState<RdmLmColumn[]>(DEFAULT_LM_COLUMNS);
  const [drafts, setDrafts] = useState<Record<number, DraftStudentScore>>({});
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);

  // Modal tambah / edit nama bab LM
  const [lmModalOpen, setLmModalOpen] = useState(false);
  const [editingLm, setEditingLm] = useState<RdmLmColumn | null>(null);
  const [lmNameInput, setLmNameInput] = useState('');

  // Confirm hapus kolom LM
  const [deletingLm, setDeletingLm] = useState<RdmLmColumn | null>(null);

  // Pratinjau Rapor
  const [raporSiswaId, setRaporSiswaId] = useState<number | null>(null);

  // Jadwal yang diampu akun aktif (untuk menentukan tab Mapel -> Kelas)
  const myJadwal = useMemo(
    () => getJadwalForTeacher(data.jadwal, profile, data.guru),
    [data.jadwal, profile, data.guru]
  );

  // Daftar mapel yang tersedia
  const availableMapels = useMemo(() => {
    const mapelSet = new Set<string>();
    if (isFullViewer) {
      data.jadwal.forEach((j) => {
        if (j.mapel.trim()) mapelSet.add(j.mapel.trim());
      });
      MAPEL_LIST.forEach((m) => mapelSet.add(m));
      return Array.from(mapelSet);
    }

    myJadwal.forEach((j) => {
      if (j.mapel.trim()) mapelSet.add(j.mapel.trim());
    });
    (profile?.mapel_ampu || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .forEach((m) => mapelSet.add(m));

    if (waliKelasId !== null) {
      data.jadwal
        .filter((j) => j.kelas_id === waliKelasId)
        .forEach((j) => {
          if (j.mapel.trim()) mapelSet.add(j.mapel.trim());
        });
    }

    if (mapelSet.size === 0) {
      return [...MAPEL_LIST];
    }
    return Array.from(mapelSet);
  }, [isFullViewer, data.jadwal, myJadwal, profile?.mapel_ampu, waliKelasId]);

  const activeMapel = useMemo(() => {
    if (selectedMapel && availableMapels.includes(selectedMapel)) return selectedMapel;
    return availableMapels[0] ?? '';
  }, [selectedMapel, availableMapels]);

  // Daftar kelas untuk mapel terpilih
  const availableKelas = useMemo(() => {
    if (isFullViewer) {
      return [...data.kelas].sort((a, b) => a.id - b.id);
    }
    const kelasIdSet = new Set<number>();
    myJadwal
      .filter((j) => j.mapel.toLowerCase().trim() === activeMapel.toLowerCase().trim())
      .forEach((j) => kelasIdSet.add(j.kelas_id));

    if (waliKelasId !== null) {
      kelasIdSet.add(waliKelasId);
    }

    if (kelasIdSet.size === 0 && myJadwal.length > 0) {
      myJadwal.forEach((j) => kelasIdSet.add(j.kelas_id));
    }

    const filtered = data.kelas.filter((k) => kelasIdSet.has(k.id));
    return (filtered.length > 0 ? filtered : data.kelas).sort((a, b) => a.id - b.id);
  }, [isFullViewer, data.kelas, myJadwal, activeMapel, waliKelasId]);

  const activeKelasId = useMemo(() => {
    if (selectedKelasId !== null && availableKelas.some((k) => k.id === selectedKelasId)) {
      return selectedKelasId;
    }
    return availableKelas[0]?.id ?? null;
  }, [selectedKelasId, availableKelas]);

  const activeKelas = useMemo(
    () => data.kelas.find((k) => k.id === activeKelasId) ?? null,
    [data.kelas, activeKelasId]
  );

  // Semua siswa aktif di kelas yang sedang dipilih (otomatis tampil langsung!)
  const studentsInClass = useMemo(() => {
    if (activeKelasId === null) return [];
    return data.siswa
      .filter((s) => s.kelas_id === activeKelasId && s.status === 'Aktif')
      .sort((a, b) => a.nama.localeCompare(b.nama));
  }, [data.siswa, activeKelasId]);

  // Peta nilai tersimpan untuk (activeMapel, semester)
  const savedNilaiBySiswa = useMemo(() => {
    const map = new Map<number, Nilai>();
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

  // Inisialisasi kolom LM & draft nilai tiap kali Mapel / Kelas / Semester / data.nilai berubah
  useEffect(() => {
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
  }, [activeMapel, activeKelasId, semester, studentsInClass, savedNilaiBySiswa]);

  // Guru pengampu mapel + kelas aktif untuk header Excel RDM
  const activeGuruNama = useMemo(() => {
    const matched = data.jadwal.find(
      (j) =>
        j.kelas_id === activeKelasId &&
        j.mapel.toLowerCase().trim() === activeMapel.toLowerCase().trim()
    );
    return matched?.guru_nama || profile?.nama || '-';
  }, [data.jadwal, activeKelasId, activeMapel, profile?.nama]);

  // Kalkulasi real-time tiap siswa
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
      const saved = savedNilaiBySiswa.has(siswa.id);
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
      // Lewati siswa yang benar-benar belum ada input sama sekali & belum pernah disimpan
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
    <div className="space-y-5">
      {/* Header Halaman */}
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-extrabold" style={{ color: 'var(--ink)' }}>
            Input Nilai RDM
          </h1>
          <p className="text-sm leading-relaxed" style={{ color: 'var(--ink-muted)' }}>
            Format Kurikulum Merdeka (Sumatif Lingkup Materi + SAS/PAS). Nilai Akhir &amp; predikat
            dihitung otomatis real-time dari rata-rata LM dan SAS.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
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

          <button
            type="button"
            onClick={handleExportRdm}
            className="glass-pill px-4 py-2.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5 hover:brightness-95 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)]"
          >
            <Download className="w-4 h-4 text-emerald-600" aria-hidden="true" />
            Ekspor Excel (Format RDM)
          </button>

          {editable && (
            <button
              type="button"
              disabled={saving || studentsInClass.length === 0}
              onClick={() => void handleSaveAll()}
              className="btn-brand px-5 py-2.5 rounded-full text-xs font-bold inline-flex items-center gap-2 disabled:opacity-60 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)] focus-visible:ring-offset-2"
            >
              <Save className="w-4 h-4" aria-hidden="true" />
              {saving ? 'Menyimpan…' : 'Simpan Semua Nilai'}
            </button>
          )}
        </div>
      </div>

      {/* Navigasi Cepat: Per Mapel -> Per Kelas */}
      <div className="glass-card p-4 sm:p-5 space-y-4">
        <div className="space-y-2">
          <div className="text-[11px] font-extrabold uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>
            1. Pilih Mata Pelajaran
          </div>
          <div className="flex flex-wrap gap-1.5">
            {availableMapels.map((mapel) => {
              const active = mapel === activeMapel;
              return (
                <button
                  key={mapel}
                  type="button"
                  onClick={() => {
                    setSelectedMapel(mapel);
                    setSelectedKelasId(null);
                  }}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)] ${
                    active ? 'btn-brand' : 'glass-pill hover:brightness-95'
                  }`}
                >
                  {mapel}
                </button>
              );
            })}
          </div>
        </div>

        <div
          className="pt-3 border-t space-y-2"
          style={{ borderColor: 'var(--row-divider)' }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-[11px] font-extrabold uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>
              2. Pilih Kelas ({activeMapel || '-'})
            </div>
            {editable && (
              <button
                type="button"
                onClick={openAddLm}
                className="px-3.5 py-1.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5 bg-emerald-500/15 text-emerald-700 border border-emerald-500/30 hover:brightness-95 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" /> Tambah Bab / LM
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-1.5">
            {availableKelas.map((kelas) => {
              const active = kelas.id === activeKelasId;
              return (
                <button
                  key={kelas.id}
                  type="button"
                  onClick={() => setSelectedKelasId(kelas.id)}
                  className={`px-4 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)] ${
                    active ? 'btn-brand' : 'glass-pill hover:brightness-95'
                  }`}
                >
                  {kelas.nama_kelas}
                </button>
              );
            })}
          </div>
        </div>

        {/* Ringkasan Live Kelas & Status Perubahan */}
        <div
          className="pt-3 border-t flex flex-wrap items-center justify-between gap-3 text-xs"
          style={{ borderColor: 'var(--row-divider)' }}
        >
          <div className="flex flex-wrap items-center gap-2 font-bold">
            <span className="glass-pill px-3 py-1 rounded-full inline-flex items-center gap-1.5 tabular-nums">
              <Users className="w-3.5 h-3.5" style={{ color: 'var(--brand)' }} aria-hidden="true" />
              {studentsInClass.length} Siswa ({activeKelas?.nama_kelas ?? '-'})
            </span>
            <span className="glass-pill px-3 py-1 rounded-full tabular-nums">
              Rata-rata NA: <strong>{classStats.avg}</strong>
            </span>
            <span className="px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-700 tabular-nums">
              Tuntas (≥70): {classStats.tuntas}/{classStats.scoredCount}
            </span>
            <span className="glass-pill px-3 py-1 rounded-full tabular-nums">
              Tersimpan: {classStats.savedCount}/{studentsInClass.length}
            </span>
          </div>

          <div aria-live="polite" className="font-bold">
            {dirty ? (
              <span className="px-3 py-1 rounded-full bg-amber-500/15 text-amber-700 border border-amber-500/30">
                Ada perubahan belum disimpan
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-emerald-700">
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                Tersinkron
              </span>
            )}
          </div>
        </div>

        {/* Kosong jika belum ada siswa di kelas */}
        {studentsInClass.length === 0 ? (
          <EmptyState
            icon={FileSpreadsheet}
            title="Belum ada siswa aktif di kelas ini"
            description="Tambahkan data siswa pada kelas terkait untuk mulai mengisi nilai RDM."
          />
        ) : (
          <>
            {/* Kartu Inline Input Mobile (responsif & mudah diketik di HP) */}
            <div className="md:hidden space-y-3">
              {computedRows.map(({ siswa, draft, calc }, idx) => (
                <div
                  key={siswa.id}
                  className="p-4 rounded-2xl border space-y-3"
                  style={{
                    background: 'var(--surface-subtle)',
                    borderColor: 'var(--row-divider)',
                  }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-7 h-7 rounded-xl text-[11px] font-extrabold flex items-center justify-center shrink-0 tabular-nums"
                        style={{ background: 'var(--surface-strong)', color: 'var(--ink-muted)' }}
                      >
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm font-extrabold truncate" style={{ color: 'var(--ink)' }}>
                          {siswa.nama}
                        </div>
                        <div className="text-[11px] font-mono tabular-nums" style={{ color: 'var(--ink-soft)' }}>
                          NIS {siswa.nis}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-extrabold tabular-nums ${getPredikatBadgeClass(
                          calc.predikat
                        )}`}
                      >
                        {calc.hasScore ? `${calc.nilaiAkhir} (${calc.predikat})` : '—'}
                      </span>
                      <button
                        type="button"
                        onClick={() => setRaporSiswaId(siswa.id)}
                        aria-label={`Lihat rapor ${siswa.nama}`}
                        className="p-1.5 rounded-lg bg-[#E6FAF2] text-[#059669] cursor-pointer"
                      >
                        <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {lmColumns.map((col) => (
                      <label key={col.id} className="space-y-1">
                        <span className="block text-[10.5px] font-bold truncate" style={{ color: 'var(--ink-muted)' }}>
                          {col.kode} • {col.nama}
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
                          placeholder="0–100…"
                          className="glass-input w-full px-3 py-2 rounded-xl text-sm font-bold text-center tabular-nums disabled:opacity-65"
                        />
                      </label>
                    ))}
                    <label className="space-y-1">
                      <span className="block text-[10.5px] font-bold" style={{ color: 'var(--brand)' }}>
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
                        placeholder="0–100…"
                        className="glass-input w-full px-3 py-2 rounded-xl text-sm font-bold text-center tabular-nums disabled:opacity-65"
                      />
                    </label>
                  </div>

                  <div className="flex items-center justify-between text-[11px] font-semibold pt-2 border-t tabular-nums" style={{ borderColor: 'var(--row-divider)', color: 'var(--ink-muted)' }}>
                    <span>Rata-rata LM: <strong>{calc.avgLm ?? '—'}</strong></span>
                    <span>Nilai Akhir: <strong>{calc.hasScore ? calc.nilaiAkhir : '—'}</strong></span>
                  </div>

                  {showCatatanField && (
                    <input
                      type="text"
                      aria-label={`Catatan wali untuk ${siswa.nama}`}
                      disabled={!editable}
                      value={draft.catatan_wali}
                      onChange={(e) => handleUpdateCatatan(siswa.id, e.target.value)}
                      placeholder="Catatan / deskripsi capaian…"
                      className="glass-input w-full px-3 py-2 rounded-xl text-xs disabled:opacity-65"
                    />
                  )}
                </div>
              ))}
            </div>

            {/* Tabel Spreadsheet Inline Desktop */}
            <div
              className="hidden md:block overflow-x-auto rounded-2xl border"
              style={{ borderColor: 'var(--row-divider)' }}
            >
              <table className="frosted-table w-full text-left border-collapse min-w-[820px]">
                <thead>
                  <tr
                    className="text-[11px] uppercase tracking-wider"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    <th className="py-3 px-3 font-bold text-center w-11">No</th>
                    <th
                      className="py-3 px-3.5 font-bold sticky left-0 z-10 min-w-[200px] border-r"
                      style={{ background: 'var(--table-head-bg)', borderColor: 'var(--row-divider)' }}
                    >
                      Nama Siswa / NIS
                    </th>
                    {lmColumns.map((col) => (
                      <th key={col.id} className="py-2.5 px-2 font-bold text-center min-w-[116px]">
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
                          <span className="text-[10px] font-semibold normal-case truncate max-w-[106px]" style={{ color: 'var(--ink-soft)' }} title={col.nama}>
                            {col.nama}
                          </span>
                        </div>
                      </th>
                    ))}
                    <th className="py-3 px-2.5 font-bold text-center min-w-[82px]">
                      Rata² LM
                    </th>
                    <th className="py-3 px-2.5 font-bold text-center min-w-[96px]" style={{ color: 'var(--brand)' }}>
                      SAS / PAS
                    </th>
                    <th className="py-3 px-2.5 font-bold text-center min-w-[86px]">
                      Nilai Akhir
                    </th>
                    <th className="py-3 px-2 font-bold text-center w-20">Pred.</th>
                    {showCatatanField && (
                      <th className="py-3 px-3 font-bold min-w-[180px]">Catatan Wali</th>
                    )}
                    <th className="py-3 px-3 font-bold text-right w-20">Rapor</th>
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
                        <div className="font-bold text-sm leading-tight truncate max-w-[220px]" style={{ color: 'var(--ink)' }}>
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
                            className="glass-input w-20 px-2 py-1.5 rounded-xl text-sm font-bold text-center tabular-nums disabled:opacity-65 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)]"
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
                          className="glass-input w-20 px-2 py-1.5 rounded-xl text-sm font-bold text-center tabular-nums disabled:opacity-65 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)]"
                        />
                      </td>
                      <td className="py-2.5 px-2.5 text-center">
                        <span
                          className="inline-flex items-center justify-center min-w-[54px] px-2.5 py-1 rounded-xl text-xs font-extrabold tabular-nums"
                          style={{
                            background: 'rgba(124, 92, 240, 0.14)',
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
                          className="px-2.5 py-1.5 rounded-xl bg-[#E6FAF2] text-[#059669] text-xs font-bold hover:brightness-95 cursor-pointer"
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
                  Tips: Nilai Akhir = (Rata-rata LM + SAS/PAS) ÷ 2. Gunakan tombol{' '}
                  <strong>Ekspor Excel (Format RDM)</strong> untuk file siap unggah ke RDM Kemenag.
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
              autoFocus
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
