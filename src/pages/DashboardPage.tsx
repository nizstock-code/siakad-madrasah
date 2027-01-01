import { useEffect, useMemo, useRef, useState } from 'react';
import Chart from 'chart.js/auto';
import {
  Activity,
  AlertTriangle,
  Award,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileSpreadsheet,
  GraduationCap,
  MoreHorizontal,
  Printer,
  School,
  Trophy,
  UserCheck,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { useTheme } from '../context/ThemeContext';
import { ROLE_META } from '../lib/constants';
import {
  formatMinutesDot,
  formatTanggalIndo,
  getHariFromISO,
  getNowWibMinutes,
} from '../lib/format';
import {
  getJadwalForTeacher,
  getJurnalTimeWindow,
  parseJamRange,
} from '../lib/scheduleUtils';
import type { MenuKey } from '../types/database';
import { KalenderPendidikanWidget } from '../components/ui/KalenderPendidikanWidget';
import { KpiCard } from '../components/ui/KpiCard';
import { RaporModal } from '../components/ui/RaporModal';

interface DashboardPageProps {
  onNavigate: (page: MenuKey) => void;
  onOpenJurnalForJadwal?: (jadwalId: number) => void;
}

type RangeKey = 'mingguan' | 'bulanan' | 'semester';
type RoleTab = 'jabatan' | 'mengajar';

export function DashboardPage({ onNavigate, onOpenJurnalForJadwal }: DashboardPageProps) {
  const { profile, effectiveRole, effectiveRoles, isDualRole, hasMenu, hasRole } = useAuth();
  const {
    data,
    scopedSiswa,
    todayISO,
    waliKelasId,
    getKelasById,
    getSiswaAvgNilai,
    getAbsensiStats,
  } = useData();
  const { theme } = useTheme();

  const [range, setRange] = useState<RangeKey>('mingguan');
  const [roleTab, setRoleTab] = useState<RoleTab>('jabatan');
  const [raporSiswaId, setRaporSiswaId] = useState<number | null>(null);
  const [nowWibMin, setNowWibMin] = useState(() => getNowWibMinutes());

  useEffect(() => {
    const id = window.setInterval(() => setNowWibMin(getNowWibMinutes()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  const areaCanvasRef = useRef<HTMLCanvasElement>(null);
  const donutCanvasRef = useRef<HTMLCanvasElement>(null);

  const role = effectiveRole ?? profile?.role ?? 'guru';
  const isPureGuru = role === 'guru' && !isDualRole;
  const canOverrideTime = hasRole('admin') || hasRole('waka_kurikulum');
  const todayHari = useMemo(() => getHariFromISO(todayISO), [todayISO]);

  const aktifSiswaList = useMemo(
    () => scopedSiswa.filter((s) => s.status === 'Aktif'),
    [scopedSiswa]
  );

  const aktifGuruList = useMemo(
    () => data.guru.filter((g) => g.status === 'Aktif'),
    [data.guru]
  );

  const activeKelasCount = useMemo(
    () => data.kelas.filter((k) => k.is_active !== false).length,
    [data.kelas]
  );

  const scopedNilai = useMemo(() => {
    if (!profile) return [];
    if (isPureGuru && profile.mapel_ampu) {
      return data.nilai.filter(
        (n) => n.mapel.toLowerCase() === profile.mapel_ampu.toLowerCase()
      );
    }
    if (role === 'wali_kelas' && !hasRole('admin') && !hasRole('waka_kurikulum')) {
      const ids = new Set(scopedSiswa.map((s) => s.id));
      return data.nilai.filter((n) => ids.has(n.siswa_id));
    }
    return data.nilai;
  }, [data.nilai, profile, isPureGuru, role, hasRole, scopedSiswa]);

  const avgNilai = useMemo(() => {
    if (scopedNilai.length === 0) return '0.0';
    const sum = scopedNilai.reduce((acc, n) => acc + Number(n.nilai_akhir ?? 0), 0);
    return (sum / scopedNilai.length).toFixed(1);
  }, [scopedNilai]);

  // Statistik absensi siswa hari ini
  const absensiBreakdown = useMemo(() => {
    const s = getAbsensiStats(scopedSiswa, todayISO);
    const pct = (n: number) => (s.totalRec > 0 ? Math.round((n / s.totalRec) * 100) : 0);
    return {
      counts: { Hadir: s.hadir, Sakit: s.sakit, Izin: s.izin, Alpha: s.alpha },
      total: s.totalRec,
      pcts: {
        Hadir: pct(s.hadir),
        Sakit: pct(s.sakit),
        Izin: pct(s.izin),
        Alpha: pct(s.alpha),
      },
    };
  }, [getAbsensiStats, scopedSiswa, todayISO]);

  // Statistik guru & jurnal hari ini (untuk Kepsek, Admin, Waka Kurikulum, Waka Kesiswaan)
  const guruTodayStats = useMemo(() => {
    const todayRecs = data.absensi_guru.filter(
      (a) => String(a.tanggal).slice(0, 10) === todayISO
    );
    const hadir = todayRecs.filter((a) => a.status === 'Hadir').length;
    const dinas = todayRecs.filter((a) => a.status === 'Dinas Luar').length;
    const izinSakit = todayRecs.filter((a) => a.status === 'Izin' || a.status === 'Sakit').length;
    const alpha = todayRecs.filter((a) => a.status === 'Alpha').length;
    const pct =
      aktifGuruList.length > 0 ? Math.round(((hadir + dinas) / aktifGuruList.length) * 100) : 0;
    return { hadir, dinas, izinSakit, alpha, recorded: todayRecs.length, total: aktifGuruList.length, pct };
  }, [data.absensi_guru, todayISO, aktifGuruList]);

  const jadwalTodayAll = useMemo(() => {
    if (!todayHari) return [];
    return [...data.jadwal.filter((j) => j.hari === todayHari)].sort(
      (a, b) => (parseJamRange(a.jam)?.[0] ?? 9999) - (parseJamRange(b.jam)?.[0] ?? 9999)
    );
  }, [data.jadwal, todayHari]);

  const myJadwalToday = useMemo(
    () => getJadwalForTeacher(jadwalTodayAll, profile, data.guru),
    [jadwalTodayAll, profile, data.guru]
  );

  const jurnalTodayByJadwal = useMemo(() => {
    const map = new Map<number, (typeof data.jurnal_mengajar)[number]>();
    data.jurnal_mengajar.forEach((jm) => {
      if (String(jm.tanggal).slice(0, 10) === todayISO && jm.jadwal_id) {
        map.set(jm.jadwal_id, jm);
      }
    });
    return map;
  }, [data.jurnal_mengajar, todayISO]);

  const jurnalFilledCount = useMemo(
    () => jadwalTodayAll.filter((j) => jurnalTodayByJadwal.has(j.id)).length,
    [jadwalTodayAll, jurnalTodayByJadwal]
  );

  // Kesiswaan menunggu verifikasi & butuh pembinaan
  const kesiswaanStats = useMemo(() => {
    const pending = data.kesiswaan.filter((k) => k.status_verifikasi === 'Menunggu').length;
    const butuhPembinaan = data.siswa.filter((s) => {
      const net = data.kesiswaan
        .filter((k) => k.siswa_id === s.id)
        .reduce((acc, l) => acc + Number(l.poin || 0), 0);
      const alpha = data.absensi.filter((a) => a.siswa_id === s.id && a.status === 'Alpha').length;
      return net < 0 || alpha >= 1;
    }).length;
    return { pending, butuhPembinaan };
  }, [data.kesiswaan, data.siswa, data.absensi]);

  // Seri grafik dual spline
  const chartSeries = useMemo(() => {
    const ids = new Set(scopedSiswa.map((s) => s.id));
    const avgScoreNum = Math.min(100, Math.max(0, Number(avgNilai) || 0));
    const kesiswaanPrestasi = data.kesiswaan.filter((k) => k.jenis === 'Prestasi').length;

    const toWibIso = (date: Date) =>
      new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Jakarta',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(date);

    const calcRateForDate = (iso: string) => {
      const recs = data.absensi.filter(
        (a) => String(a.tanggal).slice(0, 10) === iso && ids.has(a.siswa_id)
      );
      if (recs.length === 0) return null;
      return Math.round((recs.filter((a) => a.status === 'Hadir').length / recs.length) * 1000) / 10;
    };

    const base = new Date(`${todayISO}T12:00:00+07:00`);
    const dayNames = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
    const labels: string[] = [];
    const kehadiran: number[] = [];
    const aktivitas: number[] = [];
    const baselineRate = absensiBreakdown.total > 0 ? absensiBreakdown.pcts.Hadir : 0;

    if (range === 'mingguan') {
      for (let i = 5; i >= 0; i--) {
        const d = new Date(base);
        d.setDate(base.getDate() - i);
        const actual = calcRateForDate(toWibIso(d));
        const rate = actual ?? 0;
        labels.push(i === 0 ? 'Hari Ini' : dayNames[d.getDay()]);
        kehadiran.push(rate);
        aktivitas.push(
          actual !== null
            ? Math.round(Math.min(100, rate * 0.6 + avgScoreNum * 0.35 + kesiswaanPrestasi) * 10) / 10
            : Math.round(Math.min(100, avgScoreNum * 0.45) * 10) / 10
        );
      }
    } else if (range === 'bulanan') {
      ['Mgg 1', 'Mgg 2', 'Mgg 3', 'Mgg 4'].forEach((lbl, idx) => {
        const start = new Date(base);
        start.setDate(base.getDate() - (3 - idx) * 7 - 6);
        let sum = 0;
        let count = 0;
        for (let k = 0; k < 7; k++) {
          const dd = new Date(start);
          dd.setDate(start.getDate() + k);
          const r = calcRateForDate(toWibIso(dd));
          if (r !== null) {
            sum += r;
            count++;
          }
        }
        const rate = count > 0 ? Math.round((sum / count) * 10) / 10 : idx === 3 ? baselineRate : 0;
        labels.push(lbl);
        kehadiran.push(rate);
        aktivitas.push(rate > 0 ? Math.round(Math.min(100, rate * 0.55 + avgScoreNum * 0.4) * 10) / 10 : 0);
      });
    } else {
      const curMonth = Number(todayISO.slice(5, 7));
      ['Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'].forEach((lbl, idx) => {
        const mNum = idx + 7;
        const recs = data.absensi.filter(
          (a) => Number(String(a.tanggal).slice(5, 7)) === mNum && ids.has(a.siswa_id)
        );
        const rate =
          recs.length > 0
            ? Math.round((recs.filter((r) => r.status === 'Hadir').length / recs.length) * 1000) / 10
            : mNum === curMonth
              ? baselineRate
              : 0;
        labels.push(lbl);
        kehadiran.push(rate);
        aktivitas.push(rate > 0 ? Math.round(Math.min(100, rate * 0.5 + avgScoreNum * 0.45) * 10) / 10 : 0);
      });
    }

    const nz = kehadiran.filter((v) => v > 0);
    const avgKehadiran = nz.length > 0 ? (nz.reduce((a, b) => a + b, 0) / nz.length).toFixed(1) : '0.0';
    const nza = aktivitas.filter((v) => v > 0);
    const avgAktivitas =
      nza.length > 0 ? (nza.reduce((a, b) => a + b, 0) / nza.length).toFixed(1) : avgScoreNum.toFixed(1);

    return { labels, kehadiran, aktivitas, avgKehadiran, avgAktivitas };
  }, [data.absensi, data.kesiswaan, scopedSiswa, todayISO, range, avgNilai, absensiBreakdown]);

  useEffect(() => {
    if (isDualRole && roleTab === 'mengajar') return;
    const css = getComputedStyle(document.documentElement);
    const gridColor = css.getPropertyValue('--chart-grid').trim() || 'rgba(124,92,240,0.12)';
    const tickColor = css.getPropertyValue('--chart-tick').trim() || '#5b5882';
    const line1 = css.getPropertyValue('--chart-line-1').trim() || '#8b5cf6';
    const line2 = css.getPropertyValue('--chart-line-2').trim() || '#06b6d4';

    const instances: Chart[] = [];

    if (areaCanvasRef.current) {
      const ctx = areaCanvasRef.current.getContext('2d')!;
      const grad1 = ctx.createLinearGradient(0, 0, 0, 230);
      grad1.addColorStop(0, `${line1}55`);
      grad1.addColorStop(1, `${line1}00`);
      const grad2 = ctx.createLinearGradient(0, 0, 0, 230);
      grad2.addColorStop(0, `${line2}4d`);
      grad2.addColorStop(1, `${line2}00`);

      instances.push(
        new Chart(ctx, {
          type: 'line',
          data: {
            labels: chartSeries.labels,
            datasets: [
              {
                label: 'Kehadiran (%)',
                data: chartSeries.kehadiran,
                borderColor: line1,
                backgroundColor: grad1,
                fill: true,
                tension: 0.45,
                borderWidth: 3,
                pointRadius: 4,
                pointHoverRadius: 7,
                pointBackgroundColor: line1,
                pointBorderColor: '#FFFFFF',
                pointBorderWidth: 2.5,
              },
              {
                label: 'Aktivitas Belajar (%)',
                data: chartSeries.aktivitas,
                borderColor: line2,
                backgroundColor: grad2,
                fill: true,
                tension: 0.45,
                borderWidth: 3,
                pointRadius: 4,
                pointHoverRadius: 7,
                pointBackgroundColor: line2,
                pointBorderColor: '#FFFFFF',
                pointBorderWidth: 2.5,
              },
            ],
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: { mode: 'index', intersect: false },
            plugins: {
              legend: { display: false },
              tooltip: {
                backgroundColor:
                  theme === 'dark-glass' ? 'rgba(15,23,42,0.92)' : 'rgba(255,255,255,0.95)',
                titleColor: theme === 'dark-glass' ? '#F8FAFC' : '#1E1B4B',
                bodyColor: theme === 'dark-glass' ? '#CBD5E1' : '#475569',
                borderColor: `${line1}55`,
                borderWidth: 1,
                padding: 10,
                cornerRadius: 12,
                callbacks: { label: (c) => ` ${c.dataset.label}: ${c.parsed.y}%` },
              },
            },
            scales: {
              x: {
                grid: { display: false },
                border: { display: false },
                ticks: { color: tickColor, font: { weight: 600, size: 11 } },
              },
              y: {
                min: 0,
                max: 100,
                border: { display: false },
                grid: { color: gridColor },
                ticks: {
                  color: tickColor,
                  stepSize: 25,
                  font: { weight: 600, size: 11 },
                  callback: (v) => `${v}%`,
                },
              },
            },
          },
        })
      );
    }

    if (donutCanvasRef.current) {
      const hasRecords = absensiBreakdown.total > 0;
      instances.push(
        new Chart(donutCanvasRef.current.getContext('2d')!, {
          type: 'doughnut',
          data: {
            labels: hasRecords ? ['Hadir', 'Sakit', 'Izin', 'Alpha'] : ['Belum Ada Data'],
            datasets: [
              {
                data: hasRecords
                  ? [
                      absensiBreakdown.counts.Hadir,
                      absensiBreakdown.counts.Sakit,
                      absensiBreakdown.counts.Izin,
                      absensiBreakdown.counts.Alpha,
                    ]
                  : [1],
                backgroundColor: hasRecords
                  ? ['#22D3EE', '#A78BFA', '#FBBF24', '#FB7185']
                  : ['rgba(148,163,184,0.28)'],
                borderWidth: 3,
                borderColor:
                  theme === 'dark-glass' ? 'rgba(15,23,42,0.75)' : 'rgba(255,255,255,0.85)',
                hoverOffset: 5,
              },
            ],
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '68%',
            plugins: {
              legend: { display: false },
              tooltip: {
                enabled: hasRecords,
                callbacks: { label: (c) => ` ${c.label}: ${c.parsed} siswa` },
              },
            },
          },
        })
      );
    }

    return () => {
      instances.forEach((c) => c.destroy());
    };
  }, [chartSeries, absensiBreakdown, theme, isDualRole, roleTab]);

  if (!profile) return null;

  const recentRows = scopedSiswa.slice(0, 6).map((s) => {
    const kelas = getKelasById(s.kelas_id);
    const todayRec = data.absensi.find(
      (a) => a.siswa_id === s.id && String(a.tanggal).slice(0, 10) === todayISO
    );
    return {
      siswa: s,
      kelasName: kelas?.nama_kelas ?? '-',
      statusAbsensi: todayRec?.status ?? null,
      avgNilai: getSiswaAvgNilai(s.id),
    };
  });

  const statusPillClass = (status: string | null) => {
    switch (status) {
      case 'Hadir':
        return 'bg-emerald-500/15 text-emerald-600 border border-emerald-500/25';
      case 'Sakit':
        return 'bg-violet-500/15 text-violet-600 border border-violet-500/25';
      case 'Izin':
        return 'bg-amber-500/15 text-amber-600 border border-amber-500/25';
      case 'Alpha':
        return 'bg-rose-500/15 text-rose-600 border border-rose-500/25';
      default:
        return 'bg-sky-500/15 text-sky-600 border border-sky-500/25';
    }
  };

  const pengumumanBadge = (kategori: string) => {
    switch (kategori) {
      case 'Ujian':
        return 'bg-rose-500/15 text-rose-600 border border-rose-500/25';
      case 'Akademik':
        return 'bg-sky-500/15 text-sky-600 border border-sky-500/25';
      case 'Rapat':
        return 'bg-violet-500/15 text-violet-600 border border-violet-500/25';
      case 'Libur':
        return 'bg-emerald-500/15 text-emerald-600 border border-emerald-500/25';
      default:
        return 'bg-amber-500/15 text-amber-600 border border-amber-500/25';
    }
  };

  const prestasiCount = data.kesiswaan.filter((k) => k.jenis === 'Prestasi').length;

  const renderTeachingSchedulePanel = (title = 'Jadwal Mengajar Hari Ini') => (
    <div className="glass-card p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-extrabold flex items-center gap-2" style={{ color: 'var(--ink)' }}>
            <BookOpen className="w-4.5 h-4.5" style={{ color: 'var(--brand)' }} aria-hidden="true" />
            {title}
          </h2>
          <p className="text-xs mt-0.5" style={{ color: 'var(--ink-muted)' }}>
            {todayHari ? `Hari ${todayHari}` : 'Hari Libur'} • {formatTanggalIndo(todayISO)} — jurnal
            dibuka saat jam mulai s.d. 2 jam setelahnya.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="glass-pill px-3 py-1.5 rounded-full text-[11px] font-bold inline-flex items-center gap-1.5 tabular-nums">
            <Clock className="w-3.5 h-3.5" style={{ color: 'var(--brand)' }} aria-hidden="true" />
            WIB {formatMinutesDot(nowWibMin)}
          </span>
          {hasMenu('nilai') && (
            <button
              type="button"
              onClick={() => onNavigate('nilai')}
              className="glass-pill px-3.5 py-2 rounded-full text-xs font-bold flex items-center gap-1.5 hover:brightness-95 cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" style={{ color: 'var(--brand)' }} aria-hidden="true" /> Input Nilai
            </button>
          )}
        </div>
      </div>

      {myJadwalToday.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
          {myJadwalToday.map((j) => {
            const kelas = getKelasById(j.kelas_id);
            const done = jurnalTodayByJadwal.has(j.id);
            const win = getJurnalTimeWindow(j, todayHari, nowWibMin, canOverrideTime);
            const badgeStyle = done
              ? 'bg-emerald-500/15 text-emerald-600'
              : win.status === 'aktif'
                ? 'bg-emerald-500/15 text-emerald-600'
                : win.status === 'belum_mulai'
                  ? 'bg-amber-500/15 text-amber-600'
                  : 'bg-rose-500/15 text-rose-600';
            const btnDisabled = !done && !win.canFill;

            return (
              <div
                key={j.id}
                className="p-4 rounded-2xl border flex flex-col justify-between gap-3"
                style={{
                  background: 'var(--surface-subtle)',
                  borderColor: done
                    ? 'rgba(16,185,129,0.35)'
                    : win.status === 'aktif'
                      ? 'rgba(16,185,129,0.3)'
                      : 'var(--row-divider)',
                }}
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold tabular-nums" style={{ color: 'var(--ink-muted)' }}>
                      {j.hari} • {j.jam}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold ${badgeStyle}`}
                    >
                      {done ? <CheckCircle2 className="w-3 h-3" aria-hidden="true" /> : <Clock className="w-3 h-3" aria-hidden="true" />}
                      {done ? 'Selesai' : win.badgeLabel}
                    </span>
                  </div>
                  <div className="text-sm font-extrabold" style={{ color: 'var(--ink)' }}>
                    {j.mapel}
                  </div>
                  <div className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                    {kelas?.nama_kelas ?? '-'} • {j.ruang || 'Ruang Kelas'}
                  </div>
                </div>
                {hasMenu('jurnal') && (
                  <button
                    type="button"
                    disabled={btnDisabled}
                    onClick={() =>
                      onOpenJurnalForJadwal ? onOpenJurnalForJadwal(j.id) : onNavigate('jurnal')
                    }
                    className={`w-full py-2 rounded-xl text-xs font-bold transition-colors ${
                      done
                        ? 'glass-pill hover:brightness-95 cursor-pointer'
                        : btnDisabled
                          ? 'border cursor-not-allowed opacity-70'
                          : 'btn-brand cursor-pointer'
                    }`}
                    style={
                      btnDisabled
                        ? {
                            background: 'var(--surface-strong)',
                            borderColor: 'var(--row-divider)',
                            color: 'var(--ink-muted)',
                          }
                        : undefined
                    }
                  >
                    {done ? 'Lihat Jurnal' : win.buttonLabel}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <p className="text-xs py-6 text-center" style={{ color: 'var(--ink-muted)' }}>
          {todayHari
            ? `Tidak ada jadwal mengajar terdaftar pada hari ${todayHari}.`
            : 'Hari ini bukan hari KBM aktif.'}
        </p>
      )}
    </div>
  );

  // Panel Khusus Kepala Madrasah: Monitoring Live Read-Only
  const renderKepsekLiveMonitoring = () => (
    <section className="glass-card p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-extrabold" style={{ color: 'var(--ink)' }}>
            Monitoring Live Kepala Madrasah (Read-Only)
          </h2>
          <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
            Ringkasan kehadiran guru, keterisian jurnal kelas, dan rekap absensi siswa hari ini.
          </p>
        </div>
        <span className="glass-pill px-3 py-1 rounded-full text-[11px] font-bold text-emerald-600">
          ● Live • {formatTanggalIndo(todayISO)}
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div
          className="p-4 rounded-2xl border space-y-2"
          style={{ background: 'var(--surface-subtle)', borderColor: 'var(--row-divider)' }}
        >
          <div className="flex items-center justify-between text-xs font-bold" style={{ color: 'var(--ink-muted)' }}>
            <span>Guru Masuk Hari Ini</span>
            <UserCheck className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-2xl font-extrabold tabular-nums" style={{ color: 'var(--ink)' }}>
            {guruTodayStats.hadir + guruTodayStats.dinas} / {guruTodayStats.total}{' '}
            <span className="text-xs font-bold text-emerald-600">({guruTodayStats.pct}%)</span>
          </div>
          <div className="h-2 rounded-full bg-slate-400/20 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-cyan-400 transition-all"
              style={{ width: `${guruTodayStats.pct}%` }}
            />
          </div>
          <div className="text-[11px] tabular-nums" style={{ color: 'var(--ink-muted)' }}>
            Hadir: {guruTodayStats.hadir} • Dinas: {guruTodayStats.dinas} • Izin/Sakit:{' '}
            {guruTodayStats.izinSakit} • Alpha: {guruTodayStats.alpha}
          </div>
        </div>

        <div
          className="p-4 rounded-2xl border space-y-2"
          style={{ background: 'var(--surface-subtle)', borderColor: 'var(--row-divider)' }}
        >
          <div className="flex items-center justify-between text-xs font-bold" style={{ color: 'var(--ink-muted)' }}>
            <span>Jurnal Kelas Terisi vs Kosong</span>
            <BookOpen className="w-4 h-4 text-violet-500" />
          </div>
          <div className="text-2xl font-extrabold tabular-nums" style={{ color: 'var(--ink)' }}>
            {jurnalFilledCount} Terisi / {Math.max(0, jadwalTodayAll.length - jurnalFilledCount)} Kosong
          </div>
          <div className="h-2 rounded-full bg-slate-400/20 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-violet-500 to-cyan-400 transition-all"
              style={{
                width: `${
                  jadwalTodayAll.length > 0
                    ? Math.round((jurnalFilledCount / jadwalTodayAll.length) * 100)
                    : 0
                }%`,
              }}
            />
          </div>
          <button
            type="button"
            onClick={() => onNavigate('jurnal')}
            className="text-[11px] font-bold hover:underline cursor-pointer"
            style={{ color: 'var(--brand)' }}
          >
            Lihat detail jurnal kelas
          </button>
        </div>

        <div
          className="p-4 rounded-2xl border space-y-2"
          style={{ background: 'var(--surface-subtle)', borderColor: 'var(--row-divider)' }}
        >
          <div className="flex items-center justify-between text-xs font-bold" style={{ color: 'var(--ink-muted)' }}>
            <span>Rekap Absensi Siswa (H/S/I/A)</span>
            <ClipboardCheck className="w-4 h-4 text-cyan-500" />
          </div>
          <div className="grid grid-cols-4 gap-2 text-center pt-1">
            <div className="rounded-xl p-1.5 bg-emerald-500/12">
              <div className="text-base font-extrabold text-emerald-600 tabular-nums">
                {absensiBreakdown.counts.Hadir}
              </div>
              <div className="text-[10px] font-bold text-emerald-600">Hadir</div>
            </div>
            <div className="rounded-xl p-1.5 bg-violet-500/12">
              <div className="text-base font-extrabold text-violet-600 tabular-nums">
                {absensiBreakdown.counts.Sakit}
              </div>
              <div className="text-[10px] font-bold text-violet-600">Sakit</div>
            </div>
            <div className="rounded-xl p-1.5 bg-amber-500/12">
              <div className="text-base font-extrabold text-amber-600 tabular-nums">
                {absensiBreakdown.counts.Izin}
              </div>
              <div className="text-[10px] font-bold text-amber-600">Izin</div>
            </div>
            <div className="rounded-xl p-1.5 bg-rose-500/12">
              <div className="text-base font-extrabold text-rose-600 tabular-nums">
                {absensiBreakdown.counts.Alpha}
              </div>
              <div className="text-[10px] font-bold text-rose-600">Alpha</div>
            </div>
          </div>
        </div>
      </div>

      {/* Pantauan Aktivitas Kelas Real-Time */}
      <div className="overflow-x-auto rounded-2xl border" style={{ borderColor: 'var(--row-divider)' }}>
        <table className="frosted-table w-full text-left border-collapse min-w-[600px]">
          <thead>
            <tr className="text-[11px] uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>
              <th className="py-2.5 px-4 font-bold">Jam</th>
              <th className="py-2.5 px-4 font-bold">Kelas / Mapel</th>
              <th className="py-2.5 px-4 font-bold">Guru</th>
              <th className="py-2.5 px-4 font-bold">Status Jurnal</th>
            </tr>
          </thead>
          <tbody className="text-xs">
            {jadwalTodayAll.slice(0, 6).map((j) => {
              const jm = jurnalTodayByJadwal.get(j.id);
              return (
                <tr key={j.id}>
                  <td className="py-2.5 px-4 font-mono tabular-nums" style={{ color: 'var(--ink-muted)' }}>
                    {j.hari} {j.jam}
                  </td>
                  <td className="py-2.5 px-4">
                    <span className="font-bold" style={{ color: 'var(--ink)' }}>
                      {getKelasById(j.kelas_id)?.nama_kelas ?? '-'}
                    </span>{' '}
                    • {j.mapel}
                  </td>
                  <td className="py-2.5 px-4" style={{ color: 'var(--ink-muted)' }}>
                    {j.guru_nama}
                  </td>
                  <td className="py-2.5 px-4">
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-bold ${
                        jm
                          ? 'bg-emerald-500/15 text-emerald-600'
                          : 'bg-amber-500/15 text-amber-600'
                      }`}
                    >
                      {jm ? <CheckCircle2 className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                      {jm ? `Terisi: ${jm.materi.slice(0, 32)}${jm.materi.length > 32 ? '…' : ''}` : 'Belum Diisi'}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );

  // Panel ringkas jabatan tambahan (Waka Kurikulum, Waka Kesiswaan, Wali Kelas)
  const renderJabatanHighlightStrip = () => {
    if (hasRole('waka_kurikulum') && !hasRole('admin')) {
      return (
        <section className="glass-card p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs font-extrabold uppercase tracking-wider" style={{ color: 'var(--brand)' }}>
              Panel Waka Kurikulum
            </div>
            <p className="text-sm font-bold mt-0.5" style={{ color: 'var(--ink)' }}>
              {data.jadwal.length} Slot Jadwal Aktif • {jurnalFilledCount}/{jadwalTodayAll.length} Jurnal Hari Ini Terisi
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => onNavigate('jadwal')} className="btn-brand px-4 py-2 rounded-full text-xs font-bold flex items-center gap-1.5 cursor-pointer">
              <CalendarDays className="w-3.5 h-3.5" /> Atur Jadwal (Anti-Bentrok)
            </button>
            <button type="button" onClick={() => onNavigate('jurnal')} className="glass-pill px-4 py-2 rounded-full text-xs font-bold cursor-pointer">
              Pantau Jurnal Kelas
            </button>
            <button type="button" onClick={() => onNavigate('rekap')} className="glass-pill px-4 py-2 rounded-full text-xs font-bold flex items-center gap-1.5 cursor-pointer">
              <Printer className="w-3.5 h-3.5" /> Rekap & Rapor
            </button>
          </div>
        </section>
      );
    }

    if (hasRole('waka_kesiswaan') && !hasRole('admin')) {
      return (
        <section className="glass-card p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs font-extrabold uppercase tracking-wider text-amber-600">
              Panel Waka Kesiswaan
            </div>
            <p className="text-sm font-bold mt-0.5" style={{ color: 'var(--ink)' }}>
              {kesiswaanStats.pending} Menunggu Verifikasi • {kesiswaanStats.butuhPembinaan} Siswa Butuh Pembinaan
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => onNavigate('kesiswaan')} className="btn-brand px-4 py-2 rounded-full text-xs font-bold flex items-center gap-1.5 cursor-pointer">
              <AlertTriangle className="w-3.5 h-3.5" /> Verifikasi & Pembinaan
            </button>
            <button type="button" onClick={() => onNavigate('absensi')} className="glass-pill px-4 py-2 rounded-full text-xs font-bold cursor-pointer">
              Pantau Absensi ({absensiBreakdown.counts.Izin} Izin / {absensiBreakdown.counts.Alpha} Alpha)
            </button>
          </div>
        </section>
      );
    }

    if (hasRole('wali_kelas') && !hasRole('admin')) {
      const kelas = getKelasById(waliKelasId);
      return (
        <section className="glass-card p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs font-extrabold uppercase tracking-wider text-emerald-600">
              Kelas Binaan Saya • {kelas?.nama_kelas ?? profile.kelas_binaan ?? '-'}
            </div>
            <p className="text-sm font-bold mt-0.5" style={{ color: 'var(--ink)' }}>
              {aktifSiswaList.length} Siswa Aktif • Kehadiran {absensiBreakdown.pcts.Hadir}% • Rata-rata Nilai {avgNilai}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => onNavigate('wali_kelas')} className="btn-brand px-4 py-2 rounded-full text-xs font-bold cursor-pointer">
              Rekap Kelas Binaan
            </button>
            <button type="button" onClick={() => onNavigate('absensi')} className="glass-pill px-4 py-2 rounded-full text-xs font-bold cursor-pointer">
              Input Absensi Kelas
            </button>
            <button type="button" onClick={() => onNavigate('rekap')} className="glass-pill px-4 py-2 rounded-full text-xs font-bold cursor-pointer">
              Cetak Rapor
            </button>
          </div>
        </section>
      );
    }

    return null;
  };

  return (
    <div className="space-y-5">
      {/* Multi-Role Badge & Tab Switcher untuk akun peran ganda (mis. Guru + Waka / Wali Kelas) */}
      {isDualRole && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {effectiveRoles.map((rk) => (
              <span
                key={rk}
                className={`px-3 py-1 rounded-full text-[11px] font-bold ${ROLE_META[rk].color}`}
              >
                {ROLE_META[rk].label}
              </span>
            ))}
          </div>
          <div className="glass-pill p-1 rounded-full flex items-center gap-1">
            <button
              type="button"
              onClick={() => setRoleTab('jabatan')}
              className={`px-4 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
                roleTab === 'jabatan' ? 'btn-brand' : 'hover:opacity-80'
              }`}
              style={roleTab === 'jabatan' ? undefined : { color: 'var(--ink-muted)' }}
            >
              Panel Jabatan
            </button>
            <button
              type="button"
              onClick={() => setRoleTab('mengajar')}
              className={`px-4 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
                roleTab === 'mengajar' ? 'btn-brand' : 'hover:opacity-80'
              }`}
              style={roleTab === 'mengajar' ? undefined : { color: 'var(--ink-muted)' }}
            >
              Tugas Mengajar Saya
            </button>
          </div>
        </div>
      )}

      {/* Jika akun dual-role sedang membuka tab "Tugas Mengajar Saya" */}
      {isDualRole && roleTab === 'mengajar' ? (
        <div className="space-y-5">
          {renderTeachingSchedulePanel('Jadwal Mengajar & Jurnal Saya')}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
            <KpiCard
              variant={1}
              icon={BookOpen}
              iconGradient="linear-gradient(135deg, #A78BFA 0%, #7C3AED 100%)"
              iconGlow="rgba(124, 58, 237, 0.55)"
              title="Jadwal Mengajar"
              value={myJadwalToday.length}
              subtitle="Sesi KBM terkait akun Anda"
              onClick={() => onNavigate('jadwal')}
            />
            <KpiCard
              variant={3}
              icon={CheckCircle2}
              iconGradient="linear-gradient(135deg, #FCD34D 0%, #F59E0B 100%)"
              iconGlow="rgba(245, 158, 11, 0.5)"
              title="Jurnal Hari Ini"
              value={`${myJadwalToday.filter((j) => jurnalTodayByJadwal.has(j.id)).length}/${myJadwalToday.length}`}
              subtitle="Klik untuk kelola jurnal"
              onClick={() => onNavigate('jurnal')}
            />
            <KpiCard
              variant={4}
              icon={Trophy}
              iconGradient="linear-gradient(135deg, #67E8F9 0%, #06B6D4 100%)"
              iconGlow="rgba(6, 182, 212, 0.52)"
              title="Rata-rata Nilai"
              value={avgNilai}
              subtitle={`${scopedNilai.length} entri nilai`}
              onClick={() => onNavigate('nilai')}
            />
          </div>
        </div>
      ) : (
        <>
          {/* Panel Khusus Sesuai Role */}
          {role === 'kepsek' && renderKepsekLiveMonitoring()}
          {isPureGuru && renderTeachingSchedulePanel('Jadwal Mengajar Hari Ini')}
          {renderJabatanHighlightStrip()}

          {/* 4 Kartu Metrik Transparan Bercahaya (2 kolom padat di HP) */}
          <section className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
            <KpiCard
              variant={1}
              icon={Users}
              iconGradient="linear-gradient(135deg, #A78BFA 0%, #7C3AED 100%)"
              iconGlow="rgba(124, 58, 237, 0.55)"
              title={role === 'wali_kelas' ? `Siswa ${profile.kelas_binaan || 'Binaan'}` : 'Total Siswa'}
              value={aktifSiswaList.length.toLocaleString('id-ID')}
              highlight="Aktif"
              highlightColor="#10B981"
              subtitle={
                role === 'wali_kelas' ? 'Kelas Binaan' : `• ${activeKelasCount} Rombel Terdaftar`
              }
              onClick={hasMenu('siswa') ? () => onNavigate('siswa') : undefined}
            />
            <KpiCard
              variant={2}
              icon={GraduationCap}
              iconGradient="linear-gradient(135deg, #FDA4AF 0%, #F43F5E 100%)"
              iconGlow="rgba(244, 63, 94, 0.5)"
              title="Guru & Staf"
              value={aktifGuruList.length.toLocaleString('id-ID')}
              highlight={
                hasMenu('absensi_guru')
                  ? `${guruTodayStats.hadir + guruTodayStats.dinas} Hadir`
                  : 'Aktif'
              }
              highlightColor="#F43F5E"
              subtitle="• Aktif Mengajar"
              onClick={hasMenu('guru') ? () => onNavigate('guru') : undefined}
            />
            <KpiCard
              variant={3}
              icon={School}
              iconGradient="linear-gradient(135deg, #FCD34D 0%, #F59E0B 100%)"
              iconGlow="rgba(245, 158, 11, 0.5)"
              title="Kelas Aktif"
              value={activeKelasCount.toLocaleString('id-ID')}
              highlight={`${jurnalFilledCount}/${jadwalTodayAll.length}`}
              highlightColor="#D97706"
              subtitle="• Jurnal Hari Ini"
              onClick={hasMenu('kelas') ? () => onNavigate('kelas') : undefined}
            />
            <KpiCard
              variant={4}
              icon={Trophy}
              iconGradient="linear-gradient(135deg, #67E8F9 0%, #06B6D4 100%)"
              iconGlow="rgba(6, 182, 212, 0.52)"
              title={
                isPureGuru && profile.mapel_ampu
                  ? `Rata-rata ${profile.mapel_ampu}`
                  : 'Rata-rata Nilai'
              }
              value={avgNilai}
              highlight={`${scopedNilai.length} Nilai`}
              highlightColor="#0891B2"
              subtitle={`• Semester ${data.pengaturan.semester_aktif}`}
              onClick={hasMenu('nilai') ? () => onNavigate('nilai') : undefined}
            />
          </section>

          {/* Baris Grafik */}
          <section className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            <div className="xl:col-span-8 glass-card p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                <div>
                  <h2
                    className="text-[16px] sm:text-[17px] font-extrabold tracking-tight"
                    style={{ color: 'var(--ink)' }}
                  >
                    Grafik Kehadiran & Aktivitas Belajar
                  </h2>
                  <p className="text-xs mt-0.5" style={{ color: 'var(--ink-muted)' }}>
                    Statistik real-time dari tabel <code className="font-mono">absensi</code> &{' '}
                    <code className="font-mono">nilai</code>
                  </p>
                </div>
                <div className="glass-pill p-1 rounded-full flex items-center gap-0.5">
                  {(['mingguan', 'bulanan', 'semester'] as const).map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setRange(opt)}
                      className={`px-3 py-1.5 rounded-full text-[11px] font-bold capitalize transition cursor-pointer ${
                        range === opt ? 'btn-brand shadow-sm' : 'hover:opacity-80'
                      }`}
                      style={range === opt ? undefined : { color: 'var(--ink-muted)' }}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
                <div className="md:col-span-9 h-[230px] relative">
                  <canvas ref={areaCanvasRef} />
                </div>
                <div
                  className="md:col-span-3 space-y-5 md:pl-4 md:border-l"
                  style={{ borderColor: 'var(--row-divider)' }}
                >
                  <div>
                    <div
                      className="text-3xl font-extrabold tracking-tight tabular-nums"
                      style={{ color: 'var(--ink)' }}
                    >
                      {chartSeries.avgKehadiran}%
                    </div>
                    <div
                      className="text-xs font-semibold flex items-center gap-1.5 mt-0.5"
                      style={{ color: 'var(--ink-muted)' }}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ background: 'var(--chart-line-1)' }}
                      />
                      <span>
                        Kehadiran {range === 'mingguan' ? 'Mingguan' : range === 'bulanan' ? 'Bulanan' : 'Semester'}
                      </span>
                    </div>
                  </div>
                  <div>
                    <div
                      className="text-3xl font-extrabold tracking-tight tabular-nums"
                      style={{ color: 'var(--ink)' }}
                    >
                      {chartSeries.avgAktivitas}%
                    </div>
                    <div
                      className="text-xs font-semibold flex items-center gap-1.5 mt-0.5"
                      style={{ color: 'var(--ink-muted)' }}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ background: 'var(--chart-line-2)' }}
                      />
                      <span>Aktivitas Belajar</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="xl:col-span-4 glass-card p-5 sm:p-6 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-2 mb-4">
                <h2
                  className="text-[16px] font-extrabold tracking-tight"
                  style={{ color: 'var(--ink)' }}
                >
                  Status Absensi Hari Ini
                </h2>
                {hasMenu('absensi') && (
                  <button
                    type="button"
                    onClick={() => onNavigate('absensi')}
                    className="text-xs font-bold hover:underline cursor-pointer shrink-0"
                    style={{ color: 'var(--brand)' }}
                  >
                    Lihat Semua
                  </button>
                )}
              </div>

              <div className="flex-1 flex flex-col sm:flex-row items-center justify-center gap-5">
                <div className="relative w-[152px] h-[152px] shrink-0">
                  <canvas ref={donutCanvasRef} />
                  <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                    <span
                      className="text-2xl font-extrabold tabular-nums"
                      style={{ color: 'var(--ink)' }}
                    >
                      {absensiBreakdown.total}
                    </span>
                    <span className="text-[10.5px] font-semibold" style={{ color: 'var(--ink-muted)' }}>
                      Tercatat
                    </span>
                  </div>
                </div>

                <div className="w-full space-y-2.5 text-xs">
                  {(
                    [
                      { key: 'Hadir', color: '#22D3EE' },
                      { key: 'Sakit', color: '#A78BFA' },
                      { key: 'Izin', color: '#FBBF24' },
                      { key: 'Alpha', color: '#FB7185' },
                    ] as const
                  ).map((item) => (
                    <div key={item.key} className="flex items-center justify-between">
                      <span className="flex items-center gap-2 font-bold" style={{ color: 'var(--ink)' }}>
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{
                            backgroundColor: item.color,
                            boxShadow: `0 0 8px ${item.color}99`,
                          }}
                        />
                        {item.key}
                      </span>
                      <span className="font-extrabold tabular-nums" style={{ color: 'var(--ink-muted)' }}>
                        {absensiBreakdown.pcts[item.key]}%
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div
                className="mt-4 pt-3 border-t text-[11px] flex items-center justify-between"
                style={{ borderColor: 'var(--row-divider)', color: 'var(--ink-muted)' }}
              >
                <span className="flex items-center gap-1.5">
                  <ClipboardCheck className="w-3.5 h-3.5" style={{ color: 'var(--accent-cyan)' }} />
                  Tanggal: {formatTanggalIndo(todayISO)}
                </span>
                <span className="font-bold tabular-nums">{absensiBreakdown.counts.Hadir} Hadir</span>
              </div>
            </div>
          </section>

          {/* Baris Bawah */}
          <section className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            <div className="xl:col-span-8 glass-card p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2
                    className="text-[16px] font-extrabold tracking-tight"
                    style={{ color: 'var(--ink)' }}
                  >
                    Daftar Siswa & Aktivitas Terbaru
                  </h2>
                  <p className="text-xs mt-0.5" style={{ color: 'var(--ink-muted)' }}>
                    Status kehadiran hari ini dan rata-rata nilai rapor siswa
                  </p>
                </div>
                {hasMenu('siswa') && (
                  <button
                    type="button"
                    onClick={() => onNavigate('siswa')}
                    className="text-xs font-bold hover:underline cursor-pointer shrink-0"
                    style={{ color: 'var(--brand)' }}
                  >
                    Lihat Semua
                  </button>
                )}
              </div>

              <div className="overflow-x-auto rounded-2xl border" style={{ borderColor: 'var(--row-divider)' }}>
                <table className="frosted-table w-full text-left border-collapse min-w-[580px]">
                  <thead>
                    <tr
                      className="text-[11px] uppercase tracking-wider font-extrabold"
                      style={{ color: 'var(--ink-muted)' }}
                    >
                      <th className="py-3 px-4">NIS / Nama</th>
                      <th className="py-3 px-4">Kelas</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-center">Nilai Akhir</th>
                      <th className="py-3 px-4 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="text-sm">
                    {recentRows.length > 0 ? (
                      recentRows.map(({ siswa, kelasName, statusAbsensi, avgNilai: avg }) => (
                        <tr key={siswa.id}>
                          <td className="py-3 px-4">
                            <div className="font-bold leading-tight" style={{ color: 'var(--ink)' }}>
                              {siswa.nama}
                            </div>
                            <div
                              className="text-[11px] font-mono tabular-nums mt-0.5"
                              style={{ color: 'var(--ink-soft)' }}
                            >
                              NIS {siswa.nis}
                            </div>
                          </td>
                          <td className="py-3 px-4 text-xs font-bold" style={{ color: 'var(--ink-muted)' }}>
                            {kelasName}
                          </td>
                          <td className="py-3 px-4">
                            <span
                              className={`inline-flex px-2.5 py-1 rounded-full text-[11px] font-bold ${statusPillClass(
                                statusAbsensi
                              )}`}
                            >
                              {statusAbsensi ?? siswa.status}
                            </span>
                          </td>
                          <td
                            className="py-3 px-4 text-center font-extrabold tabular-nums"
                            style={{ color: 'var(--ink)' }}
                          >
                            {avg ?? '-'}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => setRaporSiswaId(siswa.id)}
                              aria-label={`Lihat rapor ${siswa.nama}`}
                              title="Lihat & Cetak Rapor"
                              className="inline-flex items-center justify-center w-8 h-8 rounded-full glass-pill hover:brightness-95 transition cursor-pointer"
                            >
                              <MoreHorizontal className="w-4 h-4" style={{ color: 'var(--ink-muted)' }} />
                            </button>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td
                          colSpan={5}
                          className="py-8 text-center text-xs"
                          style={{ color: 'var(--ink-muted)' }}
                        >
                          Belum ada data siswa terdaftar.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="xl:col-span-4 flex flex-col gap-4">
              <div className="glass-card p-5 sm:p-6 flex-1 space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <h2
                    className="text-[16px] font-extrabold tracking-tight"
                    style={{ color: 'var(--ink)' }}
                  >
                    Pengumuman Madrasah
                  </h2>
                  {hasMenu('pengumuman') && (
                    <button
                      type="button"
                      onClick={() => onNavigate('pengumuman')}
                      className="text-xs font-bold hover:underline cursor-pointer shrink-0"
                      style={{ color: 'var(--brand)' }}
                    >
                      Lihat Semua
                    </button>
                  )}
                </div>

                <div className="space-y-2.5">
                  {data.pengumuman.length > 0 ? (
                    data.pengumuman.slice(0, 3).map((p) => (
                      <div
                        key={p.id}
                        className="p-3.5 rounded-2xl border transition hover:brightness-98"
                        style={{
                          background: 'var(--surface-subtle)',
                          borderColor: 'var(--row-divider)',
                        }}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${pengumumanBadge(
                              p.kategori
                            )}`}
                          >
                            {p.kategori === 'Ujian' ? 'Penting' : p.kategori}
                          </span>
                          <span
                            className="text-[10.5px] font-semibold tabular-nums shrink-0"
                            style={{ color: 'var(--ink-soft)' }}
                          >
                            {formatTanggalIndo(p.tanggal)}
                          </span>
                        </div>
                        <div
                          className="text-[12.5px] font-extrabold leading-snug line-clamp-1"
                          style={{ color: 'var(--ink)' }}
                        >
                          {p.judul}
                        </div>
                        <div
                          className="text-[11px] mt-0.5 line-clamp-1"
                          style={{ color: 'var(--ink-muted)' }}
                        >
                          {p.isi}
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="text-xs py-6 text-center" style={{ color: 'var(--ink-muted)' }}>
                      Belum ada pengumuman terbaru.
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3.5">
                <button
                  type="button"
                  onClick={() => hasMenu('kesiswaan') && onNavigate('kesiswaan')}
                  disabled={!hasMenu('kesiswaan')}
                  className="glass-card p-4 rounded-[22px] flex items-center gap-2.5 text-left transition hover:-translate-y-0.5 disabled:opacity-50 cursor-pointer"
                >
                  <div
                    className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                    style={{
                      background: 'rgba(245, 158, 11, 0.18)',
                      color: '#D97706',
                    }}
                  >
                    <Award className="w-4.5 h-4.5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[11.5px] font-extrabold leading-tight truncate" style={{ color: 'var(--ink)' }}>
                      Poin Prestasi
                    </div>
                    <div className="text-[10.5px] font-semibold tabular-nums" style={{ color: 'var(--ink-muted)' }}>
                      {prestasiCount} tercatat
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => hasMenu('rekap') && onNavigate('rekap')}
                  disabled={!hasMenu('rekap')}
                  className="glass-card p-4 rounded-[22px] flex items-center gap-2.5 text-left transition hover:-translate-y-0.5 disabled:opacity-50 cursor-pointer"
                >
                  <div
                    className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                    style={{
                      background: 'rgba(6, 182, 212, 0.18)',
                      color: '#0891B2',
                    }}
                  >
                    <Activity className="w-4.5 h-4.5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[11.5px] font-extrabold leading-tight truncate" style={{ color: 'var(--ink)' }}>
                      Log & Rekap
                    </div>
                    <div className="text-[10.5px] font-semibold tabular-nums" style={{ color: 'var(--ink-muted)' }}>
                      {data.kesiswaan.length} aktivitas
                    </div>
                  </div>
                </button>
              </div>
            </div>
          </section>
        </>
      )}

      {/* Kalender Pendidikan Penuh Per Bulan (Tampil untuk Semua Role) */}
      <KalenderPendidikanWidget />

      <RaporModal siswaId={raporSiswaId} onClose={() => setRaporSiswaId(null)} />
    </div>
  );
}
