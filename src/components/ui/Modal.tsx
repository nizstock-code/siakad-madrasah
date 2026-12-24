import { useEffect, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  maxWidthClass?: string;
  hideHeader?: boolean;
  printFriendly?: boolean;
  children: ReactNode;
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  maxWidthClass = 'max-w-lg',
  hideHeader = false,
  printFriendly = false,
  children,
}: ModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  if (!open) return null;

  return (
    <dialog
      ref={dialogRef}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
      className={`app-dialog w-full p-4 ${printFriendly ? 'print-modal-wrapper' : ''}`}
    >
      <div
        className={`w-full ${maxWidthClass} mx-auto glass-popover rounded-[28px] overflow-hidden fade-in ${
          printFriendly ? 'print-modal-card' : ''
        }`}
      >
        {!hideHeader && (
          <div
            className="p-5 border-b flex items-center justify-between gap-4 no-print"
            style={{ borderColor: 'var(--row-divider)' }}
          >
            <div className="min-w-0">
              {title && (
                <h3
                  className="text-base sm:text-lg font-extrabold leading-snug"
                  style={{ color: 'var(--ink)' }}
                >
                  {title}
                </h3>
              )}
              {subtitle && (
                <p className="text-xs mt-0.5" style={{ color: 'var(--ink-muted)' }}>
                  {subtitle}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup dialog"
              className="p-2 rounded-full glass-pill hover:brightness-95 transition shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" style={{ color: 'var(--ink-muted)' }} />
            </button>
          </div>
        )}
        {children}
      </div>
    </dialog>
  );
}
