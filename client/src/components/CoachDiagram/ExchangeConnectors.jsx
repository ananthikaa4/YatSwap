import { useEffect, useState } from 'react';

/* Where along its curve each label pill sits. Off-centre on purpose: the two
   halves of a two-way swap are mirror images, so the same parameter puts one
   label high on its curve and the other low on its own, which separates them
   without having to special-case the pairing. */
const LABEL_T = 0.34;

/** A point on a quadratic bezier at parameter t. */
function quadPoint(p0, c, p1, t) {
  const u = 1 - t;
  return {
    x: u * u * p0.x + 2 * u * t * c.x + t * t * p1.x,
    y: u * u * p0.y + 2 * u * t * c.y + t * t * p1.y,
  };
}

/**
 * Walk from a cell's centre towards (tx, ty) until the cell's own box is
 * cleared, and return that point. `rect` is the cell; the result is in the
 * same track-relative space as cx/cy.
 */
function edgePoint(cx, cy, rect, tx, ty) {
  const dx = tx - cx;
  const dy = ty - cy;
  const len = Math.hypot(dx, dy);
  if (!len) return { x: cx, y: cy };

  const ux = dx / len;
  const uy = dy / len;
  // Distance from the centre to the box edge along (ux, uy), plus 1px so the
  // stroke sits just outside the border rather than on it.
  const halfW = rect.width / 2;
  const halfH = rect.height / 2;
  const tX = Math.abs(ux) > 1e-6 ? halfW / Math.abs(ux) : Infinity;
  const tY = Math.abs(uy) > 1e-6 ? halfH / Math.abs(uy) : Infinity;
  const reach = Math.min(Math.min(tX, tY) + 1, len);

  return { x: cx + ux * reach, y: cy + uy * reach };
}

