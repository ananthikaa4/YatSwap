/**
 * MatchCard - summary of one proposed / accepted / completed swap.
 *
 * The content is always the same five groups, so the card reads the same
 * wherever it appears:
 *   1. header   - what kind of swap, which train and date, status chips
 *   2. swap     - the berth you give and the berth you get
 *   3. diagram  - compact berth layout for the coaches involved
 *   4. people   - co-passengers, masked, with trust score and acceptance
 *   5. action   - what the match is waiting on from you
 *
 * The card measures *itself*, not the viewport: a container query on its
 * grid cell switches it from one column to two as soon as the cell is wide
 * enough. So the same component reads correctly whether it is one of three
 * cards in a row or the only card across the full content width, with no
 * layout prop to keep in sync.
 *
 * `collapsible` turns the card into a disclosure: the header, the exchange
 * and the pending action stay visible, and the journey, the co-passengers
 * and the berth layout move behind a "View more" toggle. The dashboard uses
 * it so "Matches waiting for you" stays a scannable summary row; /matches
 * and the detail page keep the full card.
 */
import { useId, useState } from 'react';
import { Link } from 'react-router-dom';
import Avatar from '../Avatar/Avatar';
import TrustBadge from '../TrustBadge/TrustBadge';
import SwapDiagrams from '../CoachDiagram/SwapDiagrams';
import { IconArrowRight, IconCheck, IconChevronDown } from '../Icons';
import { formatDate, relativeDay } from '../../utils/format';
import { berthDisplay } from '../../utils/berth';
import './MatchCard.css';

export const MATCH_STATUS = {
  proposed: { label: 'Proposed', chip: 'chip-primary' },
  accepted: { label: 'Accepted · meet on board', chip: 'chip-accent' },
  completed: { label: 'Completed', chip: 'chip-success' },
  declined: { label: 'Declined', chip: '' },
};

export const matchTitle = (m) => {
  if (m.type === 'regroup') return 'Family regroup swap';
  return m.type === 'direct' ? 'Direct swap' : `${m.participants.length}-person chain swap`;
};

/** Does this match need an action from me right now? */
export function needsMyAction(m) {
  if (m.status === 'proposed') return !m.me?.accepted;
  if (m.status === 'accepted') return !m.me?.confirmedOnBoard;
  if (m.status === 'completed') return (m.ratedUserIds?.length ?? 0) < m.participants.length - 1;
  return false;
}

/** What the card is waiting on from me, or '' when nothing is. */
function actionText(status) {
  if (status === 'proposed') return 'Waiting for your answer';
  if (status === 'accepted') return 'Confirm on board with your co-passenger’s code';
  if (status === 'completed') return 'Rate your co-passenger';
  return '';
}

