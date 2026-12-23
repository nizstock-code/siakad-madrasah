import { useMemo, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { useToast } from '../context/ToastContext';
import { csvCell } from '../lib/format';
import { EmptyState } from '../components/ui/EmptyState';
import { RaporModal } from '../components/ui/RaporModal';

export function RekapPage() {
  const { profile } = useAuth();
  const { data, scopedSiswa, getKelasById, getSiswaAvgNilai } = useData();
  const { showToast } = useToast();

  const [filterKelas, setFilterKelas] = useState('');
  const [raporSiswaId, setRaporSiswaId] = useState<number | null>(null);

  const list = useMemo(() => {
    return scopedSiswa.filter((s) => !filterKelas || String(s.kelas_id) === filterKelas);
  }, [scopedSiswa, filterKelas]);

  const exportCsv = () => {
    const header = ['NIS', 'NISN', 'Nama Siswa', 'Kelas', 'Status', 'Rata-rata Nilai'].join(',');
    const rows = list.map((s) => {
      const kelas = getKelasById(s.kelas_id);
      return [
        csvCell(s.nis),
        csvCell(s.nisn || ''),
        csvCell(s.nama),
        csvCell(kelas ? kelas.nama_kelas : '-'),
        csvCell(s.status),
        csvCell(getSiswaAvgNilai(s.id) ?? 0),
      ].join(',');
    });
    const blob = new Blob([[header, ...rows].join('\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Rekap_Akademik_${data.pengaturan.tahun_ajaran.replace('/', '-')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('File CSV rekap akademik berhasil diunduh.');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 no-print">
        <div>
          <h1 className="text-2xl font-extrabold text-[#23213D]">Rekap & Cetak Laporan</h1>
          <p className="text-sm text-[#6E6D86]">
            Ekspor CSV data siswa/nilai dan cetak rapor resmi madrasah.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={exportCsv}
            className="px-4 py-2.5 rounded-full bg-white text-[#6D58C8] text-xs font-bold shadow-[var(--shadow-soft)] flex items-center gap-2 hover:bg-[#EFEAFF]"
          >
            <Download className="w-4 h-4" /> Ekspor CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="px-5 py-2.5 rounded-full bg-[#F8846D] hover:bg-[#EE6E55] text-white text-xs font-bold shadow-md flex items-center gap-2"
          >
            <Printer className="w-4 h-4" /> Cetak
          </button>
        </div>
      </div>

      {/* Kop Cetak */}
      <div className="hidden print:block border-b-2 border-[#23213D] pb-3 mb-4">
        <h2 className="text-xl font-extrabold uppercase">{data.pengaturan.nama_madrasah}</h2>
        <p className="text-xs text-[#6E6D86]">
          Rekapitulasi Nilai Akademik • Semester {data.pengaturan.semester_aktif}{' '}
          {data.pengaturan.tahun_ajaran}
        </p>
      </div>

      <div className="soft-card p-5 space-y-4">
        {profile?.role !== 'wali_kelas' && (
          <div className="no-print">
            <select
              value={filterKelas}
              onChange={(e) => setFilterKelas(e.target.value)}
              className="px-4 py-2 rounded-full bg-[#F3F4FA] text-xs font-bold text-[#6E6D86] outline-none"
            >
              <option value="">Semua Kelas</option>
              {data.kelas.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.nama_kelas}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[600px]">
            <thead>
              <tr className="text-[11px] uppercase text-[#6E6D86] border-b border-[#F0F0F7]">
                <th className="py-3 px-4 font-bold">NIS</th>
                <th className="py-3 px-4 font-bold">Nama Siswa</th>
                <th className="py-3 px-4 font-bold">Kelas</th>
                <th className="py-3 px-4 font-bold text-center">Rata-rata</th>
                <th className="py-3 px-4 font-bold text-right no-print">Rapor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F4F4FA] text-sm">
              {list.length > 0 ? (
                list.map((s) => {
                  const kelas = getKelasById(s.kelas_id);
                  const avg = getSiswaAvgNilai(s.id);
                  return (
                    <tr key={s.id}>
                      <td className="py-3 px-4 font-mono text-xs text-[#6E6D86] tabular-nums">
                        {s.nis}
                      </td>
                      <td className="py-3 px-4 font-bold text-[#23213D]">{s.nama}</td>
                      <td className="py-3 px-4">{kelas ? kelas.nama_kelas : '-'}</td>
                      <td className="py-3 px-4 text-center font-extrabold tabular-nums">
                        {avg ?? '-'}
                      </td>
                      <td className="py-3 px-4 text-right no-print">
                        <button
                          type="button"
                          onClick={() => setRaporSiswaId(s.id)}
                          className="px-3 py-1 rounded-full bg-[#E6FAF2] text-[#059669] text-xs font-bold hover:bg-[#CDF5E5]"
                        >
                          Cetak Rapor
                        </button>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={5}>
                    <EmptyState title="Tidak ada data siswa untuk direkap" />
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <RaporModal siswaId={raporSiswaId} onClose={() => setRaporSiswaId(null)} />
    </div>
  );
}
