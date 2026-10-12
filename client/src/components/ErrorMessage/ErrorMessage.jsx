/**
 * ErrorMessage - visible error banner with an optional "Try again".
 */
import Button from '../Button/Button';
import './ErrorMessage.css';

export default function ErrorMessage({ title = 'Something went wrong', message, onRetry, children }) {
  if (!message && !children) return null;
  return (
    <div className="error-message" role="alert">
      <span className="error-icon" aria-hidden="true">!</span>
      <div className="error-body">
        <p className="error-title">{title}</p>
        {message && <p className="error-text">{message}</p>}
        {children}
        {onRetry && (
          <Button size="sm" variant="subtle" onClick={onRetry}>
            Try again
          </Button>
        )}
      </div>
    </div>
  );
}
