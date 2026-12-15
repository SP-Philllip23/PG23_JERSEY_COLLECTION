import { X } from 'lucide-react';
import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

/** A centred dialog over a dimmed page. Esc or clicking outside closes it (unless locked). */
export function Modal({ title, subtitle, onClose, locked = false, wide = false, children }: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  /** While true (e.g. saving), the dialog can't be dismissed. */
  locked?: boolean;
  wide?: boolean;
  children: ReactNode;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !locked && onClose();
    window.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
    };
  }, [locked, onClose]);

  // Rendered at the end of <body>, so cards with blur or transform effects can't trap it.
  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/70 p-4 backdrop-blur-sm sm:items-center"
      onPointerDown={(e) => e.target === e.currentTarget && !locked && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        className={`card animate-rise my-auto w-full !bg-ink-850 p-6 shadow-2xl ${wide ? 'max-w-2xl' : 'max-w-md'}`}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="modal-title" className="display text-3xl">
              {title}
            </h2>
            {subtitle && <p className="mt-0.5 text-sm text-ink-400">{subtitle}</p>}
          </div>
          <button
            type="button"
            className="rounded-lg p-1.5 text-ink-400 hover:bg-fg/[0.06] hover:text-ink-100"
            onClick={onClose}
            disabled={locked}
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>
        <div className="mt-5">{children}</div>
      </div>
    </div>,
    document.body,
  );
}
