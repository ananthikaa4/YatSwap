/**
 * ChoiceChips - multi-select rendered as pill-shaped checkboxes.
 * Used for "which berth types would you accept?".
 *
 * Controlled: the parent owns `value` (an array) and receives the new array
 * through `onChange` - a textbook example of lifting state up.
 */
import { useId } from 'react';
import '../Input/Input.css';

export default function ChoiceChips({ legend, options, value = [], onChange, error, hint, disabled }) {
  const groupId = useId();

  const toggle = (optionValue) => {
    onChange(value.includes(optionValue) ? value.filter((v) => v !== optionValue) : [...value, optionValue]);
  };

  return (
    <fieldset
      className={`field ${error ? 'field-has-error' : ''}`}
      aria-describedby={[hint && `${groupId}-hint`, error && `${groupId}-error`].filter(Boolean).join(' ') || undefined}
    >
      <legend className="field-label">{legend}</legend>
      <div className="choices">
        {options.map((o) => (
          <label key={o.value} className="choice">
            <input
              type="checkbox"
              checked={value.includes(o.value)}
              onChange={() => toggle(o.value)}
              disabled={disabled}
            />
            <span>{o.label}</span>
          </label>
        ))}
      </div>
      {hint && <p id={`${groupId}-hint`} className="field-hint">{hint}</p>}
      {error && <p id={`${groupId}-error`} className="field-error" role="alert">{error}</p>}
    </fieldset>
  );
}
