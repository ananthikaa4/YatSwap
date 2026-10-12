/**
 * Modal - built on the native <dialog> element.
 *
 * showModal() gives us, for free: a focus trap, Escape to close, an inert
 * background and a ::backdrop. React only decides when it is open.
 */
import { useEffect, useId, useRef } from 'react';
import './Modal.css';

export default function Modal({ open, title, onClose, children, footer, size = 'md' }) {
  const ref = useRef(null);
  const titleId = useId();

  // Sync the `open` prop with the imperative dialog API.
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  // Escape fires "cancel"; route it through onClose so state stays in sync.
  const handleCancel = (e) => {
    e.preventDefault();
    onClose?.();
  };

  // Clicking the backdrop (the dialog element itself, outside the panel) closes it.
  const handleClick = (e) => {
    if (e.target === ref.current) onClose?.();
  };

  return (
    <dialog
      ref={ref}
      className={`modal modal-${size}`}
      aria-labelledby={titleId}
      onCancel={handleCancel}
      onClick={handleClick}
    >
      <div className="modal-panel">
        <header className="modal-header">
          <h2 id={titleId} className="modal-title">{title}</h2>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Close dialog">
            ×
          </button>
        </header>
        <div className="modal-body">{open && children}</div>
        {footer && <footer className="modal-footer">{footer}</footer>}
      </div>
    </dialog>
  );
}
