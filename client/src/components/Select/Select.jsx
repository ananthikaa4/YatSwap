/**
 * Select - labelled, controlled <select> that shares Input's styling.
 * `options` is an array of { value, label } so lists live in constants.js.
 */
import { useId } from 'react';
import '../Input/Input.css';

export default function Select({ label, id, options = [], error, hint, placeholder, required = false, ...rest }) {
  const autoId = useId();
  const fieldId = id || autoId;
  const hintId = hint ? `${fieldId}-hint` : undefined;
  const errorId = error ? `${fieldId}-error` : undefined;

  return (
    <div className={`field ${error ? 'field-has-error' : ''}`}>
      {label && (
        <label htmlFor={fieldId} className="field-label">
          {label}
          {required && <span className="field-required" aria-hidden="true"> *</span>}
        </label>
      )}
      <select
        id={fieldId}
        className="field-control"
        aria-invalid={Boolean(error)}
        aria-describedby={[hintId, errorId].filter(Boolean).join(' ') || undefined}
        aria-required={required || undefined}
        {...rest}
      >
        {placeholder && (
          <option value="" disabled>
            {placeholder}
          </option>
        )}
        {options.map((o) => (
          <option key={o.value} value={o.value} disabled={o.disabled}>
            {o.label}
          </option>
        ))}
      </select>
      {hint && <p id={hintId} className="field-hint">{hint}</p>}
      {error && <p id={errorId} className="field-error" role="alert">{error}</p>}
    </div>
  );
}
