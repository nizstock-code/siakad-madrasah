import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useToast } from '../../context/ToastContext';

export function ToastContainer() {
  const { toasts, dismissToast } = useToast();
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-5 right-5 z-[80] flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2.5rem)] pointer-events-none no-print"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const borderClass =
          toast.type === 'error'
            ? 'border-[#F8846D]'
            : toast.type === 'info'
              ? 'border-[#846EDE]'
              : 'border-[#34D399]';
        const Icon =
          toast.type === 'error'
            ? AlertCircle
            : toast.type === 'info'
              ? Info
              : CheckCircle2;
        const iconColor =
          toast.type === 'error'
            ? 'text-[#F8846D]'
            : toast.type === 'info'
              ? 'text-[#846EDE]'
              : 'text-[#10B981]';

        return (
          <div
            key={toast.id}
            className={`pointer-events-auto bg-white border-l-4 ${borderClass} rounded-2xl p-3.5 shadow-xl flex items-center justify-between gap-3 fade-in`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <Icon className={`w-5 h-5 ${iconColor} shrink-0`} />
              <span className="text-xs font-semibold text-[#23213D] leading-snug">
                {toast.message}
              </span>
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Tutup notifikasi"
              className="text-[#6E6D86] hover:text-[#23213D] shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
