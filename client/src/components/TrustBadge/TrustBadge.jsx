/**
 * TrustBadge - shows a passenger's trust score and badge tier.
 *
 * Score formula (computed on the server, see services/trust.js):
 *   50 + 5 per completed swap (max +30) + (avgRating - 3) * 5
 *      - 10 per no-show tag - 15 per upheld report, clamped 0-100.
 * Tier: <60 New, 60-84 Trusted, >=85 Super.
 */
import { BADGE_LABELS } from '../../utils/constants';
import { IconSprout, IconShield, IconStar } from '../Icons';
import './TrustBadge.css';

const ICON = {
  new: <IconSprout size={14} />,
  trusted: <IconShield size={14} />,
  super: <IconStar size={14} filled />,
};

const LARGE_ICON = {
  new: <IconSprout size={18} />,
  trusted: <IconShield size={18} />,
  super: <IconStar size={18} filled />,
};

export default function TrustBadge({ score = 50, badge = 'new', compact = false }) {
  const safe = Math.max(0, Math.min(100, Math.round(score)));
  const label = BADGE_LABELS[badge] || BADGE_LABELS.new;

  if (compact) {
    return (
      <span className={`trust-chip trust-${badge}`} title={`${label} - trust score ${safe}/100`}>
        <span aria-hidden="true" style={{ display: 'inline-flex', verticalAlign: 'middle', marginRight: 4 }}>
          {ICON[badge] || ICON.new}
        </span>
        {safe}
        <span className="visually-hidden"> trust score, {label}</span>
      </span>
    );
  }

  return (
    <div className={`trust-badge trust-${badge}`}>
      <div className="trust-head">
        <span className="trust-icon" aria-hidden="true" style={{ display: 'inline-flex', verticalAlign: 'middle' }}>
          {LARGE_ICON[badge] || LARGE_ICON.new}
        </span>
        <span className="trust-label">{label}</span>
        <span className="trust-score">{safe}<span className="muted">/100</span></span>
      </div>
      {/* <meter> is the semantic element for a value within a known range */}
      <meter className="trust-meter" min="0" max="100" low="60" high="85" optimum="100" value={safe}>
        {safe} out of 100
      </meter>
    </div>
  );
}
