import { memo } from 'react';
import { downsample, linePath } from '../lib/chart';

export const Sparkline = memo(function Sparkline({ prices }) {
  if (!prices || prices.length < 2) return null;
  const values = downsample(prices.map((p, i) => [i, p]), 40).map(([, p]) => p);
  const direction = values[values.length - 1] >= values[0] ? 'up' : 'down';
  return (
    <svg className={`sparkline ${direction}`} viewBox="0 -2 120 40" width="120" height="40" aria-hidden="true">
      <path d={linePath(values, 120, 36)} />
    </svg>
  );
});
