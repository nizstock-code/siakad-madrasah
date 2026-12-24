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
        const accent =
          toast.type === 'error'
            ? '#F43F5E'
            : toast.type === 'info'
              ? '#8B5CF6'
              : '#10B981';
        const Icon =
          toast.type === 'error'
            ? AlertCircle
            : toast.type === 'info'
              ? Info
              : CheckCircle2;

        return (
          <div
            key={toast.id}
            className="pointer-events-auto glass-popover rounded-2xl p-3.5 flex items-center justify-between gap-3 fade-in"
            style={{ borderLeft: `4px solid ${accent}` }}
          >
            <div className="flex items-center gap-3 min-w-0">
              <Icon className="w-5 h-5 shrink-0" style={{ color: accent }} />
              <span
                className="text-xs font-semibold leading-snug"
                style={{ color: 'var(--ink)' }}
              >
                {toast.message}
              </span>
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Tutup notifikasi"
              className="opacity-70 hover:opacity-100 shrink-0 cursor-pointer"
              style={{ color: 'var(--ink-muted)' }}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
