import { useState, useRef, useEffect, useId, useMemo } from 'react';
import {
  getCoachLayout,
  listBerths,
  findBerth,
  berthTypeLabel,
} from '../../lib/coachLayouts/index.js';
import { aisleRow, seatRow } from '../../lib/coachLayouts/seatGrid.js';
import DiagramLegend from './DiagramLegend';
import ExchangeConnectors from './ExchangeConnectors';
import './CoachDiagram.css';

/**
 * A tiered bay draws two side rows (SU then SL) above the aisle row, then
 * one row per main level. So a main berth sits at
 * SIDE_ROWS + 1 + (mainLevels - level).
 */
const SIDE_ROWS = 2;

export default function CoachDiagram({
  travelClass,
  coach,
  marks = [],
  highlightTypes = [],
  exchanges = [],
  exchangeStyle = 'proposed',
  muted = false,
  range = 'all',
  selectable = false,
  selectedBerthNo = null,
  onSelect,
  title,
  headingLevel = 3,
  showLegend = true,
  showLayoutInfo = true,
}) {
  const instructionsId = useId();
  const detailId = useId();
  const trackRef = useRef(null);
  const scrollRef = useRef(null);
  const cellRefs = useRef(new Map());

  const layout = useMemo(() => getCoachLayout(travelClass), [travelClass]);

  const [internalSelected, setInternalSelected] = useState(null);
  const activeSelectedNo = selectedBerthNo !== null ? selectedBerthNo : internalSelected;

  const marksList = Array.isArray(marks) ? marks : [];
  const marksByBerth = useMemo(() => {
    const map = new Map();
    marksList.forEach((m) => {
      if (!map.has(m.berthNo)) map.set(m.berthNo, []);
      map.get(m.berthNo).push(m);
    });
    return map;
  }, [marksList]);

  const allBerths = useMemo(() => (layout ? listBerths(layout) : []), [layout]);

  // Determine roving focus active stop
  const yoursBerthNo = useMemo(() => {
    const yMark = marksList.find((m) => m.kind === 'yours');
    return yMark ? yMark.berthNo : null;
  }, [marksList]);

  const [focusedBerthNo, setFocusedBerthNo] = useState(() => {
    if (activeSelectedNo !== null) return activeSelectedNo;
    if (yoursBerthNo !== null) return yoursBerthNo;
    return allBerths.length > 0 ? allBerths[0].berthNo : 1;
  });

  // Scroll the first marked section into view on mount. Centre it rather than
  // pinning it to the left edge: the exchange connectors bow out into the gap
  // beside the bay (see ExchangeConnectors.jsx), so on a narrow viewport a
  // left-aligned bay would leave its own arrows just off screen.
  useEffect(() => {
    const scroller = scrollRef.current;
    if (!scroller || marksList.length === 0 || !layout) return;
    const firstBerth = findBerth(layout, marksList[0].berthNo);
    if (!firstBerth) return;

    const sectionEl = scroller.querySelector(
      `[data-section-index="${firstBerth.sectionIndex}"]`
    );
    if (!sectionEl) return;

    const slack = Math.max(16, (scroller.clientWidth - sectionEl.offsetWidth) / 2);
    scroller.scrollLeft = Math.max(0, sectionEl.offsetLeft - slack);
  }, [layout, marksList]);

  if (!layout) {
    if (import.meta.env.DEV) {
      console.warn(`[CoachDiagram] No coach layout available for class "${travelClass}".`);
    }
    const HeadingTag = `h${headingLevel}`;
    return (
      <figure className="coach-diagram coach-diagram--fallback">
        <figcaption className="coach-diagram-head">
          <HeadingTag>{title || `Coach ${coach || '—'}`}</HeadingTag>
        </figcaption>
        <p className="coach-diagram-notice">
          No coach layout is available for class {travelClass || 'unknown'}.
        </p>
        {marksList.length > 0 && (
          <ul className="coach-diagram-unplaced-list">
            {marksList.map((m) => (
              <li key={m.berthNo}>
                Berth {m.berthNo}: {m.tag} ({m.text})
              </li>
            ))}
          </ul>
        )}
      </figure>
    );
  }

  const coachDisplay = coach ? String(coach).toUpperCase() : '—';
  const HeadingTag = `h${headingLevel}`;

  // Orientation text
  const orientText =
    layout.kind === 'tiered'
      ? 'Start end (berth 1) on the left. Side berths above the aisle, main bays below. Upper berths drawn at the top.'
      : layout.kind === 'compartment'
      ? 'Start end (berth 1) on the left. Corridor along the top; cabins and coupes below. Upper berths drawn above lower.'
      : 'Rows run along the coach; window seats at top and bottom edges.';

  // Sections to display
  const sectionsToRender = layout.sections.map((section, idx) => {
    const berthsInSection = allBerths.filter((b) => b.sectionIndex === section.index);
    const hasMark = berthsInSection.some((b) => marksByBerth.has(b.berthNo));
    return { section, berths: berthsInSection, hasMark, idx };
  });

  const presentKinds = new Set();
  marksList.forEach((m) => presentKinds.add(m.kind));

  const hasHighlight = highlightTypes && highlightTypes.length > 0;

  // Selected berth detail text
  const selectedBerthObj = activeSelectedNo !== null ? findBerth(layout, activeSelectedNo) : null;
  let detailText = '';
  if (selectedBerthObj) {
    const bMarks = marksByBerth.get(selectedBerthObj.berthNo) || [];
    const typeLabel = berthTypeLabel(layout, selectedBerthObj.berthNo, selectedBerthObj.type);
    const sec = layout.sections.find((s) => s.index === selectedBerthObj.sectionIndex);
    const secLabel = sec ? sec.label : `Bay ${selectedBerthObj.sectionIndex}`;

    const noun = layout.kind === 'seating' ? 'Seat' : 'Berth';
    const parts = [`${noun} ${selectedBerthObj.berthNo}, ${typeLabel}, coach ${coachDisplay}, ${secLabel}.`];

    if (bMarks.length > 0) {
      parts.push(bMarks.map((m) => m.text).join('. '));
    } else {
      parts.push(`No YatSwap activity reported for this ${noun.toLowerCase()}.`);
    }

    if (hasHighlight && highlightTypes.includes(selectedBerthObj.type)) {
      parts.push('Matches a type you asked for. This does not mean it is free.');
    }

    if (layout.verification.status === 'illustrative') {
      parts.push('Position is illustrative for this coach type.');
    }

    detailText = parts.join(' ');
  }

  // Keyboard navigation
  const handleKeyDown = (e, berthNo) => {
    const currentIndex = allBerths.findIndex((b) => b.berthNo === berthNo);
    if (currentIndex === -1) return;

    let targetBerth = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      if (currentIndex < allBerths.length - 1) targetBerth = allBerths[currentIndex + 1];
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (currentIndex > 0) targetBerth = allBerths[currentIndex - 1];
    } else if (e.key === 'Home') {
      e.preventDefault();
      targetBerth = allBerths[0];
    } else if (e.key === 'End') {
      e.preventDefault();
      targetBerth = allBerths[allBerths.length - 1];
    }

    if (targetBerth) {
      setFocusedBerthNo(targetBerth.berthNo);
      const targetEl = cellRefs.current.get(targetBerth.berthNo);
      if (targetEl) {
        targetEl.focus();
        targetEl.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      }
    }
  };

  const handleCellSelect = (berthNo) => {
    if (selectedBerthNo === null) {
      setInternalSelected(berthNo);
    }
    setFocusedBerthNo(berthNo);
    if (onSelect) {
      const bObj = findBerth(layout, berthNo);
      onSelect(bObj);
    }
  };

  // Render cells within a section
  const renderCell = (berth) => {
    const bMarks = marksByBerth.get(berth.berthNo) || [];
    const isSelected = activeSelectedNo === berth.berthNo;
    const isFocused = focusedBerthNo === berth.berthNo;
    const isHighlight =
      hasHighlight &&
      highlightTypes.includes(berth.type) &&
      !bMarks.some((m) => m.kind === 'yours');

    // Priority for visual kind
    const primaryMark =
      bMarks.find((m) => m.kind === 'yours') ||
      bMarks.find((m) => m.kind === 'receive') ||
      bMarks.find((m) => m.kind === 'participant') ||
      bMarks.find((m) => m.kind === 'group') ||
      bMarks.find((m) => m.kind === 'open') ||
      bMarks[0];

    const hasIneligible = bMarks.some((m) => m.kind === 'ineligible');

    const markKind = primaryMark ? primaryMark.kind : null;
    const markTag = primaryMark ? primaryMark.tag : null;

    const classNames = [
      'coach-berth',
      markKind ? `is-${markKind}` : 'is-neutral',
      hasIneligible ? 'is-ineligible' : '',
      isHighlight ? 'is-highlight' : '',
      muted ? 'is-muted' : '',
      markKind === 'yours' ? 'is-yours' : '',
    ]
      .filter(Boolean)
      .join(' ');

    const sec = layout.sections.find((s) => s.index === berth.sectionIndex);
    const secLabel = sec ? sec.label : `Bay ${berth.sectionIndex}`;
    const typeLabel = berthTypeLabel(layout, berth.berthNo, berth.type);
    const noun = layout.kind === 'seating' ? 'Seat' : 'Berth';

    const ariaLabel = [
      `${noun} ${berth.berthNo}, ${typeLabel}, coach ${coachDisplay}, ${secLabel}`,
      ...bMarks.map((m) => m.text),
      isHighlight ? 'type you asked for' : null,
    ]
      .filter(Boolean)
      .join(', ');

    // Style positioning
    let gridStyle = {};
    if (layout.kind === 'tiered') {
      const { zone, stack, level } = berth.position;
      const { mainLevels } = layout;
      const sideRows = SIDE_ROWS;
      if (zone === 'side') {
        gridStyle = {
          gridColumn: '1 / -1',
          gridRow: level === 1 ? '1' : '2',
        };
      } else {
        gridStyle = {
          gridColumn: `${stack + 1}`,
          gridRow: `${sideRows + 1 + (mainLevels - level)}`,
        };
      }
    } else if (layout.kind === 'compartment') {
      const { stack, level } = berth.position;
      gridStyle = {
        gridColumn: `${stack + 1}`,
        gridRow: level === 1 ? '2' : '3',
      };
    } else if (layout.kind === 'seating') {
      const { across } = berth.position;
      gridStyle = {
        gridColumn: '1',
        gridRow: `${seatRow(layout.across, across)}`,
      };
    }

    if (!selectable) {
      return (
        <span
          key={berth.berthNo}
          ref={(el) => {
            if (el) cellRefs.current.set(berth.berthNo, el);
            else cellRefs.current.delete(berth.berthNo);
          }}
          role="img"
          aria-label={ariaLabel}
          className={classNames}
          style={gridStyle}
          data-berth-no={berth.berthNo}
        >
          <span className="berth-num">{berth.berthNo}</span>
          <span className="berth-type">{berth.type}</span>
          {markTag && (
            <span className={`berth-tag ${hasIneligible ? 'tag-ineligible' : ''}`}>
              {markTag}
              {hasIneligible ? ' N/A' : ''}
            </span>
          )}
        </span>
      );
    }

    return (
      <button
        key={berth.berthNo}
        ref={(el) => {
          if (el) cellRefs.current.set(berth.berthNo, el);
          else cellRefs.current.delete(berth.berthNo);
        }}
        type="button"
        className={classNames}
        style={gridStyle}
        aria-pressed={isSelected}
        aria-label={ariaLabel}
        tabIndex={isFocused ? 0 : -1}
        onClick={() => handleCellSelect(berth.berthNo)}
        onKeyDown={(e) => handleKeyDown(e, berth.berthNo)}
        data-berth-no={berth.berthNo}
      >
        <span className="berth-num">{berth.berthNo}</span>
        <span className="berth-type">{berth.type}</span>
        {markTag && (
          <span className={`berth-tag ${hasIneligible ? 'tag-ineligible' : ''}`}>
            {markTag}
            {hasIneligible ? ' N/A' : ''}
          </span>
        )}
      </button>
    );
  };

  // "72 berths · 9 bays" - built from the layout, which has no summary field.
  const unitWord = layout.kind === 'seating' ? 'seats' : 'berths';
  const groupWord = layout.kind === 'seating' ? 'rows' : layout.kind === 'compartment' ? 'cabins' : 'bays';
  const layoutSummary = `${layout.capacity} ${unitWord} · ${layout.sections.length} ${groupWord}`;

  // Compact mode gap counter
  let skippedGapCount = 0;

  return (
    <figure className="coach-diagram">
      <figcaption className="coach-diagram-head">
        <HeadingTag>
          {title || `Coach ${coachDisplay} · ${layout.family} ${layout.travelClass}`}
        </HeadingTag>
        <div className="coach-diagram-badges">
          <span className="badge badge--summary">{layoutSummary}</span>
          <span
            className={`badge ${
              layout.verification.status === 'verified'
                ? 'badge--verified'
                : 'badge--illustrative'
            }`}
          >
            {layout.verification.status === 'verified'
              ? 'Reference layout'
              : 'Illustrative layout'}
          </span>
        </div>
      </figcaption>

      <p className="coach-diagram-orient">{orientText}</p>

      <div
        className="coach-diagram-scroll"
        ref={scrollRef}
        tabIndex={-1}
        role="group"
        aria-label={`Coach ${coachDisplay} berth layout`}
        aria-describedby={selectable ? instructionsId : undefined}
      >
        <div className="coach-track" ref={trackRef}>
          {/* Start end fixtures */}
          {layout.ends?.start && (range === 'all' || sectionsToRender[0]?.hasMark) && (
            <div className="coach-end coach-end--start">
              {layout.ends.start.map((fixture, i) => (
                <span key={i} className="coach-fixture">
                  {fixture}
                </span>
              ))}
            </div>
          )}

          {/* Coach sections */}
          {sectionsToRender.map(({ section, berths, hasMark, idx }) => {
            if (range === 'marked' && !hasMark) {
              skippedGapCount++;
              const isLastOrNextMarked =
                idx === sectionsToRender.length - 1 || sectionsToRender[idx + 1]?.hasMark;
              if (isLastOrNextMarked && skippedGapCount > 0) {
                const count = skippedGapCount;
                skippedGapCount = 0;
                return (
                  <div key={`gap-${idx}`} className="coach-gap">
                    &hellip; {count} {layout.kind === 'seating' ? 'rows' : 'bays'} not shown
                  </div>
                );
              }
              return null;
            }
            skippedGapCount = 0;

            const gridClass = `coach-section-grid coach-section-grid--${layout.kind}`;

            return (
              <section
                key={section.id || idx}
                className="coach-section"
                data-section-index={section.index}
                aria-label={`${section.label}, berths ${berths[0]?.berthNo || ''} to ${
                  berths[berths.length - 1]?.berthNo || ''
                }`}
              >
                <div className="coach-section-header">
                  <h4 className="coach-section-label">{section.label}</h4>
                  <span className="coach-section-range">
                    {berths[0]?.berthNo}&ndash;{berths[berths.length - 1]?.berthNo}
                  </span>
                </div>

                <div className={gridClass}>
                  {layout.kind === 'tiered' && (
                    <div
                      className="aisle-row"
                      style={{
                        gridColumn: '1 / -1',
                        gridRow: `${SIDE_ROWS + 1}`,
                      }}
                      aria-hidden="true"
                    />
                  )}
                  {layout.kind === 'compartment' && (
                    <div
                      className="corridor-row"
                      style={{ gridColumn: '1 / -1', gridRow: '1' }}
                      aria-hidden="true"
                    />
                  )}
                  {layout.kind === 'seating' && (
                    <div
                      className="aisle-row"
                      style={{
                        gridColumn: '1',
                        gridRow: `${aisleRow(layout.across)}`,
                      }}
                      aria-hidden="true"
                    />
                  )}

                  {/* Empty structural slots: a whole missing stack (no level)
                      is hatched across every main level, so the bay keeps the
                      shared row and column template. */}
                  {section.emptySlots?.map((slot, sIdx) => {
                    const gridRow =
                      typeof slot.level === 'number'
                        ? `${SIDE_ROWS + 1 + (layout.mainLevels - slot.level)}`
                        : `${SIDE_ROWS + 2} / span ${layout.mainLevels}`;
                    return (
                      <span
                        key={`empty-${sIdx}`}
                        className="berth-slot-empty"
                        style={{ gridColumn: `${slot.stack + 1}`, gridRow }}
                        aria-hidden="true"
                      />
                    );
                  })}
                  {section.emptySeats?.map((seat, sIdx) => (
                    <span
                      key={`empty-seat-${sIdx}`}
                      className="berth-slot-empty"
                      style={{
                        gridColumn: '1',
                        gridRow: `${seatRow(layout.across, seat.across)}`,
                      }}
                      aria-hidden="true"
                    />
                  ))}

                  {/* Berths */}
                  {berths.map(renderCell)}
                </div>

                {section.markerAfter === 'table' && (
                  <div className="section-marker-table" aria-hidden="true">
                    <span>Table</span>
                  </div>
                )}
              </section>
            );
          })}

          {/* End fixtures */}
          {layout.ends?.end &&
            (range === 'all' || sectionsToRender[sectionsToRender.length - 1]?.hasMark) && (
              <div className="coach-end coach-end--end">
                {layout.ends.end.map((fixture, i) => (
                  <span key={i} className="coach-fixture">
                    {fixture}
                  </span>
                ))}
              </div>
            )}

          {/* Connectors overlay */}
          <ExchangeConnectors
            exchanges={exchanges}
            exchangeStyle={exchangeStyle}
            cellRefs={cellRefs.current}
            trackRef={trackRef}
          />
        </div>
      </div>

      {selectable && (
        <p className="visually-hidden" id={instructionsId}>
          Use arrow keys to move between berths in number order. Press Enter to see details.
        </p>
      )}

      {selectable && (
        <p className="coach-diagram-detail" id={detailId} aria-live="polite">
          {detailText || 'Select a berth to see details.'}
        </p>
      )}

      {showLegend && (
        <DiagramLegend
          presentKinds={presentKinds}
          hasHighlight={hasHighlight}
          selectable={selectable}
        />
      )}

      {showLayoutInfo && (
        <details className="coach-layout-info">
          <summary>Coach layout details &amp; sources</summary>
          <div className="layout-info-content">
            <p>
              <strong>Numbering rule:</strong> {layout.numbering?.text}
            </p>
            {layout.verification?.notes?.length > 0 && (
              <ul className="layout-notes">
                {layout.verification.notes.map((note, i) => (
                  <li key={i}>{note}</li>
                ))}
              </ul>
            )}
            {layout.verification?.sources?.length > 0 && (
              <div className="layout-sources">
                <strong>Sources:</strong>
                <ul>
                  {layout.verification.sources.map((src, i) => (
                    <li key={i}>
                      <a href={src.url} target="_blank" rel="noreferrer">
                        {src.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </details>
      )}
    </figure>
  );
}

