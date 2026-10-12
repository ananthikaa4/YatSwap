export default function DiagramLegend({
  presentKinds = new Set(),
  hasHighlight = false,
  selectable = false,
}) {
  return (
    <div className="coach-diagram-legend" role="region" aria-label="Berth legend">
      <ul className="legend-items">
        {presentKinds.has('yours') && (
          <li className="legend-item">
            <span className="legend-chip legend-chip--yours" aria-hidden="true">YOU</span>
            <span>Your berth</span>
          </li>
        )}
        {presentKinds.has('receive') && (
          <li className="legend-item">
            <span className="legend-chip legend-chip--receive" aria-hidden="true">GET</span>
            <span>Berth you receive</span>
          </li>
        )}
        {presentKinds.has('participant') && (
          <li className="legend-item">
            <span className="legend-chip legend-chip--participant" aria-hidden="true">P#</span>
            <span>Other participant</span>
          </li>
        )}
        {presentKinds.has('open') && (
          <li className="legend-item">
            <span className="legend-chip legend-chip--open" aria-hidden="true">OPEN</span>
            <span>Open to swap</span>
          </li>
        )}
        {presentKinds.has('group') && (
          <li className="legend-item">
            <span className="legend-chip legend-chip--group" aria-hidden="true">GRP</span>
            <span>Your group</span>
          </li>
        )}
        {presentKinds.has('ineligible') && (
          <li className="legend-item">
            <span className="legend-chip legend-chip--ineligible" aria-hidden="true">N/A</span>
            <span>Not eligible</span>
          </li>
        )}
        {hasHighlight && (
          <li className="legend-item">
            <span className="legend-chip legend-chip--highlight" aria-hidden="true">&#x2713;</span>
            <span>Type you asked for</span>
          </li>
        )}
        {selectable && (
          <>
            <li className="legend-item">
              <span className="legend-chip legend-chip--selected" aria-hidden="true">&#x25BC;</span>
              <span>Selected (&#x25BC;)</span>
            </li>
            <li className="legend-item">
              <span className="legend-chip legend-chip--focus" aria-hidden="true"></span>
              <span>Keyboard focus (dashed)</span>
            </li>
          </>
        )}
      </ul>
    </div>
  );
}
