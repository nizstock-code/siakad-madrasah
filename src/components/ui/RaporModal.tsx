import { useEffect, useMemo, useState } from 'react';
import { Printer, X } from 'lucide-react';
import { useData } from '../../context/DataContext';
import { formatTanggalIndo, getPredikat } from '../../lib/format';
import type { Semester } from '../../types/database';
import { MadrasahLogo } from './MadrasahLogo';
import { Modal } from './Modal';

interface RaporModalProps {
  siswaId: number | null;
  initialSemester?: Semester;
  onClose: () => void;
}

function getPredikatKeterangan(predikat: string): string {
  switch (predikat) {
    case 'A':
      return 'Sangat Baik';
    case 'B':
      return 'Baik';
    case 'C':
      return 'Cukup';
    default:
      return 'Perlu Bimbingan';
  }
}

export function RaporModal({ siswaId, initialSemester, onClose }: RaporModalProps) {
  const { data, todayISO, getSiswaById, getKelasById } = useData();
  const [selectedSemester, setSelectedSemester] = useState<Semester>(
    initialSemester ?? data.pengaturan.semester_aktif
  );

  useEffect(() => {
    setSelectedSemester(initialSemester ?? data.pengaturan.semester_aktif);
  }, [siswaId, initialSemester, data.pengaturan.semester_aktif]);

  const siswa = siswaId ? getSiswaById(siswaId) : null;
  const kelas = siswa ? getKelasById(siswa.kelas_id) : null;

  const allSemesterNilai = useMemo(() => {
    if (!siswa) return [];
    return data.nilai.filter(
      (n) => n.siswa_id === siswa.id && n.semester === selectedSemester
    );
  }, [data.nilai, siswa, selectedSemester]);

  const nilaiList = useMemo(
    () =>
      allSemesterNilai.filter((n) => {
        const hasLm =
          Array.isArray(n.nilai_lm) && n.nilai_lm.some((item) => typeof item?.nilai === 'number');
        const hasSas = typeof n.nilai_sas === 'number';
        const hasLegacyOrFinal =
          Number(n.nilai_akhir ?? 0) > 0 ||
          Number(n.tugas ?? 0) > 0 ||
          Number(n.uts ?? 0) > 0 ||
          Number(n.uas ?? 0) > 0;
        return hasLm || hasSas || hasLegacyOrFinal;
      }),
    [allSemesterNilai]
  );

  const totalNilai = useMemo(
    () => nilaiList.reduce((acc, n) => acc + Number(n.nilai_akhir ?? 0), 0),
    [nilaiList]
  );
  const rataRata = nilaiList.length > 0 ? (totalNilai / nilaiList.length).toFixed(2) : '0.00';

  const absensiSummary = useMemo(() => {
    if (!siswa) return { hadir: 0, sakit: 0, izin: 0, alpha: 0 };
    const recs = data.absensi.filter((a) => a.siswa_id === siswa.id);
    return {
      hadir: recs.filter((r) => r.status === 'Hadir').length,
      sakit: recs.filter((r) => r.status === 'Sakit').length,
      izin: recs.filter((r) => r.status === 'Izin').length,
      alpha: recs.filter((r) => r.status === 'Alpha').length,
    };
  }, [data.absensi, siswa]);

  const kesiswaanSummary = useMemo(() => {
    if (!siswa) return { prestasi: 0, pelanggaran: 0, totalPoin: 0 };
    const list = data.kesiswaan.filter(
      (k) => k.siswa_id === siswa.id && k.status_verifikasi !== 'Ditolak'
    );
    const prestasi = list.filter((k) => k.jenis === 'Prestasi').length;
    const pelanggaran = list.filter((k) => k.jenis === 'Pelanggaran').length;
    const totalPoin = list.reduce((acc, k) => acc + Number(k.poin || 0), 0);
    return { prestasi, pelanggaran, totalPoin };
  }, [data.kesiswaan, siswa]);

  if (!siswa) return null;

  const catatan =
    allSemesterNilai.find((n) => n.catatan_wali && n.catatan_wali.trim())?.catatan_wali ||
    'Pertahankan semangat belajar, kedisiplinan ibadah, dan akhlak mulia di lingkungan madrasah.';

  return (
    <Modal
      open={siswaId !== null}
      onClose={onClose}
      maxWidthClass="max-w-4xl"
      hideHeader
      printFriendly
    >
      {/* Toolbar Pratinjau (Tidak Ikut Tercetak) */}
      <div className="px-4 sm:px-6 py-3.5 border-b border-[var(--row-divider)] flex flex-wrap items-center justify-between gap-3 no-print bg-[var(--surface-strong)]">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-extrabold text-[#23213D]">Preview Rapor Resmi</span>
          <div className="glass-pill p-0.5 rounded-full flex items-center gap-0.5">
            {(['Ganjil', 'Genap'] as Semester[]).map((sem) => (
              <button
                key={sem}
                type="button"
                onClick={() => setSelectedSemester(sem)}
                className={`px-3 py-1 rounded-full text-[11px] font-bold transition cursor-pointer ${
                  selectedSemester === sem ? 'btn-brand' : 'text-[#6E6D86] hover:opacity-80'
                }`}
              >
                {sem}
              </button>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="btn-brand px-4 py-2 rounded-full text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" /> Cetak / Unduh PDF
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup rapor"
            className="p-2 rounded-full bg-[#F3F4FA] text-[#6E6D86] hover:bg-[#E7E9F5] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Lembar Dokumen Rapor Resmi (Selalu Putih & Kontras Tinggi Saat Cetak A4) */}
      <div className="p-4 sm:p-6 bg-slate-100/70">
        <article className="rapor-sheet bg-white text-slate-900 rounded-xl shadow-md border border-slate-200 p-5 sm:p-9 space-y-5 max-w-[210mm] mx-auto font-sans">
          {/* Kop Resmi Madrasah */}
          <header className="flex items-center gap-4 pb-3.5 border-b-[4px] border-double border-slate-900">
            <MadrasahLogo
              logoUrl={data.pengaturan.logo_utama_url || data.pengaturan.logo_url}
              alt={`Logo ${data.pengaturan.nama_madrasah}`}
              sizeClass="w-16 h-16 sm:w-20 sm:h-20"
              roundedClass="rounded-lg"
              variant="plain"
            />
            <div className="flex-1 text-center min-w-0">
              <div className="text-[10px] sm:text-xs font-bold tracking-[0.12em] uppercase text-slate-700">
                Kementerian Agama Republik Indonesia
              </div>
              <h2 className="text-lg sm:text-2xl font-extrabold uppercase tracking-tight text-slate-900 leading-tight mt-0.5">
                {data.pengaturan.nama_madrasah}
              </h2>
              <p className="text-[10.5px] sm:text-xs font-mono text-slate-700 mt-0.5">
                NSM: {data.pengaturan.nsm || '-'}
                {data.pengaturan.npsn ? `  |  NPSN: ${data.pengaturan.npsn}` : ''}
              </p>
              {data.pengaturan.alamat && (
                <p className="text-[10px] sm:text-[11px] text-slate-600 mt-0.5 leading-snug">
                  {data.pengaturan.alamat}
                </p>
              )}
            </div>
            <div className="hidden sm:block w-20 shrink-0" aria-hidden="true" />
          </header>

          {/* Judul Dokumen */}
          <div className="text-center space-y-0.5">
            <h3 className="text-sm sm:text-base font-extrabold uppercase tracking-wider text-slate-900">
              Laporan Hasil Belajar Peserta Didik (Rapor)
            </h3>
            <p className="text-xs text-slate-600">
              Semester <strong>{selectedSemester}</strong> • Tahun Ajaran{' '}
              <strong>{data.pengaturan.tahun_ajaran}</strong>
            </p>
          </div>

          {/* Biodata Siswa */}
          <section className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-1.5 text-xs bg-slate-50 p-4 rounded-lg border border-slate-200">
            <div className="flex gap-2">
              <span className="w-28 text-slate-600 shrink-0">Nama Siswa</span>
              <span>:</span>
              <strong className="text-slate-900 uppercase">{siswa.nama}</strong>
            </div>
            <div className="flex gap-2">
              <span className="w-28 text-slate-600 shrink-0">Kelas</span>
              <span>:</span>
              <strong className="text-slate-900">{kelas ? kelas.nama_kelas : '-'}</strong>
            </div>
            <div className="flex gap-2">
              <span className="w-28 text-slate-600 shrink-0">NIS / NISN</span>
              <span>:</span>
              <strong className="font-mono text-slate-900">
                {siswa.nis} / {siswa.nisn || '-'}
              </strong>
            </div>
            <div className="flex gap-2">
              <span className="w-28 text-slate-600 shrink-0">Program / Jurusan</span>
              <span>:</span>
              <strong className="text-slate-900">{kelas ? kelas.jurusan : '-'}</strong>
            </div>
            <div className="flex gap-2">
              <span className="w-28 text-slate-600 shrink-0">Semester</span>
              <span>:</span>
              <strong className="text-slate-900">{selectedSemester}</strong>
            </div>
            <div className="flex gap-2">
              <span className="w-28 text-slate-600 shrink-0">Tahun Ajaran</span>
              <span>:</span>
              <strong className="font-mono text-slate-900">{data.pengaturan.tahun_ajaran}</strong>
            </div>
          </section>

          {/* Tabel Nilai Resmi */}
          <section className="space-y-2">
            <div className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
              A. Capaian Nilai Akademik
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse border border-slate-400 text-left text-xs">
                <thead>
                  <tr className="bg-emerald-50 text-slate-900 uppercase text-[10.5px]">
                    <th className="py-2 px-2.5 border border-slate-400 text-center w-9">No</th>
                    <th className="py-2 px-3 border border-slate-400">Mata Pelajaran</th>
                    <th className="py-2 px-2.5 border border-slate-400 text-center w-20">
                      Rata² LM
                    </th>
                    <th className="py-2 px-2.5 border border-slate-400 text-center w-20">
                      SAS / PAS
                    </th>
                    <th className="py-2 px-2.5 border border-slate-400 text-center w-20">
                      Nilai Akhir
                    </th>
                    <th className="py-2 px-2.5 border border-slate-400 text-center w-16">
                      Predikat
                    </th>
                    <th className="py-2 px-3 border border-slate-400 w-32">Keterangan</th>
                  </tr>
                </thead>
                <tbody>
                  {nilaiList.length > 0 ? (
                    nilaiList.map((n, idx) => {
                      const hasRdm = Array.isArray(n.nilai_lm) && n.nilai_lm.length > 0;
                      const validLm = hasRdm
                        ? n.nilai_lm!
                            .map((item) => item.nilai)
                            .filter((v): v is number => typeof v === 'number' && !Number.isNaN(v))
                        : [];
                      const avgLm =
                        validLm.length > 0
                          ? (validLm.reduce((a, b) => a + b, 0) / validLm.length).toFixed(1)
                          : Number(n.tugas || 0) > 0 || Number(n.uts || 0) > 0
                            ? ((Number(n.tugas || 0) + Number(n.uts || 0)) / 2).toFixed(1)
                            : '—';
                      const sasVal =
                        typeof n.nilai_sas === 'number' && !Number.isNaN(n.nilai_sas)
                          ? n.nilai_sas.toFixed(1)
                          : Number(n.uas || 0) > 0
                            ? Number(n.uas).toFixed(1)
                            : '—';
                      const akhir = Number(n.nilai_akhir ?? 0);
                      const pred = getPredikat(akhir);
                      return (
                        <tr key={n.id}>
                          <td className="py-2 px-2.5 border border-slate-400 text-center tabular-nums">
                            {idx + 1}
                          </td>
                          <td className="py-2 px-3 border border-slate-400 font-semibold text-slate-900">
                            {n.mapel}
                          </td>
                          <td className="py-2 px-2.5 border border-slate-400 text-center tabular-nums">
                            {avgLm}
                          </td>
                          <td className="py-2 px-2.5 border border-slate-400 text-center tabular-nums">
                            {sasVal}
                          </td>
                          <td className="py-2 px-2.5 border border-slate-400 text-center font-bold tabular-nums">
                            {akhir.toFixed(1)}
                          </td>
                          <td className="py-2 px-2.5 border border-slate-400 text-center font-bold">
                            {pred}
                          </td>
                          <td className="py-2 px-3 border border-slate-400 text-slate-700">
                            {getPredikatKeterangan(pred)}
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td
                        colSpan={7}
                        className="py-6 text-center text-slate-500 border border-slate-400"
                      >
                        Belum ada nilai tercatat pada Semester {selectedSemester}.
                      </td>
                    </tr>
                  )}
                </tbody>
                {nilaiList.length > 0 && (
                  <tfoot>
                    <tr className="bg-slate-50 font-bold">
                      <td
                        colSpan={4}
                        className="py-2 px-3 border border-slate-400 text-right uppercase text-[11px]"
                      >
                        Jumlah / Rata-rata Nilai Akhir
                      </td>
                      <td className="py-2 px-2.5 border border-slate-400 text-center tabular-nums">
                        {rataRata}
                      </td>
                      <td className="py-2 px-2.5 border border-slate-400 text-center">
                        {getPredikat(Number(rataRata))}
                      </td>
                      <td className="py-2 px-3 border border-slate-400 text-[11px] text-slate-700 tabular-nums">
                        Total: {totalNilai.toFixed(1)}
                      </td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </section>

          {/* Kehadiran & Kesiswaan */}
          <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <div className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
                B. Ketidakhadiran / Presensi
              </div>
              <table className="w-full border-collapse border border-slate-400 text-xs">
                <tbody>
                  <tr>
                    <td className="py-1.5 px-3 border border-slate-400">Hadir</td>
                    <td className="py-1.5 px-3 border border-slate-400 text-right font-bold tabular-nums w-24">
                      {absensiSummary.hadir} hari
                    </td>
                  </tr>
                  <tr>
                    <td className="py-1.5 px-3 border border-slate-400">Sakit</td>
                    <td className="py-1.5 px-3 border border-slate-400 text-right font-bold tabular-nums">
                      {absensiSummary.sakit} hari
                    </td>
                  </tr>
                  <tr>
                    <td className="py-1.5 px-3 border border-slate-400">Izin</td>
                    <td className="py-1.5 px-3 border border-slate-400 text-right font-bold tabular-nums">
                      {absensiSummary.izin} hari
                    </td>
                  </tr>
                  <tr>
                    <td className="py-1.5 px-3 border border-slate-400">Tanpa Keterangan (Alpha)</td>
                    <td className="py-1.5 px-3 border border-slate-400 text-right font-bold tabular-nums">
                      {absensiSummary.alpha} hari
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="space-y-1.5">
              <div className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
                C. Ringkasan Kesiswaan
              </div>
              <table className="w-full border-collapse border border-slate-400 text-xs">
                <tbody>
                  <tr>
                    <td className="py-1.5 px-3 border border-slate-400">Catatan Prestasi</td>
                    <td className="py-1.5 px-3 border border-slate-400 text-right font-bold tabular-nums w-24">
                      {kesiswaanSummary.prestasi} item
                    </td>
                  </tr>
                  <tr>
                    <td className="py-1.5 px-3 border border-slate-400">Catatan Pelanggaran</td>
                    <td className="py-1.5 px-3 border border-slate-400 text-right font-bold tabular-nums">
                      {kesiswaanSummary.pelanggaran} item
                    </td>
                  </tr>
                  <tr className="bg-slate-50">
                    <td className="py-1.5 px-3 border border-slate-400 font-bold">Total Akumulasi Poin</td>
                    <td className="py-1.5 px-3 border border-slate-400 text-right font-extrabold tabular-nums">
                      {kesiswaanSummary.totalPoin > 0
                        ? `+${kesiswaanSummary.totalPoin}`
                        : kesiswaanSummary.totalPoin}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          {/* Catatan Wali Kelas */}
          <section className="space-y-1.5">
            <div className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
              D. Catatan Wali Kelas
            </div>
            <div className="p-3.5 rounded-md border border-slate-400 bg-amber-50/40 text-xs text-slate-800 leading-relaxed min-h-[54px]">
              {catatan}
            </div>
          </section>

          {/* Blok Tanda Tangan Resmi (3 Kolom) */}
          <footer className="pt-4 space-y-4">
            <div className="text-right text-xs text-slate-700">
              Tengaran, {formatTanggalIndo(todayISO)}
            </div>
            <div className="grid grid-cols-3 gap-4 text-xs text-center">
              <div>
                <p className="text-slate-700">Mengetahui,</p>
                <p className="font-semibold text-slate-900">Orang Tua / Wali</p>
                <div className="h-16" />
                <p className="border-b border-slate-700 mx-4 pb-0.5 text-slate-400">
                  ........................
                </p>
              </div>
              <div>
                <p className="text-slate-700">&nbsp;</p>
                <p className="font-semibold text-slate-900">
                  Wali Kelas {kelas?.nama_kelas || ''}
                </p>
                <div className="h-16" />
                <p className="font-bold underline text-slate-900">{kelas?.wali_kelas || '-'}</p>
              </div>
              <div>
                <p className="text-slate-700">Mengetahui,</p>
                <p className="font-semibold text-slate-900">Kepala Madrasah</p>
                <div className="h-16" />
                <p className="font-bold underline text-slate-900">
                  {data.pengaturan.nama_kepala || '-'}
                </p>
                <p className="text-[10.5px] font-mono text-slate-600 mt-0.5">
                  NIP. {data.pengaturan.nip_kepala || '-'}
                </p>
              </div>
            </div>
          </footer>
        </article>
      </div>
    </Modal>
  );
}
