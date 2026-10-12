/**
 * Input - labelled, controlled text input (or textarea) with inline error.
 *
 * Accessibility: the label is tied to the field with htmlFor/id, the error
 * and hint are linked via aria-describedby, and aria-invalid is set so
 * screen readers announce the problem.
 */
import { useId } from 'react';
import './Input.css';

export default function Input({
  label,
  id,
  error,
  hint,
  labelAction,
  rightElement,
  multiline = false,
  required = false,
  className = '',
  ...rest
}) {
  const autoId = useId();
  const fieldId = id || autoId;
  const hintId = hint ? `${fieldId}-hint` : undefined;
  const errorId = error ? `${fieldId}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined;

  const Field = multiline ? 'textarea' : 'input';

  return (
    <div className={`field ${error ? 'field-has-error' : ''} ${className}`}>
      {label && (
        <div className="field-label-row">
          <label htmlFor={fieldId} className="field-label">
            {label}
            {required && (
              <span className="field-required" aria-hidden="true">
                {' '}
                *
              </span>
            )}
          </label>
          {labelAction && <div className="field-label-action">{labelAction}</div>}
        </div>
      )}
      <div className={rightElement ? 'field-control-wrapper' : undefined}>
        <Field
          id={fieldId}
          className={`field-control ${rightElement ? 'field-control-has-suffix' : ''}`}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
          aria-required={required || undefined}
          {...rest}
        />
        {rightElement && <div className="field-suffix">{rightElement}</div>}
      </div>
      {hint && (
        <p id={hintId} className="field-hint">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="field-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
