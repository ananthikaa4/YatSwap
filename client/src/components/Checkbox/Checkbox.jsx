/**
 * Checkbox - labelled boolean input with optional hint / error text.
 */
import { useId } from 'react';
import '../Input/Input.css';

export default function Checkbox({ label, hint, error, id, disabled, ...rest }) {
  const autoId = useId();
  const fieldId = id || autoId;
  const hintId = hint ? `${fieldId}-hint` : undefined;
  const errorId = error ? `${fieldId}-error` : undefined;

  return (
    <div className={`check ${disabled ? 'check-disabled' : ''}`}>
      <input
        type="checkbox"
        id={fieldId}
        disabled={disabled}
        aria-invalid={Boolean(error)}
        aria-describedby={[hintId, errorId].filter(Boolean).join(' ') || undefined}
        {...rest}
      />
      <div>
        <label htmlFor={fieldId}>{label}</label>
        {hint && <p id={hintId} className="field-hint">{hint}</p>}
        {error && <p id={errorId} className="field-error" role="alert">{error}</p>}
      </div>
    </div>
  );
}
