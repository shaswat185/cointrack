// Keeps the min and max of each bucket so that spikes survive downsampling.
export function downsample(series, limit) {
  if (series.length <= limit) return series;
  const inner = series.slice(1, -1);
  const buckets = Math.max(1, Math.floor((limit - 2) / 2));
  const size = inner.length / buckets;
  const out = [series[0]];
  for (let i = 0; i < buckets; i += 1) {
    const bucket = inner.slice(Math.floor(i * size), Math.floor((i + 1) * size));
    if (!bucket.length) continue;
    let low = bucket[0];
    let high = bucket[0];
    for (const point of bucket) {
      if (point[1] < low[1]) low = point;
      if (point[1] > high[1]) high = point;
    }
    if (low === high) out.push(low);
    else out.push(...(low[0] < high[0] ? [low, high] : [high, low]));
  }
  out.push(series[series.length - 1]);
  return out;
}

export function buildScale(values, width, height) {
  let min = Infinity;
  let max = -Infinity;
  for (const v of values) {
    if (v < min) min = v;
    if (v > max) max = v;
  }
  const span = max - min;
  return {
    min,
    max,
    x: (index) => (index / Math.max(values.length - 1, 1)) * width,
    y: (value) => (span ? height - ((value - min) / span) * height : height / 2),
  };
}

export function linePath(values, width, height) {
  if (values.length < 2) return '';
  const scale = buildScale(values, width, height);
  return values
    .map((v, i) => `${i ? 'L' : 'M'}${scale.x(i).toFixed(2)},${scale.y(v).toFixed(2)}`)
    .join('');
}

const HOUR = 3_600_000;

/** Turns a sparkline into [time, price] pairs ending at `end`, scaled to the current price. */
export function hourlySeries(prices, end, current) {
  const last = prices[prices.length - 1];
  const factor = current && last ? current / last : 1;
  return prices.map((price, i) => [end - (prices.length - 1 - i) * HOUR, price * factor]);
}

export function lastDays(series, days) {
  if (!series.length) return series;
  const from = series[series.length - 1][0] - days * 24 * HOUR;
  return series.filter(([time]) => time >= from);
}
