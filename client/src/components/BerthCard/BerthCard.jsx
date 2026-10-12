/**
 * BerthCard - a journey drawn like a railway itinerary stub.
 *
 * Reused on the Dashboard, the Journeys list, the Journey detail page and
 * inside match cards, so it only takes data via props and lets the parent
 * decide what actions to render.
 */
import { Link } from 'react-router-dom';
import { REQUEST_STATUS_LABELS } from '../../utils/constants';
import { formatDate, relativeDay } from '../../utils/format';
import { isLowerBerth, berthDisplay } from '../../utils/berth';
import { IconTrain } from '../Icons';
import './BerthCard.css';

export default function BerthCard({ journey, to, actions, headingLevel = 3 }) {
  if (!journey) return null;
  const Heading = `h${headingLevel}`;
  const {
    trainNo,
    trainName,
    journeyDate,
    departureTime,
    travelClass,
    coach,
    berthNo,
    berthType,
    fromStn,
    toStn,
    fromName,
    toName,
    bookingStatus,
    isPast,
    activeRequest,
  } = journey;

  const disp = berthDisplay(travelClass, berthNo, berthType);

  return (
    <article className={`berth-card ${isPast ? 'is-past' : ''}`}>
      <header className="berth-card-top">
        <span className="berth-card-train" aria-hidden="true"><IconTrain size={18} /></span>
        <Heading className="berth-card-title">
          {to ? <Link to={to}>{trainNo} · {trainName}</Link> : `${trainNo} · ${trainName}`}
        </Heading>
        <span className={`chip chip-${bookingStatus === 'CNF' ? 'success' : 'warning'}`}>{bookingStatus}</span>
      </header>

      <div className="berth-card-route">
        <div className="berth-card-stn">
          <span className="stn-code">{fromStn}</span>
          <span className="stn-name">{fromName || fromStn}</span>
        </div>
        <span className="route-line" aria-hidden="true">
          <IconTrain size={14} />
        </span>
        <div className="berth-card-stn to">
          <span className="stn-code">{toStn}</span>
          <span className="stn-name">{toName || toStn}</span>
        </div>
      </div>

      <p className="berth-card-date">
        <time dateTime={journeyDate}>{formatDate(journeyDate)}</time>
        {departureTime && <span className="berth-card-time">{departureTime}</span>}
        <span className="muted">{relativeDay(journeyDate)}</span>
      </p>

      {(activeRequest || isPast) && (
        <div className="row berth-card-chips">
          {isPast && <span className="chip">Travelled</span>}
          {activeRequest && (
            <span className={`chip ${activeRequest.status === 'matched' ? 'chip-accent' : 'chip-primary'}`}>
              {REQUEST_STATUS_LABELS[activeRequest.status]}
            </span>
          )}
        </div>
      )}

      {/* The seat grid is always the bottom strip of the card, so a row of
          cards with different content still lines up along that edge. */}
      <dl className="berth-card-seat">
        <div>
          <dt>Class</dt>
          <dd>{travelClass}</dd>
        </div>
        <div>
          <dt>Coach</dt>
          <dd>{coach}</dd>
        </div>
        <div>
          <dt>Berth</dt>
          <dd>{berthNo}</dd>
        </div>
        <div>
          <dt>Type</dt>
          <dd>
            <span className={`berth-type ${isLowerBerth(disp.code) ? 'is-lower' : ''}`} title={disp.label}>
              {disp.code}
            </span>
          </dd>
        </div>
      </dl>

      {actions && <footer className="berth-card-actions">{actions}</footer>}
    </article>
  );
}
