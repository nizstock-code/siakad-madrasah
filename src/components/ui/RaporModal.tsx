import { Printer, X } from 'lucide-react';
import { useData } from '../../context/DataContext';
import { getPredikat } from '../../lib/format';
import { Modal } from './Modal';

interface RaporModalProps {
  siswaId: number | null;
  onClose: () => void;
}

export function RaporModal({ siswaId, onClose }: RaporModalProps) {
  const { data, getSiswaById, getKelasById } = useData();
  const siswa = siswaId ? getSiswaById(siswaId) : null;

  if (!siswa) return null;

  const kelas = getKelasById(siswa.kelas_id);
  const nilaiList = data.nilai.filter((n) => n.siswa_id === siswa.id);
  const catatan =
    nilaiList.find((n) => n.catatan_wali)?.catatan_wali ||
    'Pertahankan semangat belajar dan akhlak mulia di madrasah.';

  return (
    <Modal open={siswaId !== null} onClose={onClose} maxWidthClass="max-w-3xl" hideHeader printFriendly>
      <div className="p-6 space-y-5">
        <div className="flex items-start justify-between border-b-2 border-[#23213D] pb-4 gap-4">
          <div>
            <h2 className="text-xl font-extrabold text-[#23213D] uppercase">
              {data.pengaturan.nama_madrasah}
            </h2>
            <p className="text-xs text-[#6E6D86] mt-0.5">
              NSM: <span className="font-mono">{data.pengaturan.nsm || '-'}</span> • Semester{' '}
              {data.pengaturan.semester_aktif} {data.pengaturan.tahun_ajaran}
            </p>
            {data.pengaturan.alamat && (
              <p className="text-[11px] text-[#6E6D86] mt-0.5">{data.pengaturan.alamat}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup rapor"
            className="p-1.5 rounded-full bg-[#F3F4FA] text-[#6E6D86] hover:bg-[#E7E9F5] no-print shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs bg-[#F9F9FE] p-4 rounded-2xl border border-[#EFEAFF]">
          <div>
            Nama: <strong className="text-[#23213D]">{siswa.nama}</strong>
          </div>
          <div>
            NIS / NISN:{' '}
            <strong className="font-mono text-[#23213D]">
              {siswa.nis} {siswa.nisn ? `/ ${siswa.nisn}` : ''}
            </strong>
          </div>
          <div>
            Kelas: <strong className="text-[#23213D]">{kelas ? kelas.nama_kelas : '-'}</strong>
          </div>
          <div>
            Wali Kelas:{' '}
            <strong className="text-[#23213D]">{kelas?.wali_kelas || '-'}</strong>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse border border-slate-200 text-left text-sm">
            <thead className="bg-[#EFEAFF] text-xs uppercase text-[#6D58C8]">
              <tr>
                <th className="py-2.5 px-3 border border-slate-200">Mata Pelajaran</th>
                <th className="py-2.5 px-3 border border-slate-200 text-center">Tugas</th>
                <th className="py-2.5 px-3 border border-slate-200 text-center">UTS</th>
                <th className="py-2.5 px-3 border border-slate-200 text-center">UAS</th>
                <th className="py-2.5 px-3 border border-slate-200 text-center">Akhir</th>
                <th className="py-2.5 px-3 border border-slate-200 text-center">Predikat</th>
              </tr>
            </thead>
            <tbody>
              {nilaiList.length > 0 ? (
                nilaiList.map((n) => (
                  <tr key={n.id} className="border-b border-slate-200">
                    <td className="py-2 px-3 border border-slate-200 font-semibold text-[#23213D]">
                      {n.mapel}
                    </td>
                    <td className="py-2 px-3 border border-slate-200 text-center tabular-nums">
                      {n.tugas}
                    </td>
                    <td className="py-2 px-3 border border-slate-200 text-center tabular-nums">
                      {n.uts}
                    </td>
                    <td className="py-2 px-3 border border-slate-200 text-center tabular-nums">
                      {n.uas}
                    </td>
                    <td className="py-2 px-3 border border-slate-200 text-center font-bold tabular-nums">
                      {Number(n.nilai_akhir)}
                    </td>
                    <td className="py-2 px-3 border border-slate-200 text-center font-bold">
                      {getPredikat(n.nilai_akhir)}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-slate-500 text-xs">
                    Belum ada nilai yang tercatat untuk siswa ini.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="p-3.5 rounded-2xl bg-[#FFF5D9]/70 text-xs text-[#23213D]">
          <strong>Catatan Wali Kelas:</strong> {catatan}
        </div>

        <div className="grid grid-cols-2 gap-6 pt-4 text-xs text-center">
          <div>
            <p className="text-[#6E6D86]">Kepala Madrasah</p>
            <div className="h-14" />
            <p className="font-bold underline">{data.pengaturan.nama_kepala || '-'}</p>
            <p className="text-[10.5px] text-[#6E6D86] font-mono">
              NIP. {data.pengaturan.nip_kepala || '-'}
            </p>
          </div>
          <div>
            <p className="text-[#6E6D86]">Wali Kelas {kelas?.nama_kelas || ''}</p>
            <div className="h-14" />
            <p className="font-bold underline">{kelas?.wali_kelas || '-'}</p>
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2 no-print">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-full bg-[#F3F4FA] text-[#6E6D86] text-xs font-bold hover:bg-[#E7E9F5]"
          >
            Tutup
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="px-5 py-2 rounded-full bg-[#846EDE] hover:bg-[#6D58C8] text-white text-xs font-bold flex items-center gap-1.5 shadow-md"
          >
            <Printer className="w-3.5 h-3.5" /> Cetak Rapor
          </button>
        </div>
      </div>
    </Modal>
  );
}
