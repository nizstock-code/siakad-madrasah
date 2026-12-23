import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { DEFAULT_PENGATURAN } from '../lib/constants';
import { getTodayISO } from '../lib/format';
import { requireSupabase, supabase } from '../lib/supabase';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';
import type {
  AcademicDataState,
  DomainTable,
  Kelas,
  Pengaturan,
  Siswa,
} from '../types/database';

interface AbsensiStats {
  pct: number;
  hadir: number;
  nonHadir: number;
  totalRec: number;
}

interface DataContextValue {
  data: AcademicDataState;
  isFetching: boolean;
  lastError: string | null;
  todayISO: string;
  waliKelasId: number | null;
  scopedSiswa: Siswa[];
  refreshAll: () => Promise<void>;
  insertRow: <T extends Record<string, unknown>>(table: Exclude<DomainTable, 'pengaturan'>, payload: T) => Promise<void>;
  updateRow: <T extends Record<string, unknown>>(table: Exclude<DomainTable, 'pengaturan'>, id: number | string, payload: T) => Promise<void>;
  deleteRow: (table: Exclude<DomainTable, 'pengaturan'>, id: number | string) => Promise<void>;
  savePengaturan: (payload: Omit<Pengaturan, 'id' | 'created_at' | 'updated_at'>) => Promise<void>;
  upsertAbsensiBatch: (
    rows: Array<{
      tanggal: string;
      siswa_id: number;
      kelas_id: number;
      status: string;
      keterangan: string;
    }>
  ) => Promise<void>;
  getKelasById: (id: number | null | undefined) => Kelas | null;
  getSiswaById: (id: number | null | undefined) => Siswa | null;
  getSiswaAvgNilai: (siswaId: number) => string | null;
  getAbsensiStats: (siswaList: Siswa[], dateISO?: string) => AbsensiStats;
}

const INITIAL_DATA: AcademicDataState = {
  pengaturan: DEFAULT_PENGATURAN,
  pengguna: [],
  kelas: [],
  guru: [],
  siswa: [],
  jadwal: [],
  absensi: [],
  nilai: [],
  kesiswaan: [],
  pengumuman: [],
};

const DataContext = createContext<DataContextValue | null>(null);

