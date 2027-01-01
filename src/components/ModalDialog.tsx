import { useEffect, useId, useRef, type ReactNode } from 'react';
import { Icon } from './Icon';

interface ModalDialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  headerIcon?: ReactNode;
  children: ReactNode;
  maxWidthClass?: string;
}

/**
 * Dialog modal berbasis elemen native <dialog> yang dibuka dengan showModal().
 * Menyediakan perilaku Bottom Sheet di Mobile dan dialog terpusat di Tablet/Desktop.
 */
export function ModalDialog({
  open,
  onClose,
  title,
  subtitle,
  headerIcon,
  children,
  maxWidthClass = 'max-w-lg',
}: ModalDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleNativeClose = () => {
      dialog.returnValue = '';
      onClose();
    };

    dialog.addEventListener('close', handleNativeClose);

    // Fallback light-dismiss pada browser yang belum mendukung atribut closedby="any"
    const supportsClosedBy = 'closedBy' in HTMLDialogElement.prototype;
    const handleBackdropClick = (event: MouseEvent) => {
      if (supportsClosedBy) return;
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      const inside =
        rect.top <= event.clientY &&
        event.clientY <= rect.top + rect.height &&
        rect.left <= event.clientX &&
        event.clientX <= rect.left + rect.width;
      if (!inside) {
        dialog.close();
      }
    };

    dialog.addEventListener('click', handleBackdropClick);

    return () => {
      dialog.removeEventListener('close', handleNativeClose);
      dialog.removeEventListener('click', handleBackdropClick);
    };
  }, [onClose]);

  if (!open) {
    return null;
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      {...({ closedby: 'any' } as Record<string, string>)}
      className={`m-0 mt-auto w-full rounded-t-xl border border-outline-variant/40 bg-surface-container-lowest p-0 text-on-surface shadow-floating transition-all duration-surface-enter ease-surface-enter max-sm:max-w-full sm:m-auto sm:w-[calc(100%-2.5rem)] ${maxWidthClass} sm:rounded-xl`}
    >
      <div className="flex max-h-[88dvh] flex-col">
        <div className="flex items-start justify-between gap-gutter-md border-b border-outline-variant/35 px-5 py-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            {headerIcon ? <div className="shrink-0">{headerIcon}</div> : null}
            <div className="min-w-0">
              <h2 id={titleId} className="font-display text-headline-md text-on-surface">
                {title}
              </h2>
              {subtitle ? (
                <p className="mt-0.5 text-body-md text-on-surface-variant">
                  {subtitle}
                </p>
              ) : null}
            </div>
          </div>
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            aria-label="Tutup dialog"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-on-surface-variant transition-colors duration-state ease-state hover:bg-surface-container-low hover:text-on-surface"
          >
            <Icon name="close" size={22} />
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-5 sm:px-6">{children}</div>
      </div>
    </dialog>
  );
}
