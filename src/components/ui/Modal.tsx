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
        className={`w-full ${maxWidthClass} mx-auto bg-white rounded-[26px] shadow-2xl border border-white overflow-hidden fade-in ${
          printFriendly ? 'print-modal-card' : ''
        }`}
      >
        {!hideHeader && (
          <div className="p-5 border-b border-[#F0F0F7] flex items-center justify-between gap-4 no-print">
            <div className="min-w-0">
              {title && (
                <h3 className="text-base sm:text-lg font-extrabold text-[#23213D] leading-snug">
                  {title}
                </h3>
              )}
              {subtitle && <p className="text-xs text-[#6E6D86] mt-0.5">{subtitle}</p>}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup dialog"
              className="p-1.5 rounded-full bg-[#F3F4FA] text-[#6E6D86] hover:bg-[#E7E9F5] transition shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
        {children}
      </div>
    </dialog>
  );
}
