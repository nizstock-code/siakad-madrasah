import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { normalizePengaturan } from '../lib/branding';
import { DEFAULT_PENGATURAN, getPrimaryRole, normalizeRoles } from '../lib/constants';
import { loadDemoData, saveDemoData } from '../lib/demoStore';
import { calcNilaiAkhir, calcNilaiRdm, getNowWibTimeString, getTodayISO } from '../lib/format';
import { requireSupabase, supabase } from '../lib/supabase';
import { useAuth } from './AuthContext';
import { useTheme } from './ThemeContext';
import { useToast } from './ToastContext';
import type {
  AcademicDataState,
  DomainTable,
  Guru,
  Jadwal,
  Kelas,
  NilaiLingkupMateri,
  Pengaturan,
  Pengguna,
  RoleKey,
  Semester,
  Siswa,
} from '../types/database';

interface AbsensiStats {
  pct: number;
  hadir: number;
  sakit: number;
  izin: number;
  alpha: number;
  terlambat: number;
  nonHadir: number;
  totalRec: number;
}

export interface UpsertNilaiBatchRow {
  siswa_id: number;
  mapel: string;
  semester: Semester;
  tugas: number;
  uts: number;
  uas: number;
  nilai_lm: NilaiLingkupMateri[];
  nilai_sas: number | null;
  nilai_akhir: number;
  catatan_wali: string;
}

interface DataContextValue {
  data: AcademicDataState;
  isFetching: boolean;
  lastError: string | null;
  todayISO: string;
  waliKelasId: number | null;
  scopedSiswa: Siswa[];
  refreshAll: () => Promise<void>;
  insertRow: <T extends Record<string, unknown>>(
    table: Exclude<DomainTable, 'pengaturan'>,
    payload: T
  ) => Promise<void>;
  updateRow: <T extends Record<string, unknown>>(
    table: Exclude<DomainTable, 'pengaturan'>,
    id: number | string,
    payload: T
  ) => Promise<void>;
  deleteRow: (table: Exclude<DomainTable, 'pengaturan'>, id: number | string) => Promise<void>;
  replaceAllJadwal: (
    rows: Array<Omit<Jadwal, 'id' | 'created_at' | 'updated_at'>>
  ) => Promise<void>;
  savePengaturan: (
    payload: Omit<Pengaturan, 'id' | 'created_at' | 'updated_at'>
  ) => Promise<void>;
  upsertAbsensiBatch: (
    rows: Array<{
      tanggal: string;
      siswa_id: number;
      kelas_id: number;
      status: string;
      keterangan: string;
    }>
  ) => Promise<void>;
  upsertAbsensiGuruBatch: (
    rows: Array<{
      tanggal: string;
      guru_id: number;
      jam_masuk: string;
      status: string;
      keterangan: string;
    }>
  ) => Promise<void>;
  upsertNilaiBatch: (rows: UpsertNilaiBatchRow[]) => Promise<void>;
  getKelasById: (id: number | null | undefined) => Kelas | null;
  getSiswaById: (id: number | null | undefined) => Siswa | null;
  getGuruById: (id: number | null | undefined) => Guru | null;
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
  jurnal_mengajar: [],
  absensi_guru: [],
  nilai: [],
  kesiswaan: [],
  pengumuman: [],
  kalender_pendidikan: [],
};

const DataContext = createContext<DataContextValue | null>(null);

function normalizePenggunaList(rows: unknown[]): Pengguna[] {
  return rows.map((raw) => {
    const r = raw as Record<string, unknown>;
    const roles = normalizeRoles(
      Array.isArray(r.roles) ? (r.roles as RoleKey[]) : null,
      (r.role as RoleKey) ?? 'guru'
    );
    return {
      ...(r as unknown as Pengguna),
      roles,
      role: getPrimaryRole(roles),
      guru_id: typeof r.guru_id === 'number' ? r.guru_id : r.guru_id ? Number(r.guru_id) : null,
    };
  });
}

