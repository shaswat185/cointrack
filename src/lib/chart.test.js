import { describe, expect, it } from 'vitest';
import { buildScale, downsample, hourlySeries, lastDays, linePath } from './chart';

describe('downsample', () => {
  const series = Array.from({ length: 1000 }, (_, i) => [i, i === 500 ? 9999 : i % 10]);
  it('limits points while keeping ends and spikes', () => {
    const out = downsample(series, 100);
    expect(out.length).toBeLessThanOrEqual(100);
    expect(out[0]).toEqual(series[0]);
    expect(out.at(-1)).toEqual(series.at(-1));
    expect(out.some(([, v]) => v === 9999)).toBe(true);
  });
  it('keeps points in time order', () => {
    const times = downsample(series, 100).map(([t]) => t);
    expect(times).toEqual([...times].sort((a, b) => a - b));
  });
  it('returns short series unchanged', () => {
    expect(downsample([[1, 2]], 100)).toEqual([[1, 2]]);
  });
});

describe('scale and path', () => {
  it('maps min to the bottom and max to the top', () => {
    const scale = buildScale([10, 20, 30], 100, 50);
    expect(scale.x(0)).toBe(0);
    expect(scale.x(2)).toBe(100);
    expect(scale.y(10)).toBe(50);
    expect(scale.y(30)).toBe(0);
  });
  it('draws a flat series in the middle without NaN', () => {
    expect(linePath([5, 5], 10, 10)).toBe('M0.00,5.00L10.00,5.00');
  });
  it('returns an empty path when there is nothing to draw', () => {
    expect(linePath([], 10, 10)).toBe('');
    expect(linePath([1], 10, 10)).toBe('');
  });
});

describe('series from data already loaded', () => {
  const HOUR = 3_600_000;
  it('timestamps hourly prices and pins the end to the current price', () => {
    // The sparkline may be quoted in another currency; only its shape is trusted.
    expect(hourlySeries([1, 2, 4], 10 * HOUR, 400)).toEqual([[8 * HOUR, 100], [9 * HOUR, 200], [10 * HOUR, 400]]);
    expect(hourlySeries([], 10 * HOUR, 400)).toEqual([]);
    expect(hourlySeries([1, 2], HOUR, undefined)).toEqual([[0, 1], [HOUR, 2]]);
  });
  it('slices the trailing window', () => {
    const series = [0, 1, 2, 3].map((d) => [d * 24 * HOUR, d]);
    expect(lastDays(series, 1).map(([, v]) => v)).toEqual([2, 3]);
    expect(lastDays(series, 30)).toHaveLength(4);
    expect(lastDays([], 30)).toEqual([]);
  });
});
