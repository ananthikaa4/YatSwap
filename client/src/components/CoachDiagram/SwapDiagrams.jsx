import { matchCoachViews, matchStatusCaption } from '../../lib/coachLayouts/marks.js';
import CoachDiagram from './CoachDiagram';

export default function SwapDiagrams({ match, compact = false }) {
  if (!match) return null;

  const views = matchCoachViews(match);
  const caption = matchStatusCaption(match);
  const isMultiCoach = views.length > 1;

  return (
    <div className={`swap-diagrams ${compact ? 'swap-diagrams--compact' : ''}`}>
      {isMultiCoach && !compact && (
        <p className="swap-multi-coach-notice">
          This swap spans {views.length} coaches, shown separately.
        </p>
      )}

      {views.map((view) => (
        <div key={view.coach} className="swap-diagram-coach-view">
          <CoachDiagram
            travelClass={match.travelClass}
            coach={view.coach}
            marks={view.marks}
            exchanges={view.exchanges}
            exchangeStyle={caption.style}
            muted={caption.style === 'declined'}
            range={compact ? 'marked' : 'all'}
            selectable={!compact}
            showLegend={!compact}
            showLayoutInfo={!compact}
            title={isMultiCoach ? `Coach ${view.coach}` : undefined}
          />

          {!compact && view.steps?.length > 0 && (
            <ol className="exchange-steps" aria-label={`Steps for coach ${view.coach}`}>
              {view.steps.map((step, idx) => (
                <li key={idx} className="exchange-step-item">
                  {step}
                </li>
              ))}
            </ol>
          )}
        </div>
      ))}

      {caption?.text && (
        <p className={`swap-diagrams-status status--${caption.style}`}>
          {caption.text}
        </p>
      )}
    </div>
  );
}