export default function MatchCard({
  match,
  headingLevel = 2,
  collapsible = false,
  showMore = true,
  embedded = false,
}) {
  const Heading = `h${headingLevel}`;
  const status = MATCH_STATUS[match.status] || { label: match.status, chip: '' };
  const others = match.participants.filter((p) => !p.isMe);
  const action = needsMyAction(match);
  const accepted = match.participants.filter((p) => p.accepted).length;
  // Populated by the API (trainName / fromStn / toStn); absent on older rows.
  const journey = match.me?.journey?.fromStn ? match.me.journey : null;

  const [expanded, setExpanded] = useState(false);
  const panelId = useId();

  const berthText = (b) => {
    const d = berthDisplay(match.travelClass, b.berthNo, b.berthType);
    return `${b.coach}/${b.berthNo} ${d.code}`;
  };

  const journeyGroup = journey ? (
    <div className="match-card-group match-card-group--journey">
      <p className="match-card-group-label">Journey</p>
      <dl className="match-card-meta">
        <div>
          <dt>Route</dt>
          <dd>{journey.fromStn} <span aria-hidden="true">→</span> {journey.toStn}</dd>
        </div>
        <div>
          <dt>Class</dt>
          <dd>{match.travelClass}</dd>
        </div>
        <div>
          <dt>Coach</dt>
          <dd>{match.me?.givesBerth?.coach || '—'}</dd>
        </div>
      </dl>
    </div>
  ) : null;

  const swapGroup = match.me ? (
    <div className="match-card-group match-card-group--swap">
      <p className="match-card-group-label">Your exchange</p>
      <p className="match-card-swap">
        <span className="give">{berthText(match.me.givesBerth)}</span>
        <span className="arrow" aria-hidden="true"><IconArrowRight size={18} /></span>
        <span className="get">{berthText(match.me.getsBerth)}</span>
      </p>
      <p className="visually-hidden">
        You give {berthText(match.me.givesBerth)} and get {berthText(match.me.getsBerth)}
      </p>
      {match.status === 'proposed' && (
        <p className="match-card-progress">
          {accepted} of {match.participants.length} passengers have accepted
        </p>
      )}
    </div>
  ) : null;

  const peopleGroup = (
    <div className="match-card-group match-card-group--people">
      <p className="match-card-group-label" id={`match-people-${match.id}`}>
        {others.length === 1 ? 'Co-passenger' : 'Co-passengers'}
      </p>
      <ul className="match-card-people" aria-labelledby={`match-people-${match.id}`}>
        {others.map((p) => (
          <li key={p.user.id}>
            <Avatar src={p.user.avatarUrl} name={p.user.maskedName} size={32} />
            <span className="name">{p.user.maskedName}</span>
            <TrustBadge compact score={p.user.trustScore} badge={p.user.badge} />
            {match.status === 'proposed' && (
              <span className={`tick ${p.accepted ? 'is-yes' : ''}`} aria-label={p.accepted ? 'accepted' : 'not yet accepted'}>
                {p.accepted ? <IconCheck size={14} /> : '…'}
              </span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );

  // Mounted only when visible: CoachDiagram measures its scroller on mount to
  // centre the marked bay, and inside a hidden box every measurement is 0.
  const diagramGroup = (
    <div className="match-card-group match-card-group--diagram">
      <p className="match-card-group-label">Berth layout</p>
      <div className="match-card-diagram-wrap">
        <SwapDiagrams match={match} compact />
      </div>
    </div>
  );

  const actionNote = action ? (
    <p className="match-card-action">
      <span className="match-card-action-dot" aria-hidden="true" />
      {actionText(match.status)}
    </p>
  ) : null;

  return (
    <article
      className={[
        'match-card',
        embedded ? 'is-embedded' : '',
        `status-${match.status}`,
        action ? 'needs-action' : '',
        collapsible ? 'is-collapsible' : '',
        collapsible && expanded ? 'is-expanded' : '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <header className="match-card-head">
        <div className="match-card-headings">
          <Heading className="match-card-title">
            <Link to={`/matches/${match.id}`}>{matchTitle(match)}</Link>
          </Heading>
          <p className="match-card-sub">
            {match.trainNo} {match.trainName} · {formatDate(match.journeyDate)} ({relativeDay(match.journeyDate)})
          </p>
        </div>
        <div className="match-card-chips">
          <span className={`chip ${status.chip}`}>{status.label}</span>
          {match.servesPriority && <span className="chip chip-success" title="Gives a lower berth to a priority passenger">Priority assist</span>}
          {match.womenOnly && <span className="chip chip-accent">Women only</span>}
        </div>
      </header>

      {collapsible ? (
        <>
          {/* Summary: the exchange and what the match is waiting on. */}
          <div className="match-card-main">{swapGroup}</div>
          {actionNote}

          {/* The toggle sits above the stretched title link (z-index in CSS),
              otherwise the whole-card link would swallow the click. */}
          {showMore && (
            <p className="match-card-foot">
              <button
                type="button"
                className="match-card-more"
                aria-expanded={expanded}
                aria-controls={panelId}
                onClick={() => setExpanded((v) => !v)}
              >
                <span>{expanded ? 'View less' : 'View more'}</span>
                <IconChevronDown size={16} className="match-card-more-chevron" />
              </button>
            </p>
          )}

          {/* The written detail is wrapped so that, in the two-column panel,
              it stacks tightly in one cell instead of spreading its blocks
              over the diagram's height and leaving gaps between them. */}
          {showMore && (
            <div className="match-card-panel" id={panelId} hidden={!expanded}>
              {expanded && (
                <>
                  <div className="match-card-panel-detail">
                    {journeyGroup}
                    {peopleGroup}
                  </div>
                  {diagramGroup}
                </>
              )}
            </div>
          )}
        </>
      ) : (
        <>
          {/* ---- the exchange, the journey and the people, one block ---- */}
          <div className="match-card-main">
            {journeyGroup}
            {swapGroup}
            {peopleGroup}
          </div>

          {/* ---- berth layout ---- */}
          {diagramGroup}

          {/* ---- the one thing the match is waiting on ---- */}
          {actionNote}
        </>
      )}
    </article>
  );
}
