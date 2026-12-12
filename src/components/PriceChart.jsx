import { useMemo, useState } from 'react';
import { buildScale, downsample, linePath } from '../lib/chart';
import { formatMoney } from '../lib/format';

const WIDTH = 600;
const HEIGHT = 220;

const dateTime = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' });

/** Single-series line chart with crosshair; works with pointer, touch and arrow keys. */
export function PriceChart({ prices, currency, label }) {
  const points = useMemo(() => downsample(prices, 300), [prices]);
  const values = useMemo(() => points.map(([, v]) => v), [points]);
  const [active, setActive] = useState(null);

  if (points.length < 2) return <p className="state">No chart data available.</p>;

  const scale = buildScale(values, WIDTH, HEIGHT);
  const path = linePath(values, WIDTH, HEIGHT);
  const index = active === null ? null : Math.min(active, points.length - 1);
  const [time, value] = points[index ?? points.length - 1];

  const onPointer = (event) => {
    const box = event.currentTarget.getBoundingClientRect();
    if (!box.width) return;
    const ratio = Math.min(1, Math.max(0, (event.clientX - box.left) / box.width));
    setActive(Math.round(ratio * (points.length - 1)));
  };

  const onKeyDown = (event) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!step) return;
    event.preventDefault();
    setActive((i) => Math.min(points.length - 1, Math.max(0, (i ?? points.length - 1) + step)));
  };

  return (
    <figure className="chart">
      <figcaption role="status" aria-label="Selected point">
        <strong>{formatMoney(value, currency)}</strong>
        <span className="muted">{dateTime.format(time)}</span>
      </figcaption>
      <div className="chart-plot">
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          preserveAspectRatio="none"
          role="img"
          aria-label={`${label} price chart. Use left and right arrows to read values.`}
          tabIndex={0}
          onPointerMove={onPointer}
          onPointerDown={onPointer}
          // A finger lifting is not "leaving": keep the reading so it can be read.
          onPointerLeave={(e) => e.pointerType !== 'touch' && setActive(null)}
          onKeyDown={onKeyDown}
          onBlur={() => setActive(null)}
        >
          <line className="grid" x1="0" x2={WIDTH} y1="0" y2="0" />
          <line className="grid" x1="0" x2={WIDTH} y1={HEIGHT / 2} y2={HEIGHT / 2} />
          <line className="grid" x1="0" x2={WIDTH} y1={HEIGHT} y2={HEIGHT} />
          <path className="area" d={`${path}L${WIDTH},${HEIGHT}L0,${HEIGHT}Z`} />
          <path className="line" d={path} />
          {index !== null && (
            <line className="crosshair" x1={scale.x(index)} x2={scale.x(index)} y1="0" y2={HEIGHT} />
          )}
        </svg>
        {/* An HTML dot stays round although the SVG is stretched. */}
        {index !== null && (
          <span
            className="chart-dot"
            style={{ left: `${(scale.x(index) / WIDTH) * 100}%`, top: `${(scale.y(value) / HEIGHT) * 100}%` }}
          />
        )}
      </div>
      <p className="chart-range muted">
        <span>Low {formatMoney(scale.min, currency)}</span>
        <span>High {formatMoney(scale.max, currency)}</span>
      </p>
    </figure>
  );
}
