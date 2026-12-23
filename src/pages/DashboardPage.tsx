import { useEffect, useMemo, useRef } from 'react';
import Chart from 'chart.js/auto';
import {
  Award,
  CalendarPlus,
  ClipboardCheck,
  FileSpreadsheet,
  GraduationCap,
  Megaphone,
  Printer,
  TrendingUp,
  UserCog,
  UserPlus,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { ROLE_META } from '../lib/constants';
import { formatTanggalIndo } from '../lib/format';
import type { MenuKey } from '../types/database';
import { KpiCard } from '../components/ui/KpiCard';

interface DashboardPageProps {
  onNavigate: (page: MenuKey) => void;
}

export function DashboardPage({ onNavigate }: DashboardPageProps) {
  const { profile, hasMenu } = useAuth();
  const { data, scopedSiswa, todayISO, getKelasById, getSiswaById, getAbsensiStats } = useData();

  const weeklyCanvasRef = useRef<HTMLCanvasElement>(null);
  const jurusanCanvasRef = useRef<HTMLCanvasElement>(null);

  const absStats = useMemo(() => getAbsensiStats(scopedSiswa, todayISO), [getAbsensiStats, scopedSiswa, todayISO]);

  const scopedNilai = useMemo(() => {
    if (!profile) return [];
    if (profile.role === 'guru' && profile.mapel_ampu) {
      return data.nilai.filter(
        (n) => n.mapel.toLowerCase() === profile.mapel_ampu.toLowerCase()
      );
    }
    if (profile.role === 'wali_kelas') {
      const ids = new Set(scopedSiswa.map((s) => s.id));
      return data.nilai.filter((n) => ids.has(n.siswa_id));
    }
    return data.nilai;
  }, [data.nilai, profile, scopedSiswa]);

  const avgNilai = useMemo(() => {
    if (scopedNilai.length === 0) return '0.0';
    const sum = scopedNilai.reduce((acc, n) => acc + Number(n.nilai_akhir ?? 0), 0);
    return (sum / scopedNilai.length).toFixed(1);
  }, [scopedNilai]);

  const jurusanCounts = useMemo(() => {
    const counts = { IPA: 0, IPS: 0, Keagamaan: 0 };
    scopedSiswa.forEach((s) => {
      const k = getKelasById(s.kelas_id);
      if (k) counts[k.jurusan]++;
    });
    return counts;
  }, [scopedSiswa, getKelasById]);

  // Hitung persentase kehadiran 7 hari terakhir dari data riil
  const weeklySeries = useMemo(() => {
    const labels: string[] = [];
    const values: number[] = [];
    const dayNames = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
    const base = new Date(`${todayISO}T12:00:00+07:00`);
    const ids = new Set(scopedSiswa.map((s) => s.id));

    for (let i = 6; i >= 0; i--) {
      const d = new Date(base);
      d.setDate(base.getDate() - i);
      const iso = d.toISOString().slice(0, 10);
      const recs = data.absensi.filter(
        (a) => String(a.tanggal).slice(0, 10) === iso && ids.has(a.siswa_id)
      );
      const hadir = recs.filter((a) => a.status === 'Hadir').length;
      const pct = recs.length ? Math.round((hadir / recs.length) * 100) : 0;
      labels.push(i === 0 ? 'Hari Ini' : dayNames[d.getDay()]);
      values.push(pct);
    }
    return { labels, values };
  }, [data.absensi, scopedSiswa, todayISO]);

  useEffect(() => {
    const weeklyCanvas = weeklyCanvasRef.current;
    const jurusanCanvas = jurusanCanvasRef.current;
    const instances: Chart[] = [];

    if (weeklyCanvas) {
      instances.push(
        new Chart(weeklyCanvas.getContext('2d')!, {
          type: 'bar',
          data: {
            labels: weeklySeries.labels,
            datasets: [
              {
                label: 'Kehadiran (%)',
                data: weeklySeries.values,
                backgroundColor: [
                  '#8B74E8',
                  '#F8846D',
                  '#F8A164',
                  '#F9CA5A',
                  '#5CC49A',
                  '#5CA6F6',
                  '#AA97F3',
                ],
                borderRadius: 999,
                barPercentage: 0.48,
              },
            ],
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
              legend: { display: false },
              tooltip: {
                callbacks: {
                  label: (ctx) => `${ctx.parsed.y}% hadir`,
                },
              },
            },
            scales: {
              x: { grid: { display: false } },
              y: { min: 0, max: 100, grid: { color: '#F1F0F8' } },
            },
          },
        })
      );
    }

    if (jurusanCanvas) {
      instances.push(
        new Chart(jurusanCanvas.getContext('2d')!, {
          type: 'doughnut',
          data: {
            labels: ['IPA', 'IPS', 'Keagamaan'],
            datasets: [
              {
                data: [jurusanCounts.IPA, jurusanCounts.IPS, jurusanCounts.Keagamaan],
                backgroundColor: ['#8B74E8', '#F8846D', '#F4BA41'],
                borderWidth: 3,
                borderColor: '#FFFFFF',
              },
            ],
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '70%',
            plugins: { legend: { display: false } },
          },
        })
      );
    }

    return () => {
      instances.forEach((chart) => chart.destroy());
    };
  }, [weeklySeries, jurusanCounts]);

  if (!profile) return null;

  const meta = ROLE_META[profile.role];
  const prestasiCount = data.kesiswaan.filter((k) => k.jenis === 'Prestasi').length;
  const pelanggaranCount = data.kesiswaan.filter((k) => k.jenis === 'Pelanggaran').length;
  const aktifSiswaCount = scopedSiswa.filter((s) => s.status === 'Aktif').length;

  const renderQuickActions = () => {
    switch (profile.role) {
      case 'admin':
        return (
          <>
            <button
              type="button"
              onClick={() => onNavigate('siswa')}
              className="px-5 py-2.5 rounded-full bg-white text-[#6D58C8] text-xs font-bold shadow-md flex items-center gap-2 hover:bg-[#F9F9FE] transition"
            >
              <UserPlus className="w-4 h-4" /> Kelola Siswa
            </button>
            <button
              type="button"
              onClick={() => onNavigate('pengguna')}
              className="px-5 py-2.5 rounded-full bg-[#6D58C8] text-white text-xs font-bold shadow-lg flex items-center gap-2 hover:bg-[#5B47B5] transition"
            >
              <UserCog className="w-4 h-4" /> Kelola Role
            </button>
          </>
        );
      case 'kepsek':
        return (
          <>
            <button
              type="button"
              onClick={() => onNavigate('rekap')}
              className="px-5 py-2.5 rounded-full bg-white text-[#6D58C8] text-xs font-bold shadow-md flex items-center gap-2 hover:bg-[#F9F9FE] transition"
            >
              <Printer className="w-4 h-4" /> Cetak Laporan Eksekutif
            </button>
            <button
              type="button"
              onClick={() => onNavigate('pengumuman')}
              className="px-5 py-2.5 rounded-full bg-[#6D58C8] text-white text-xs font-bold shadow-lg flex items-center gap-2 hover:bg-[#5B47B5] transition"
            >
              <Megaphone className="w-4 h-4" /> Buat Pengumuman
            </button>
          </>
        );
      case 'waka_kurikulum':
        return (
          <>
            <button
              type="button"
              onClick={() => onNavigate('jadwal')}
              className="px-5 py-2.5 rounded-full bg-white text-[#6D58C8] text-xs font-bold shadow-md flex items-center gap-2 hover:bg-[#F9F9FE] transition"
            >
              <CalendarPlus className="w-4 h-4" /> Kelola Jadwal
            </button>
            <button
              type="button"
              onClick={() => onNavigate('nilai')}
              className="px-5 py-2.5 rounded-full bg-[#6D58C8] text-white text-xs font-bold shadow-lg flex items-center gap-2 hover:bg-[#5B47B5] transition"
            >
              <FileSpreadsheet className="w-4 h-4" /> Monitoring Nilai
            </button>
          </>
        );
      case 'waka_kesiswaan':
        return (
          <>
            <button
              type="button"
              onClick={() => onNavigate('kesiswaan')}
              className="px-5 py-2.5 rounded-full bg-white text-[#6D58C8] text-xs font-bold shadow-md flex items-center gap-2 hover:bg-[#F9F9FE] transition"
            >
              <Award className="w-4 h-4" /> Catat Poin Siswa
            </button>
            <button
              type="button"
              onClick={() => onNavigate('absensi')}
              className="px-5 py-2.5 rounded-full bg-[#6D58C8] text-white text-xs font-bold shadow-lg flex items-center gap-2 hover:bg-[#5B47B5] transition"
            >
              <ClipboardCheck className="w-4 h-4" /> Pantau Absensi
            </button>
          </>
        );
      case 'wali_kelas':
        return (
          <>
            <button
              type="button"
              onClick={() => onNavigate('absensi')}
              className="px-5 py-2.5 rounded-full bg-white text-[#6D58C8] text-xs font-bold shadow-md flex items-center gap-2 hover:bg-[#F9F9FE] transition"
            >
              <ClipboardCheck className="w-4 h-4" /> Absensi {profile.kelas_binaan || 'Kelas'}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('rekap')}
              className="px-5 py-2.5 rounded-full bg-[#6D58C8] text-white text-xs font-bold shadow-lg flex items-center gap-2 hover:bg-[#5B47B5] transition"
            >
              <Printer className="w-4 h-4" /> Cetak Rapor Binaan
            </button>
          </>
        );
      default:
        return (
          <>
            <button
              type="button"
              onClick={() => onNavigate('nilai')}
              className="px-5 py-2.5 rounded-full bg-white text-[#6D58C8] text-xs font-bold shadow-md flex items-center gap-2 hover:bg-[#F9F9FE] transition"
            >
              <FileSpreadsheet className="w-4 h-4" /> Input Nilai {profile.mapel_ampu || ''}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('jadwal')}
              className="px-5 py-2.5 rounded-full bg-[#6D58C8] text-white text-xs font-bold shadow-lg flex items-center gap-2 hover:bg-[#5B47B5] transition"
            >
              <CalendarPlus className="w-4 h-4" /> Jadwal Mengajar
            </button>
          </>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <section className="hero-gradient rounded-3xl p-6 sm:p-7 text-white shadow-[var(--shadow-soft)] relative overflow-hidden">
        <div className="absolute -right-10 -top-10 w-56 h-56 rounded-full bg-white/10 pointer-events-none" />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="w-16 h-16 rounded-[22px] bg-white/95 shadow-lg flex items-center justify-center shrink-0">
              <GraduationCap className="w-8 h-8 text-[#7E67DF]" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-2">
                <span className="text-[11px] font-bold uppercase tracking-wider bg-white/20 px-3 py-1 rounded-full">
                  {meta.label}
                </span>
                {profile.kelas_binaan && (
                  <span className="text-[11px] font-bold bg-white/25 px-3 py-1 rounded-full">
                    Wali Kelas {profile.kelas_binaan}
                  </span>
                )}
                {profile.mapel_ampu && (
                  <span className="text-[11px] font-bold bg-white/25 px-3 py-1 rounded-full">
                    Mapel: {profile.mapel_ampu}
                  </span>
                )}
              </div>
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight leading-tight">
                Selamat Bertugas, {profile.nama}!
              </h1>
              <p className="text-[13px] text-white/90 mt-1 max-w-2xl">
                {data.pengaturan.nama_madrasah} • Semester {data.pengaturan.semester_aktif} Tahun
                Ajaran {data.pengaturan.tahun_ajaran}
              </p>
              <div className="flex flex-wrap items-center gap-2.5 mt-4">{renderQuickActions()}</div>
            </div>
          </div>
          <div className="glass-box rounded-[22px] px-5 py-4 text-center sm:min-w-[165px] shrink-0 self-start lg:self-center">
            <div className="text-[11px] text-white/85 font-medium">Tanggal Hari Ini (WIB)</div>
            <div className="text-[15px] font-extrabold text-white mt-0.5 tabular-nums">
              {formatTanggalIndo(todayISO)}
            </div>
          </div>
        </div>
      </section>

      {/* 4 Kartu KPI Pastel */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          bgClass="bg-[#EFEAFF]"
          iconBgClass="bg-[#8B74E8]"
          icon={Users}
          title={
            profile.role === 'wali_kelas'
              ? `Siswa ${profile.kelas_binaan || 'Binaan'}`
              : 'Total Siswa Aktif'
          }
          value={aktifSiswaCount}
          subtitle={
            profile.role === 'wali_kelas'
              ? 'Kelas Binaan Aktif'
              : `Tersebar di ${data.kelas.length} Kelas`
          }
        />
        <KpiCard
          bgClass="bg-[#FFEBE5]"
          iconBgClass="bg-[#F87D65]"
          icon={profile.role === 'waka_kesiswaan' ? Award : GraduationCap}
          title={
            profile.role === 'waka_kesiswaan'
              ? 'Prestasi / Pelanggaran'
              : 'Total Guru & Staf'
          }
          value={
            profile.role === 'waka_kesiswaan'
              ? `${prestasiCount} / ${pelanggaranCount}`
              : data.guru.length
          }
          subtitle={
            profile.role === 'waka_kesiswaan'
              ? 'Rekap Poin Kesiswaan'
              : 'Tenaga Pendidik Aktif'
          }
        />
        <KpiCard
          bgClass="bg-[#FFF5D9]"
          iconBgClass="bg-[#F4BA41]"
          icon={ClipboardCheck}
          title="Kehadiran Hari Ini"
          value={`${absStats.pct}%`}
          subtitle={`${absStats.hadir} Hadir • ${absStats.nonHadir} Non-Hadir`}
        />
        <KpiCard
          bgClass="bg-[#E7F1FF]"
          iconBgClass="bg-[#5CA6F6]"
          icon={TrendingUp}
          title={
            profile.role === 'guru' && profile.mapel_ampu
              ? `Rata-rata ${profile.mapel_ampu}`
              : 'Rata-rata Nilai Rapor'
          }
          value={avgNilai}
          subtitle={`${scopedNilai.length} Entri Nilai`}
        />
      </section>

      {/* Grafik */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-8 soft-card p-6">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="text-[16px] font-extrabold text-[#23213D]">
                Ikhtisar Kehadiran 7 Hari Terakhir
              </h3>
              <p className="text-xs text-[#6E6D86]">
                Dihitung langsung dari catatan tabel <code className="font-mono">absensi</code>
              </p>
            </div>
            <span className="px-3 py-1 rounded-full bg-[#F3F4FA] text-[#6D58C8] text-[11px] font-bold shrink-0">
              Data Riil
            </span>
          </div>
          <div className="h-[230px] relative">
            <canvas ref={weeklyCanvasRef} />
          </div>
        </div>

        <div className="xl:col-span-4 soft-card p-6 flex flex-col">
          <h3 className="text-[16px] font-extrabold text-[#23213D]">Distribusi Peminatan</h3>
          <p className="text-xs text-[#6E6D86]">Komposisi IPA, IPS, & Keagamaan</p>
          <div className="flex-1 flex flex-col sm:flex-row items-center justify-center gap-4 mt-4">
            <div className="relative w-[150px] h-[150px] shrink-0">
              <canvas ref={jurusanCanvasRef} />
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span className="text-2xl font-extrabold text-[#23213D] tabular-nums">
                  {scopedSiswa.length}
                </span>
                <span className="text-[10px] font-semibold text-[#6E6D86]">Siswa</span>
              </div>
            </div>
            <div className="w-full space-y-2 text-xs">
              {(['IPA', 'IPS', 'Keagamaan'] as const).map((jur, idx) => {
                const colors = ['#8B74E8', '#F8846D', '#F4BA41'];
                return (
                  <div key={jur} className="flex items-center justify-between">
                    <span className="flex items-center gap-2 font-semibold">
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ background: colors[idx] }}
                      />
                      {jur}
                    </span>
                    <span className="font-bold text-[#6E6D86] tabular-nums">
                      {jurusanCounts[jur]}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Pengumuman & Kesiswaan Terbaru */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="soft-card p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-[15.5px] font-extrabold text-[#23213D]">Pengumuman Madrasah</h3>
            {hasMenu('pengumuman') && (
              <button
                type="button"
                onClick={() => onNavigate('pengumuman')}
                className="px-3 py-1 rounded-full bg-[#EFEAFF] text-[#6D58C8] text-[11px] font-bold hover:bg-[#E3DAFF] transition"
              >
                Lihat Semua
              </button>
            )}
          </div>
          <div className="space-y-2.5">
            {data.pengumuman.length > 0 ? (
              data.pengumuman.slice(0, 3).map((p) => (
                <div key={p.id} className="p-3.5 rounded-2xl bg-[#F9F9FE]">
                  <div className="flex items-center justify-between text-[11px] mb-1">
                    <span className="px-2 py-0.5 rounded-full bg-[#EFEAFF] text-[#6D58C8] font-bold">
                      {p.kategori}
                    </span>
                    <span className="text-[#6E6D86] tabular-nums">
                      {formatTanggalIndo(p.tanggal)}
                    </span>
                  </div>
                  <div className="text-[13px] font-bold text-[#23213D]">{p.judul}</div>
                </div>
              ))
            ) : (
              <p className="text-xs text-[#6E6D86] py-6 text-center">Belum ada pengumuman.</p>
            )}
          </div>
        </div>

        <div className="soft-card p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-[15.5px] font-extrabold text-[#23213D]">
              Catatan Kesiswaan Terbaru
            </h3>
            {hasMenu('kesiswaan') && (
              <button
                type="button"
                onClick={() => onNavigate('kesiswaan')}
                className="px-3 py-1 rounded-full bg-[#EFEAFF] text-[#6D58C8] text-[11px] font-bold hover:bg-[#E3DAFF] transition"
              >
                Kelola Poin
              </button>
            )}
          </div>
          <div className="space-y-2.5">
            {data.kesiswaan.length > 0 ? (
              data.kesiswaan.slice(0, 3).map((k) => {
                const siswa = getSiswaById(k.siswa_id);
                const isPos = k.jenis === 'Prestasi';
                return (
                  <div
                    key={k.id}
                    className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-[#F9F9FE]"
                  >
                    <div className="min-w-0">
                      <div className="text-[13px] font-bold text-[#23213D] truncate">
                        {siswa ? siswa.nama : 'Siswa'}
                      </div>
                      <div className="text-[11px] text-[#6E6D86] truncate">
                        {k.kategori} • {k.keterangan}
                      </div>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-full text-xs font-extrabold shrink-0 tabular-nums ${
                        isPos ? 'bg-[#E6FAF2] text-[#059669]' : 'bg-[#FFEBE5] text-[#E11D48]'
                      }`}
                    >
                      {isPos ? '+' : ''}
                      {k.poin}
                    </span>
                  </div>
                );
              })
            ) : (
              <p className="text-xs text-[#6E6D86] py-6 text-center">
                Belum ada catatan kesiswaan.
              </p>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