export default function ExchangeConnectors({
  exchanges = [],
  exchangeStyle = 'proposed',
  cellRefs,
  trackRef,
}) {
  const [paths, setPaths] = useState([]);

  useEffect(() => {
    if (!trackRef.current || !cellRefs || exchanges.length === 0) {
      setPaths([]);
      return;
    }
    if (exchangeStyle === 'declined' || !['proposed', 'accepted', 'completed'].includes(exchangeStyle)) {
      setPaths([]);
      return;
    }

    const updatePaths = () => {
      const track = trackRef.current;
      if (!track) return;
      const trackRect = track.getBoundingClientRect();

      /* getBoundingClientRect() folds CSS `zoom` into what it reports, but the
         <svg> these coordinates are handed to lives inside the same zoomed
         subtree, so its user space is in unzoomed px. Measuring in one space
         and drawing in the other would draw every connector short of its
         berth (by 15% under the app's --ui-scale). Divide the measurements
         back out; the factor is 1 whenever nothing is zoomed.
         currentCSSZoom is the precise answer where it exists; the rect/offset
         ratio is the same number derived by hand for older engines. */
      const zoom =
        track.currentCSSZoom ||
        (track.offsetWidth > 0 ? trackRect.width / track.offsetWidth : 1) ||
        1;

      /** An element's box in track-relative, unzoomed px - the SVG's space. */
      const localRect = (el) => {
        const r = el.getBoundingClientRect();
        return {
          left: (r.left - trackRect.left) / zoom,
          top: (r.top - trackRect.top) / zoom,
          right: (r.right - trackRect.left) / zoom,
          width: r.width / zoom,
          height: r.height / zoom,
        };
      };
      const trackW = trackRect.width / zoom;

      const newPaths = [];

      exchanges.forEach((ex) => {
        const fromEl = cellRefs.get(ex.from);
        const toEl = cellRefs.get(ex.to);
        if (!fromEl || !toEl) return;

        const fromRect = localRect(fromEl);
        const toRect = localRect(toEl);

        const x1 = fromRect.left + fromRect.width / 2;
        const y1 = fromRect.top + fromRect.height / 2;
        const x2 = toRect.left + toRect.width / 2;
        const y2 = toRect.top + toRect.height / 2;

        const cellW = Math.max(fromRect.width, toRect.width);
        const cellH = Math.max(fromRect.height, toRect.height);

        // Fan several exchanges apart so two of them never share one line.
        // The fan is vertical: pushing them sideways instead would walk the
        // outer ones into the neighbouring bay.
        const n = Math.max(1, ex.participant || 1);
        const fan = 15 * Math.floor(n / 2) * (n % 2 === 0 ? 1 : -1);

        // A quadratic curve only reaches half way to its control point, so to
        // put the apex `clear` away from the cells the control point has to go
        // twice as far.
        let mx;
        let my;
        if (Math.abs(x2 - x1) < cellW * 0.75) {
          // Both berths sit in the same column - the common case inside one
          // bay. Lifting the curve here would run it straight down over the
          // berth numbers, so bow it out sideways instead and let the label
          // land beside the bay. Bow away from the bay's centre, so a
          // left-column pair never arcs across the right column.
          const midX = (x1 + x2) / 2;
          const section = fromEl.closest('.coach-section');
          const sectionRect = section ? localRect(section) : null;
          const sideSign = sectionRect
            ? (x1 <= sectionRect.left + sectionRect.width / 2 ? -1 : 1)
            : 1;

          let apex = midX + sideSign * (cellW / 2 + 16);
          if (sectionRect) {
            // Stay in the gutter between bays: never bow far enough to reach
            // the next bay's berths.
            apex = Math.min(Math.max(apex, sectionRect.left - 12), sectionRect.right + 12);
          }
          // And stay inside the SVG, which is clipped to the track.
          apex = Math.min(Math.max(apex, 12), Math.max(trackW - 12, 12));

          mx = 2 * apex - midX;
          my = (y1 + y2) / 2 + fan;
        } else {
          // Different bays: arc over the top, clear of the row.
          const lift = cellH / 2 + 14 + Math.abs(fan);
          mx = (x1 + x2) / 2;
          my = (y1 + y2) / 2 - 2 * lift;
        }

        // Start and end on the cells' edges, not their centres, so the line
        // and its arrowhead touch the berth's border instead of being drawn
        // across the berth number.
        const start = edgePoint(x1, y1, fromRect, mx, my);
        const end = edgePoint(x2, y2, toRect, mx, my);

        const d = `M ${start.x} ${start.y} Q ${mx} ${my} ${end.x} ${end.y}`;

        const label = quadPoint(start, { x: mx, y: my }, end, LABEL_T);

        newPaths.push({
          id: `${ex.from}-${ex.to}-${ex.participant || 1}`,
          d,
          label: ex.label,
          lx: label.x,
          ly: label.y,
        });
      });

      setPaths(newPaths);
    };

    updatePaths();

    let ro;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => updatePaths());
      ro.observe(trackRef.current);
    } else {
      window.addEventListener('resize', updatePaths);
    }

    return () => {
      if (ro) ro.disconnect();
      else window.removeEventListener('resize', updatePaths);
    };
  }, [exchanges, exchangeStyle, cellRefs, trackRef]);

  if (paths.length === 0) return null;

  const isCompleted = exchangeStyle === 'completed';
  const isAccepted = exchangeStyle === 'accepted';
  const strokeColor = isCompleted ? 'var(--c-success)' : 'var(--c-navy)';
  const strokeDash = exchangeStyle === 'proposed' ? '4 4' : 'none';

  return (
    <svg className="exchange-layer" aria-hidden="true">
      <defs>
        <marker
          id={`arrow-${exchangeStyle}`}
          viewBox="0 0 10 10"
          refX="6"
          refY="5"
          markerWidth="6"
          markerHeight="6"
          orient="auto-start-reverse"
        >
          <path d="M 0 1 L 9 5 L 0 9 z" fill={strokeColor} />
        </marker>
      </defs>

      {paths.map((p) => (
        <g key={p.id}>
          <path
            d={p.d}
            fill="none"
            stroke={strokeColor}
            strokeWidth="2"
            strokeDasharray={strokeDash}
            markerEnd={`url(#arrow-${exchangeStyle})`}
          />
          {p.label && (
            <g transform={`translate(${p.lx}, ${p.ly})`}>
              <rect
                x="-10"
                y="-7.5"
                width="20"
                height="15"
                rx="7.5"
                fill="var(--c-surface)"
                stroke={strokeColor}
                strokeWidth="1"
              />
              <text
                x="0"
                y="3"
                textAnchor="middle"
                fontSize="9"
                fontWeight="700"
                fill={strokeColor}
              >
                {p.label}
              </text>
            </g>
          )}
        </g>
      ))}
    </svg>
  );
}

