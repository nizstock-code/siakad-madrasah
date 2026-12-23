import { AlertTriangle } from 'lucide-react';
import { Modal } from './Modal';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Ya, Lanjutkan',
  busy = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  return (
    <Modal open={open} onClose={onCancel} maxWidthClass="max-w-sm" hideHeader>
      <div className="p-6 text-center no-print">
        <div className="w-12 h-12 rounded-full bg-[#FFEBE5] text-[#F87D65] flex items-center justify-center mx-auto mb-3">
          <AlertTriangle className="w-6 h-6" />
        </div>
        <h3 className="text-lg font-extrabold text-[#23213D]">{title}</h3>
        <p className="text-sm text-[#6E6D86] mt-1.5 leading-relaxed">{message}</p>
        <div className="flex items-center gap-3 mt-5">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="flex-1 py-2.5 rounded-full bg-[#F3F4FA] text-[#6E6D86] font-bold text-sm hover:bg-[#E7E9F5] transition disabled:opacity-60"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className="flex-1 py-2.5 rounded-full bg-[#F8846D] text-white font-bold text-sm hover:bg-[#EE6E55] shadow-md transition disabled:opacity-60"
          >
            {busy ? 'Memproses...' : confirmLabel}
          </button>
        </div>
      </div>
    </Modal>
  );
}
