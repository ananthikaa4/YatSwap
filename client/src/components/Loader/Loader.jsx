/**
 * Loader - spinner with an accessible status message.
 */
import './Loader.css';

export default function Loader({ label = 'Loading…', fullPage = false, inline = false }) {
  return (
    <div className={`loader ${fullPage ? 'loader-full' : ''} ${inline ? 'loader-inline' : ''}`} role="status" aria-live="polite">
      <span className="loader-spinner" aria-hidden="true" />
      <span className="loader-label">{label}</span>
    </div>
  );
}
