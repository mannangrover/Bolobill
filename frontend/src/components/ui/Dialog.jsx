import { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';
import Button from './Button';

// Built on the native <dialog>: showModal() gives us focus trapping, Escape
// handling, and the top layer for free. Scroll inside the panel is contained
// so a wheel at the end of the list never scrolls the page behind it.

export default function Dialog({ open, onClose, title, description, children, footer, closeLabel = 'Close' }) {
  const ref = useRef(null);
  const titleId = useId();
  const descId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  function handleCancel(e) {
    e.preventDefault(); // keep React state the source of truth
    onClose?.();
  }

  return (
    <dialog
      ref={ref}
      onCancel={handleCancel}
      onClose={onClose}
      aria-labelledby={titleId}
      aria-describedby={description ? descId : undefined}
      className="m-auto w-[min(32rem,calc(100vw-2rem))] rounded-lg border border-line bg-surface p-0 text-ink shadow-overlay backdrop:bg-black/50 [overscroll-behavior:contain]"
    >
      <div className="max-h-[80vh] overflow-y-auto p-6 [overscroll-behavior:contain]">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 id={titleId} className="text-base font-semibold text-ink">
              {title}
            </h2>
            {description && (
              <p id={descId} className="mt-1 text-sm text-ink-2">
                {description}
              </p>
            )}
          </div>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label={closeLabel} className="-mr-2 -mt-1 flex-none">
            <X aria-hidden="true" className="h-4 w-4" />
          </Button>
        </div>
        <div className="mt-4">{children}</div>
        {footer && <div className="mt-5 flex flex-wrap justify-end gap-2">{footer}</div>}
      </div>
    </dialog>
  );
}
