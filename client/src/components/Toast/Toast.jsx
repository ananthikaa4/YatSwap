/**
 * Toast - a single notification. Rendered by ToastProvider; pages use the
 * useToast() hook rather than this component directly.
 */
import { IconCheck, IconAlert, IconInfo, IconCross } from '../Icons';
import './Toast.css';

const ICONS = {
  success: <IconCheck size={18} />,
  error: <IconAlert size={18} />,
  info: <IconInfo size={18} />,
};

export default function Toast({ type = 'info', message, onClose }) {
  return (
    <div className={`toast toast-${type}`} role={type === 'error' ? 'alert' : 'status'}>
      <span className="toast-icon" aria-hidden="true">{ICONS[type] || ICONS.info}</span>
      <p className="toast-message">{message}</p>
      <button type="button" className="toast-close" onClick={onClose} aria-label="Dismiss notification">
        <IconCross size={14} />
      </button>
    </div>
  );
}