export function DataProvider({ children }: { children: ReactNode }) {
  const { profile, authUser } = useAuth();
  const { showToast } = useToast();
  const [data, setData] = useState<AcademicDataState>(INITIAL_DATA);
  const [isFetching, setIsFetching] = useState(false);
  const [lastError, setLastError] = useState<string | null>(null);

  const todayISO = useMemo(() => getTodayISO(), []);

  const refreshAll = useCallback(async () => {
    if (!supabase || !profile) return;
    setIsFetching(true);
    setLastError(null);
    try {
      const [
        kelasRes,
        siswaRes,
        guruRes,
        jadwalRes,
        absensiRes,
        nilaiRes,
        pengumumanRes,
        kesiswaanRes,
        pengaturanRes,
        penggunaRes,
      ] = await Promise.all([
        supabase.from('kelas').select('*').order('nama_kelas', { ascending: true }),
        supabase.from('siswa').select('*').order('nama', { ascending: true }),
        supabase.from('guru').select('*').order('nama', { ascending: true }),
        supabase.from('jadwal').select('*').order('id', { ascending: true }),
        supabase.from('absensi').select('*').order('tanggal', { ascending: false }).limit(2000),
        supabase.from('nilai').select('*').order('id', { ascending: true }),
        supabase.from('pengumuman').select('*').order('tanggal', { ascending: false }).order('id', { ascending: false }),
        supabase.from('kesiswaan').select('*').order('tanggal', { ascending: false }).order('id', { ascending: false }),
        supabase.from('pengaturan').select('*').eq('id', 1).maybeSingle(),
        supabase.from('pengguna').select('*').order('nama', { ascending: true }),
      ]);

      const errors: string[] = [];
      if (kelasRes.error) errors.push(`kelas: ${kelasRes.error.message}`);
      if (siswaRes.error) errors.push(`siswa: ${siswaRes.error.message}`);
      if (guruRes.error) errors.push(`guru: ${guruRes.error.message}`);
      if (jadwalRes.error) errors.push(`jadwal: ${jadwalRes.error.message}`);
      if (absensiRes.error) errors.push(`absensi: ${absensiRes.error.message}`);
      if (nilaiRes.error) errors.push(`nilai: ${nilaiRes.error.message}`);
      if (pengumumanRes.error) errors.push(`pengumuman: ${pengumumanRes.error.message}`);
      if (kesiswaanRes.error) errors.push(`kesiswaan: ${kesiswaanRes.error.message}`);
      if (pengaturanRes.error) errors.push(`pengaturan: ${pengaturanRes.error.message}`);
      if (penggunaRes.error) errors.push(`pengguna: ${penggunaRes.error.message}`);

      setData({
        kelas: (kelasRes.data ?? []) as AcademicDataState['kelas'],
        siswa: (siswaRes.data ?? []) as AcademicDataState['siswa'],
        guru: (guruRes.data ?? []) as AcademicDataState['guru'],
        jadwal: (jadwalRes.data ?? []) as AcademicDataState['jadwal'],
        absensi: (absensiRes.data ?? []) as AcademicDataState['absensi'],
        nilai: (nilaiRes.data ?? []) as AcademicDataState['nilai'],
        pengumuman: (pengumumanRes.data ?? []) as AcademicDataState['pengumuman'],
        kesiswaan: (kesiswaanRes.data ?? []) as AcademicDataState['kesiswaan'],
        pengaturan: (pengaturanRes.data as Pengaturan | null) ?? DEFAULT_PENGATURAN,
        pengguna: (penggunaRes.data ?? []) as AcademicDataState['pengguna'],
      });

      if (errors.length > 0) {
        const msg = `Sebagian tabel gagal dimuat: ${errors.join('; ')}`;
        setLastError(msg);
        showToast('Sebagian data Supabase gagal dimuat. Cek kebijakan RLS atau skema.', 'error');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Kesalahan jaringan saat memuat data.';
      setLastError(msg);
      showToast(msg, 'error');
    } finally {
      setIsFetching(false);
    }
  }, [profile, showToast]);

  useEffect(() => {
    if (profile) {
      void refreshAll();
    } else {
      setData(INITIAL_DATA);
      setLastError(null);
    }
  }, [profile, refreshAll]);

  const insertRow = useCallback(
    async <T extends Record<string, unknown>>(
      table: Exclude<DomainTable, 'pengaturan'>,
      payload: T
    ) => {
      const client = requireSupabase();
      const clean: Record<string, unknown> = { ...payload };
      if (table === 'nilai') delete clean.nilai_akhir;
      if (['absensi', 'nilai', 'kesiswaan', 'pengumuman'].includes(table) && authUser?.id) {
        clean.created_by = authUser.id;
      }
      setIsFetching(true);
      try {
        const { error } = await client.from(table).insert([clean]);
        if (error) throw error;
        await refreshAll();
      } finally {
        setIsFetching(false);
      }
    },
    [authUser?.id, refreshAll]
  );

  const updateRow = useCallback(
    async <T extends Record<string, unknown>>(
      table: Exclude<DomainTable, 'pengaturan'>,
      id: number | string,
      payload: T
    ) => {
      const client = requireSupabase();
      const clean: Record<string, unknown> = { ...payload };
      if (table === 'nilai') delete clean.nilai_akhir;
      setIsFetching(true);
      try {
        const { error } = await client.from(table).update(clean).eq('id', id);
        if (error) throw error;
        await refreshAll();
      } finally {
        setIsFetching(false);
      }
    },
    [refreshAll]
  );

  const deleteRow = useCallback(
    async (table: Exclude<DomainTable, 'pengaturan'>, id: number | string) => {
      const client = requireSupabase();
      setIsFetching(true);
      try {
        const { error } = await client.from(table).delete().eq('id', id);
        if (error) throw error;
        await refreshAll();
      } finally {
        setIsFetching(false);
      }
    },
    [refreshAll]
  );

  const savePengaturan = useCallback(
    async (payload: Omit<Pengaturan, 'id' | 'created_at' | 'updated_at'>) => {
      const client = requireSupabase();
      setIsFetching(true);
      try {
        const { error } = await client.from('pengaturan').upsert({ id: 1, ...payload });
        if (error) throw error;
        await refreshAll();
      } finally {
        setIsFetching(false);
      }
    },
    [refreshAll]
  );

  const upsertAbsensiBatch = useCallback(
    async (
      rows: Array<{
        tanggal: string;
        siswa_id: number;
        kelas_id: number;
        status: string;
        keterangan: string;
      }>
    ) => {
      if (rows.length === 0) return;
      const client = requireSupabase();
      setIsFetching(true);
      try {
        const enriched = rows.map((row) => ({
          ...row,
          created_by: authUser?.id ?? null,
        }));
        const { error } = await client
          .from('absensi')
          .upsert(enriched, { onConflict: 'tanggal,siswa_id' });
        if (error) throw error;
        await refreshAll();
      } finally {
        setIsFetching(false);
      }
    },
    [authUser?.id, refreshAll]
  );

  const waliKelasId = useMemo(() => {
    if (!profile || profile.role !== 'wali_kelas' || !profile.kelas_binaan) return null;
    const found = data.kelas.find(
      (k) => k.nama_kelas.toLowerCase().trim() === profile.kelas_binaan.toLowerCase().trim()
    );
    return found ? found.id : null;
  }, [profile, data.kelas]);

  const scopedSiswa = useMemo(() => {
    if (waliKelasId !== null) {
      return data.siswa.filter((s) => s.kelas_id === waliKelasId);
    }
    return data.siswa;
  }, [data.siswa, waliKelasId]);

  const getKelasById = useCallback(
    (id: number | null | undefined) => {
      if (id === null || id === undefined) return null;
      return data.kelas.find((k) => k.id === id) ?? null;
    },
    [data.kelas]
  );

  const getSiswaById = useCallback(
    (id: number | null | undefined) => {
      if (id === null || id === undefined) return null;
      return data.siswa.find((s) => s.id === id) ?? null;
    },
    [data.siswa]
  );

  const getSiswaAvgNilai = useCallback(
    (siswaId: number) => {
      const list = data.nilai.filter((n) => n.siswa_id === siswaId);
      if (!list.length) return null;
      const sum = list.reduce((acc, n) => acc + Number(n.nilai_akhir ?? 0), 0);
      return (sum / list.length).toFixed(1);
    },
    [data.nilai]
  );

  const getAbsensiStats = useCallback(
    (siswaList: Siswa[], dateISO = todayISO): AbsensiStats => {
      const ids = new Set(siswaList.map((s) => s.id));
      const records = data.absensi.filter(
        (a) => String(a.tanggal).slice(0, 10) === dateISO && ids.has(a.siswa_id)
      );
      const hadir = records.filter((a) => a.status === 'Hadir').length;
      const nonHadir = records.filter((a) => a.status !== 'Hadir').length;
      const pct = records.length ? Math.round((hadir / records.length) * 100) : 0;
      return { pct, hadir, nonHadir, totalRec: records.length };
    },
    [data.absensi, todayISO]
  );

  const value = useMemo<DataContextValue>(
    () => ({
      data,
      isFetching,
      lastError,
      todayISO,
      waliKelasId,
      scopedSiswa,
      refreshAll,
      insertRow,
      updateRow,
      deleteRow,
      savePengaturan,
      upsertAbsensiBatch,
      getKelasById,
      getSiswaById,
      getSiswaAvgNilai,
      getAbsensiStats,
    }),
    [
      data,
      isFetching,
      lastError,
      todayISO,
      waliKelasId,
      scopedSiswa,
      refreshAll,
      insertRow,
      updateRow,
      deleteRow,
      savePengaturan,
      upsertAbsensiBatch,
      getKelasById,
      getSiswaById,
      getSiswaAvgNilai,
      getAbsensiStats,
    ]
  );

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData() {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData harus digunakan di dalam DataProvider');
  return ctx;
}
