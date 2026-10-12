/**
 * RatingStars - 1 to 5 stars.
 *
 *  readOnly  -> displays a (possibly fractional) score, e.g. 4.3
 *  otherwise -> an accessible radio group (arrow keys work natively)
 */
import { useId, useState } from 'react';
import { IconStar } from '../Icons';
import './RatingStars.css';

const LABELS = ['', 'Poor', 'Below average', 'Okay', 'Good', 'Excellent'];

export default function RatingStars({ value = 0, onChange, readOnly = false, size = 'md', label = 'Rating', error }) {
  const name = useId();
  const [hover, setHover] = useState(0);

  const starSize = size === 'sm' ? 14 : size === 'lg' ? 24 : 18;

  if (readOnly) {
    const pct = Math.max(0, Math.min(100, (value / 5) * 100));
    return (
      <span className={`stars-readonly stars-${size}`} role="img" aria-label={`${value.toFixed(1)} out of 5 stars`}>
        <span className="stars-bg" aria-hidden="true" style={{ display: 'inline-flex', gap: 2 }}>
          {[1, 2, 3, 4, 5].map((i) => (
            <IconStar key={i} size={starSize} filled />
          ))}
        </span>
        <span className="stars-fill" style={{ width: `${pct}%`, display: 'inline-flex', gap: 2, overflow: 'hidden' }} aria-hidden="true">
          {[1, 2, 3, 4, 5].map((i) => (
            <IconStar key={i} size={starSize} filled />
          ))}
        </span>
      </span>
    );
  }

  const shown = hover || value;

  return (
    <fieldset className={`stars-input stars-${size}`}>
      <legend className="field-label">{label}</legend>
      <div className="stars-row" onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((n) => (
          <label key={n} className={`star ${n <= shown ? 'is-on' : ''}`} onMouseEnter={() => setHover(n)}>
            <input
              type="radio"
              name={name}
              value={n}
              checked={value === n}
              onChange={() => onChange(n)}
              className="visually-hidden"
            />
            <span aria-hidden="true" style={{ display: 'inline-flex' }}>
              <IconStar size={24} filled={n <= shown} />
            </span>
            <span className="visually-hidden">{n} star{n > 1 ? 's' : ''} - {LABELS[n]}</span>
          </label>
        ))}
        <span className="stars-caption" aria-hidden="true">{LABELS[shown]}</span>
      </div>
      {error && <p className="field-error" role="alert">{error}</p>}
    </fieldset>
  );
}
