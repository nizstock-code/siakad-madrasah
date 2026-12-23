import { Database, Terminal } from 'lucide-react';
import { Modal } from './Modal';

interface SetupGuideModalProps {
  open: boolean;
  onClose: () => void;
}

export function SetupGuideModal({ open, onClose }: SetupGuideModalProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Panduan Koneksi Supabase"
      subtitle="Ikuti 3 langkah berikut untuk mengaktifkan database & login Supabase Auth."
      maxWidthClass="max-w-xl"
    >
      <div className="p-5 space-y-4 text-xs text-[#23213D]">
        <div className="p-4 rounded-2xl bg-[#EFEAFF]/60 space-y-1.5">
          <div className="font-extrabold text-[#6D58C8] flex items-center gap-1.5">
            <Database className="w-4 h-4" /> 1. Jalankan Skema SQL & Seed
          </div>
          <p className="text-[#6E6D86] leading-relaxed">
            Buka <strong>SQL Editor</strong> di proyek Supabase Anda, lalu jalankan isi file{' '}
            <code className="font-mono bg-white px-1.5 py-0.5 rounded">
              supabase/migrations/001_initial_schema.sql
            </code>{' '}
            diikuti{' '}
            <code className="font-mono bg-white px-1.5 py-0.5 rounded">supabase/seed.sql</code>.
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-[#E7F1FF]/60 space-y-1.5">
          <div className="font-extrabold text-[#2563EB] flex items-center gap-1.5">
            <Terminal className="w-4 h-4" /> 2. Buat File <code className="font-mono">.env.local</code>
          </div>
          <p className="text-[#6E6D86]">Salin <code className="font-mono">.env.example</code> ke <code className="font-mono">.env.local</code> lalu isi URL & key publik:</p>
          <pre className="bg-[#23213D] text-[#EFEAFF] p-3 rounded-xl font-mono text-[11px] overflow-x-auto">{`VITE_SUPABASE_URL=https://xxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGci...`}</pre>
          <p className="text-[11px] text-[#E05A40] font-semibold">
            Jangan pernah menaruh service_role / secret key di variabel VITE_*!
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-[#FFF5D9]/60 space-y-1.5">
          <div className="font-extrabold text-[#B45309]">3. Buat Akun di Supabase Auth</div>
          <p className="text-[#6E6D86] leading-relaxed">
            Buat user melalui <strong>Authentication → Users → Add User</strong> (centang Auto Confirm),
            lalu atur kolom <code className="font-mono bg-white px-1 rounded">role</code> pada tabel{' '}
            <code className="font-mono bg-white px-1 rounded">public.pengguna</code> sesuai panduan di
            bagian akhir <code className="font-mono">supabase/seed.sql</code>. Restart dev server setelah
            mengubah <code className="font-mono">.env.local</code>.
          </p>
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-full bg-[#846EDE] hover:bg-[#6D58C8] text-white font-bold text-xs shadow-md"
          >
            Mengerti
          </button>
        </div>
      </div>
    </Modal>
  );
}
