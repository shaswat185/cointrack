import { describe, expect, it } from 'vitest';
import { buildScale, downsample, linePath } from './chart';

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