function nextId(rows: Array<{ id?: number | string }>): number {
  let max = 0;
  rows.forEach((r) => {
    const n = Number(r.id);
    if (!Number.isNaN(n) && n > max) max = n;
  });
  return max + 1;
}

export function DataProvider({ children }: { children: ReactNode }) {
  const { profile, realProfile, authUser, effectiveRoles, isDemoMode, refreshProfile } = useAuth();
  const { applyBranding } = useTheme();
  const { showToast } = useToast();
  const [data, setData] = useState<AcademicDataState>(INITIAL_DATA);
  const [isFetching, setIsFetching] = useState(false);
  const [lastError, setLastError] = useState<string | null>(null);

  const todayISO = useMemo(() => getTodayISO(), []);
  const activeAuthId = realProfile?.id ?? null;

  const refreshAll = useCallback(async () => {
    if (!activeAuthId) return;

    if (isDemoMode) {
      const demo = loadDemoData();
      const normalized = normalizePengaturan(demo.pengaturan);
      setData({ ...demo, pengaturan: normalized });
      applyBranding(normalized);
      setLastError(null);
      return;
    }

    if (!supabase) return;
    setIsFetching(true);
    setLastError(null);
    try {
      const [
        kelasRes,
        siswaRes,
        guruRes,
        jadwalRes,
        absensiRes,
        jurnalRes,
        absensiGuruRes,
        nilaiRes,
        pengumumanRes,
        kesiswaanRes,
        pengaturanRes,
        penggunaRes,
        kalenderRes,
      ] = await Promise.all([
        supabase.from('kelas').select('*').order('nama_kelas', { ascending: true }),
        supabase.from('siswa').select('*').order('nama', { ascending: true }),
        supabase.from('guru').select('*').order('nama', { ascending: true }),
        supabase.from('jadwal').select('*').order('id', { ascending: true }),
        supabase.from('absensi').select('*').order('tanggal', { ascending: false }).limit(2000),
        supabase.from('jurnal_mengajar').select('*').order('tanggal', { ascending: false }).order('id', { ascending: false }).limit(500),
        supabase.from('absensi_guru').select('*').order('tanggal', { ascending: false }).order('id', { ascending: false }).limit(1000),
        supabase.from('nilai').select('*').order('id', { ascending: true }),
        supabase.from('pengumuman').select('*').order('tanggal', { ascending: false }).order('id', { ascending: false }),
        supabase.from('kesiswaan').select('*').order('tanggal', { ascending: false }).order('id', { ascending: false }),
        supabase.from('pengaturan').select('*').eq('id', 1).maybeSingle(),
        supabase.from('pengguna').select('*').order('nama', { ascending: true }),
        supabase.from('kalender_pendidikan').select('*').order('tanggal_mulai', { ascending: true }).order('id', { ascending: true }),
      ]);

      const errors: string[] = [];
      if (kelasRes.error) errors.push(`kelas: ${kelasRes.error.message}`);
      if (siswaRes.error) errors.push(`siswa: ${siswaRes.error.message}`);
      if (guruRes.error) errors.push(`guru: ${guruRes.error.message}`);
      if (jadwalRes.error) errors.push(`jadwal: ${jadwalRes.error.message}`);
      if (absensiRes.error) errors.push(`absensi: ${absensiRes.error.message}`);
      if (jurnalRes.error) errors.push(`jurnal_mengajar: ${jurnalRes.error.message}`);
      if (absensiGuruRes.error) errors.push(`absensi_guru: ${absensiGuruRes.error.message}`);
      if (nilaiRes.error) errors.push(`nilai: ${nilaiRes.error.message}`);
      if (pengumumanRes.error) errors.push(`pengumuman: ${pengumumanRes.error.message}`);
      if (kesiswaanRes.error) errors.push(`kesiswaan: ${kesiswaanRes.error.message}`);
      if (pengaturanRes.error) errors.push(`pengaturan: ${pengaturanRes.error.message}`);
      if (penggunaRes.error) errors.push(`pengguna: ${penggunaRes.error.message}`);
      if (kalenderRes.error) errors.push(`kalender_pendidikan: ${kalenderRes.error.message}`);

      const normalizedPengaturan = normalizePengaturan(
        (pengaturanRes.data as Partial<Pengaturan> | null) ?? DEFAULT_PENGATURAN
      );

      setData({
        kelas: (kelasRes.data ?? []) as AcademicDataState['kelas'],
        siswa: (siswaRes.data ?? []) as AcademicDataState['siswa'],
        guru: (guruRes.data ?? []) as AcademicDataState['guru'],
        jadwal: (jadwalRes.data ?? []) as AcademicDataState['jadwal'],
        absensi: (absensiRes.data ?? []) as AcademicDataState['absensi'],
        jurnal_mengajar: (jurnalRes.data ?? []) as AcademicDataState['jurnal_mengajar'],
        absensi_guru: (absensiGuruRes.data ?? []) as AcademicDataState['absensi_guru'],
        nilai: (nilaiRes.data ?? []) as AcademicDataState['nilai'],
        pengumuman: (pengumumanRes.data ?? []) as AcademicDataState['pengumuman'],
        kesiswaan: (kesiswaanRes.data ?? []) as AcademicDataState['kesiswaan'],
        pengaturan: normalizedPengaturan,
        pengguna: normalizePenggunaList(penggunaRes.data ?? []),
        kalender_pendidikan: (kalenderRes.data ?? []) as AcademicDataState['kalender_pendidikan'],
      });
      applyBranding(normalizedPengaturan);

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
  }, [activeAuthId, isDemoMode, showToast, applyBranding]);

  useEffect(() => {
    if (activeAuthId) {
      void refreshAll();
    } else {
      setData(INITIAL_DATA);
      setLastError(null);
    }
  }, [activeAuthId, refreshAll]);

  const mutateDemo = useCallback(
    (updater: (prev: AcademicDataState) => AcademicDataState) => {
      setData((prev) => {
        const next = updater(prev);
        saveDemoData(next);
        return next;
      });
    },
    []
  );

  const insertRow = useCallback(
    async <T extends Record<string, unknown>>(
      table: Exclude<DomainTable, 'pengaturan'>,
      payload: T
    ) => {
      const clean: Record<string, unknown> = { ...payload };

      if (isDemoMode) {
        mutateDemo((prev) => {
          const list = [...(prev[table] as unknown as Array<Record<string, unknown>>)];
          const row: Record<string, unknown> = { ...clean, id: nextId(list as Array<{ id: number }>) };
          if (table === 'nilai') {
            if (Array.isArray(row.nilai_lm) || row.nilai_sas !== undefined) {
              row.nilai_akhir = calcNilaiRdm(
                (row.nilai_lm as NilaiLingkupMateri[]) ?? [],
                row.nilai_sas as number | null | undefined
              ).nilaiAkhir;
            } else {
              row.nilai_akhir = calcNilaiAkhir(Number(row.tugas), Number(row.uts), Number(row.uas));
            }
          }
          if (table === 'kelas' || table === 'guru' || table === 'siswa') {
            row.is_active = row.is_active ?? true;
          }

          let nextAbsensiGuru = prev.absensi_guru;
          if (table === 'jurnal_mengajar') {
            const guruName = String(row.guru_nama ?? '').toLowerCase().trim();
            const matchedGuru =
              typeof row.guru_id === 'number'
                ? row.guru_id
                : prev.guru.find((g) => g.nama.toLowerCase().trim() === guruName)?.id ?? null;
            if (matchedGuru) {
              const tanggal = String(row.tanggal ?? todayISO).slice(0, 10);
              const jamNow = getNowWibTimeString();
              const mapel = String(row.mapel ?? '');
              nextAbsensiGuru = [...prev.absensi_guru];
              const idx = nextAbsensiGuru.findIndex(
                (a) => String(a.tanggal).slice(0, 10) === tanggal && a.guru_id === matchedGuru
              );
              if (idx >= 0) {
                nextAbsensiGuru[idx] = {
                  ...nextAbsensiGuru[idx],
                  status: 'Hadir',
                  jam_masuk: nextAbsensiGuru[idx].jam_masuk?.trim() || jamNow,
                  keterangan:
                    nextAbsensiGuru[idx].keterangan?.trim() ||
                    `Otomatis dari Jurnal Mengajar (${mapel})`,
                };
              } else {
                nextAbsensiGuru.unshift({
                  id: nextId(nextAbsensiGuru),
                  tanggal,
                  guru_id: matchedGuru,
                  jam_masuk: jamNow,
                  status: 'Hadir',
                  keterangan: `Otomatis dari Jurnal Mengajar (${mapel})`,
                });
              }
            }
          }

          return {
            ...prev,
            [table]: [row, ...list],
            absensi_guru: nextAbsensiGuru,
          };
        });
        return;
      }

      const client = requireSupabase();
      if (
        [
          'absensi',
          'jurnal_mengajar',
          'absensi_guru',
          'nilai',
          'kesiswaan',
          'pengumuman',
          'kalender_pendidikan',
        ].includes(table) &&
        authUser?.id
      ) {
        clean.created_by = authUser.id;
      }
      setIsFetching(true);
      try {
        const { error } = await client.from(table).insert([clean]);
        if (error) {
          const msgLower = error.message.toLowerCase();
          if (table === 'jurnal_mengajar' && (error.code === '42703' || error.code === 'PGRST204' || msgLower.includes('metode'))) {
            const withoutMetode = { ...clean };
            delete withoutMetode.metode;
            const { error: retryErr } = await client.from(table).insert([withoutMetode]);
            if (retryErr) throw retryErr;
          } else {
            throw error;
          }
        }
        await refreshAll();
      } finally {
        setIsFetching(false);
      }
    },
    [isDemoMode, mutateDemo, authUser?.id, refreshAll, todayISO]
  );

  const updateRow = useCallback(
    async <T extends Record<string, unknown>>(
      table: Exclude<DomainTable, 'pengaturan'>,
      id: number | string,
      payload: T
    ) => {
      const clean: Record<string, unknown> = { ...payload };
      if (table === 'pengguna' && Array.isArray(clean.roles)) {
        const normalized = normalizeRoles(clean.roles as RoleKey[], null);
        clean.roles = normalized;
        clean.role = getPrimaryRole(normalized);
      }

      if (isDemoMode) {
        mutateDemo((prev) => {
          let nextAbsensiGuru = prev.absensi_guru;
          const list = (prev[table] as unknown as Array<Record<string, unknown>>).map((item) => {
            if (String(item.id) !== String(id)) return item;
            const merged = { ...item, ...clean };
            if (table === 'nilai') {
              if (Array.isArray(merged.nilai_lm) || merged.nilai_sas !== undefined) {
                merged.nilai_akhir = calcNilaiRdm(
                  (merged.nilai_lm as NilaiLingkupMateri[]) ?? [],
                  merged.nilai_sas as number | null | undefined
                ).nilaiAkhir;
              } else {
                merged.nilai_akhir = calcNilaiAkhir(
                  Number(merged.tugas),
                  Number(merged.uts),
                  Number(merged.uas)
                );
              }
            }
            if (table === 'jurnal_mengajar') {
              const guruName = String(merged.guru_nama ?? '').toLowerCase().trim();
              const matchedGuru =
                typeof merged.guru_id === 'number'
                  ? merged.guru_id
                  : prev.guru.find((g) => g.nama.toLowerCase().trim() === guruName)?.id ?? null;
              if (matchedGuru) {
                const tanggal = String(merged.tanggal ?? todayISO).slice(0, 10);
                const jamNow = getNowWibTimeString();
                const mapel = String(merged.mapel ?? '');
                nextAbsensiGuru = [...nextAbsensiGuru];
                const idx = nextAbsensiGuru.findIndex(
                  (a) => String(a.tanggal).slice(0, 10) === tanggal && a.guru_id === matchedGuru
                );
                if (idx >= 0) {
                  nextAbsensiGuru[idx] = {
                    ...nextAbsensiGuru[idx],
                    status: 'Hadir',
                    jam_masuk: nextAbsensiGuru[idx].jam_masuk?.trim() || jamNow,
                    keterangan:
                      nextAbsensiGuru[idx].keterangan?.trim() ||
                      `Otomatis dari Jurnal Mengajar (${mapel})`,
                  };
                } else {
                  nextAbsensiGuru.unshift({
                    id: nextId(nextAbsensiGuru),
                    tanggal,
                    guru_id: matchedGuru,
                    jam_masuk: jamNow,
                    status: 'Hadir',
                    keterangan: `Otomatis dari Jurnal Mengajar (${mapel})`,
                  });
                }
              }
            }
            return merged;
          });
          return { ...prev, [table]: list, absensi_guru: nextAbsensiGuru };
        });
        if (table === 'pengguna' && profile && String(id) === String(profile.id)) {
          await refreshProfile();
        }
        return;
      }

      const client = requireSupabase();
      setIsFetching(true);
      try {
        const { error } = await client.from(table).update(clean).eq('id', id);
        if (error) {
          const msgLower = error.message.toLowerCase();
          if (table === 'jurnal_mengajar' && (error.code === '42703' || error.code === 'PGRST204' || msgLower.includes('metode'))) {
            const withoutMetode = { ...clean };
            delete withoutMetode.metode;
            const { error: retryErr } = await client.from(table).update(withoutMetode).eq('id', id);
            if (retryErr) throw retryErr;
          } else {
            throw error;
          }
        }
        await refreshAll();
        if (table === 'pengguna' && profile && String(id) === String(profile.id)) {
          await refreshProfile();
        }
      } finally {
        setIsFetching(false);
      }
    },
    [isDemoMode, mutateDemo, profile, refreshAll, refreshProfile, todayISO]
  );

  const deleteRow = useCallback(
    async (table: Exclude<DomainTable, 'pengaturan'>, id: number | string) => {
      if (isDemoMode) {
        mutateDemo((prev) => ({
          ...prev,
          [table]: (prev[table] as Array<{ id: number | string }>).filter(
            (item) => String(item.id) !== String(id)
          ),
        }));
        return;
      }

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
    [isDemoMode, mutateDemo, refreshAll]
  );

  const replaceAllJadwal = useCallback(
    async (rows: Array<Omit<Jadwal, 'id' | 'created_at' | 'updated_at'>>) => {
      if (rows.length === 0) return;

      if (isDemoMode) {
        mutateDemo((prev) => ({
          ...prev,
          jadwal: rows.map((row, idx) => ({
            ...row,
            id: idx + 1,
          })),
        }));
        return;
      }

      const client = requireSupabase();
      setIsFetching(true);
      try {
        const oldIds = data.jadwal.map((j) => j.id);
        const { error: insErr } = await client.from('jadwal').insert(rows);
        if (insErr) throw insErr;

        if (oldIds.length > 0) {
          const { error: delErr } = await client.from('jadwal').delete().in('id', oldIds);
          if (delErr) throw delErr;
        }
        await refreshAll();
      } finally {
        setIsFetching(false);
      }
    },
    [isDemoMode, mutateDemo, data.jadwal, refreshAll]
  );

  const savePengaturan = useCallback(
    async (payload: Omit<Pengaturan, 'id' | 'created_at' | 'updated_at'>) => {
      const logoUtama = (payload.logo_utama_url ?? payload.logo_url ?? '').trim();
      const normalized = normalizePengaturan({
        ...payload,
        logo_url: logoUtama,
        logo_utama_url: logoUtama,
      });

      const dbPayload: Omit<Pengaturan, 'created_at' | 'updated_at'> = {
        id: 1,
        nama_madrasah: normalized.nama_madrasah,
        nsm: normalized.nsm,
        npsn: normalized.npsn,
        logo_url: normalized.logo_utama_url,
        logo_login_url: normalized.logo_login_url,
        logo_utama_url: normalized.logo_utama_url,
        favicon_url: normalized.favicon_url,
        tema_default: normalized.tema_default,
        izinkan_ganti_tema: normalized.izinkan_ganti_tema,
        app_title: normalized.app_title,
        app_header_name: normalized.app_header_name,
        login_subtitle: normalized.login_subtitle,
        login_watermark: normalized.login_watermark,
        tahun_ajaran: normalized.tahun_ajaran,
        semester_aktif: normalized.semester_aktif,
        nama_kepala: normalized.nama_kepala,
        nip_kepala: normalized.nip_kepala,
        alamat: normalized.alamat,
      };

      if (isDemoMode) {
        mutateDemo((prev) => ({
          ...prev,
          pengaturan: { ...prev.pengaturan, ...dbPayload, id: 1 },
        }));
        applyBranding(normalized);
        return;
      }

      const client = requireSupabase();
      setIsFetching(true);
      try {
        const { error } = await client.from('pengaturan').upsert(dbPayload);
        if (error) throw error;
        applyBranding(normalized);
        await refreshAll();
      } finally {
        setIsFetching(false);
      }
    },
    [isDemoMode, mutateDemo, refreshAll, applyBranding]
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

      if (isDemoMode) {
        mutateDemo((prev) => {
          const nextAbs = [...prev.absensi];
          rows.forEach((row) => {
            const idx = nextAbs.findIndex(
              (a) => String(a.tanggal).slice(0, 10) === row.tanggal && a.siswa_id === row.siswa_id
            );
            if (idx >= 0) {
              nextAbs[idx] = { ...nextAbs[idx], ...row } as AcademicDataState['absensi'][number];
            } else {
              nextAbs.unshift({ id: nextId(nextAbs), ...row } as AcademicDataState['absensi'][number]);
            }
          });
          return { ...prev, absensi: nextAbs };
        });
        return;
      }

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
    [isDemoMode, mutateDemo, authUser?.id, refreshAll]
  );

  const upsertAbsensiGuruBatch = useCallback(
    async (
      rows: Array<{
        tanggal: string;
        guru_id: number;
        jam_masuk: string;
        status: string;
        keterangan: string;
      }>
    ) => {
      if (rows.length === 0) return;

      if (isDemoMode) {
        mutateDemo((prev) => {
          const nextAbs = [...prev.absensi_guru];
          rows.forEach((row) => {
            const idx = nextAbs.findIndex(
              (a) => String(a.tanggal).slice(0, 10) === row.tanggal && a.guru_id === row.guru_id
            );
            if (idx >= 0) {
              nextAbs[idx] = {
                ...nextAbs[idx],
                ...row,
              } as AcademicDataState['absensi_guru'][number];
            } else {
              nextAbs.unshift({
                id: nextId(nextAbs),
                ...row,
              } as AcademicDataState['absensi_guru'][number]);
            }
          });
          return { ...prev, absensi_guru: nextAbs };
        });
        return;
      }

      const client = requireSupabase();
      setIsFetching(true);
      try {
        const enriched = rows.map((row) => ({
          ...row,
          created_by: authUser?.id ?? null,
        }));
        const { error } = await client
          .from('absensi_guru')
          .upsert(enriched, { onConflict: 'tanggal,guru_id' });
        if (error) throw error;
        await refreshAll();
      } finally {
        setIsFetching(false);
      }
    },
    [isDemoMode, mutateDemo, authUser?.id, refreshAll]
  );

  const upsertNilaiBatch = useCallback(
    async (rows: UpsertNilaiBatchRow[]) => {
      if (rows.length === 0) return;

      if (isDemoMode) {
        mutateDemo((prev) => {
          const nextNilai = [...prev.nilai];
          rows.forEach((row) => {
            const idx = nextNilai.findIndex(
              (n) =>
                n.siswa_id === row.siswa_id &&
                n.mapel.toLowerCase().trim() === row.mapel.toLowerCase().trim() &&
                n.semester === row.semester
            );
            if (idx >= 0) {
              nextNilai[idx] = { ...nextNilai[idx], ...row };
            } else {
              nextNilai.push({ id: nextId(nextNilai), ...row });
            }
          });
          return { ...prev, nilai: nextNilai };
        });
        return;
      }

      const client = requireSupabase();
      setIsFetching(true);
      try {
        const enriched = rows.map((row) => ({
          ...row,
          created_by: authUser?.id ?? null,
        }));
        const { error } = await client
          .from('nilai')
          .upsert(enriched, { onConflict: 'siswa_id,mapel,semester' });
        if (error) throw error;
        await refreshAll();
      } finally {
        setIsFetching(false);
      }
    },
    [isDemoMode, mutateDemo, authUser?.id, refreshAll]
  );

  const isOnlyWaliKelas =
    effectiveRoles.includes('wali_kelas') &&
    !effectiveRoles.some((r) => ['admin', 'kepsek', 'waka_kurikulum', 'waka_kesiswaan'].includes(r));

  const waliKelasId = useMemo(() => {
    if (!profile || !effectiveRoles.includes('wali_kelas')) return null;
    if (profile.kelas_binaan?.trim()) {
      const byBinaan = data.kelas.find(
        (k) => k.nama_kelas.toLowerCase().trim() === profile.kelas_binaan.toLowerCase().trim()
      );
      if (byBinaan) return byBinaan.id;
    }
    const profName = profile.nama?.toLowerCase().trim();
    if (profName) {
      const byWaliName = data.kelas.find(
        (k) => k.wali_kelas && k.wali_kelas.toLowerCase().trim() === profName
      );
      if (byWaliName) return byWaliName.id;
    }
    return null;
  }, [profile, effectiveRoles, data.kelas]);

  const scopedSiswa = useMemo(() => {
    if (isOnlyWaliKelas && waliKelasId !== null) {
      return data.siswa.filter((s) => s.kelas_id === waliKelasId);
    }
    return data.siswa;
  }, [data.siswa, isOnlyWaliKelas, waliKelasId]);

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

  const getGuruById = useCallback(
    (id: number | null | undefined) => {
      if (id === null || id === undefined) return null;
      return data.guru.find((g) => g.id === id) ?? null;
    },
    [data.guru]
  );

  const getSiswaAvgNilai = useCallback(
    (siswaId: number) => {
      const list = data.nilai.filter((n) => {
        if (n.siswa_id !== siswaId) return false;
        const hasLm =
          Array.isArray(n.nilai_lm) && n.nilai_lm.some((item) => typeof item?.nilai === 'number');
        const hasSas = typeof n.nilai_sas === 'number';
        const hasLegacyOrFinal =
          Number(n.nilai_akhir ?? 0) > 0 ||
          Number(n.tugas ?? 0) > 0 ||
          Number(n.uts ?? 0) > 0 ||
          Number(n.uas ?? 0) > 0;
        return hasLm || hasSas || hasLegacyOrFinal;
      });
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
      const sakit = records.filter((a) => a.status === 'Sakit').length;
      const izin = records.filter((a) => a.status === 'Izin').length;
      const alpha = records.filter((a) => a.status === 'Alpha').length;
      const terlambat = records.filter((a) => a.status === 'Terlambat').length;
      const nonHadir = sakit + izin + alpha;
      const pct = records.length ? Math.round(((hadir + terlambat) / records.length) * 100) : 0;
      return { pct, hadir, sakit, izin, alpha, terlambat, nonHadir, totalRec: records.length };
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
      replaceAllJadwal,
      savePengaturan,
      upsertAbsensiBatch,
      upsertAbsensiGuruBatch,
      upsertNilaiBatch,
      getKelasById,
      getSiswaById,
      getGuruById,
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
      replaceAllJadwal,
      savePengaturan,
      upsertAbsensiBatch,
      upsertAbsensiGuruBatch,
      upsertNilaiBatch,
      getKelasById,
      getSiswaById,
      getGuruById,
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
