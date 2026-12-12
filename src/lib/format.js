const LOCALES = { inr: 'en-IN', usd: 'en-US', eur: 'en-IE' };
const DASH = '—';
const cache = new Map();

// Intl formatters are expensive to construct and tables format hundreds of values.
function formatter(currency, options) {
  const key = currency + JSON.stringify(options);
  if (!cache.has(key)) cache.set(key, new Intl.NumberFormat(LOCALES[currency] ?? 'en-US', options));
  return cache.get(key);
}

const isNumber = (value) => typeof value === 'number' && Number.isFinite(value);

export function formatMoney(value, currency) {
  if (!isNumber(value)) return DASH;
  const tiny = value !== 0 && Math.abs(value) < 1;
  return formatter(currency, {
    style: 'currency',
    currency: currency.toUpperCase(),
    ...(tiny ? { maximumSignificantDigits: 4 } : { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
  }).format(value);
}

export function formatCompact(value, currency) {
  if (!isNumber(value)) return DASH;
  return formatter(currency, {
    style: 'currency',
    currency: currency.toUpperCase(),
    notation: 'compact',
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatNumber(value, currency) {
  if (!isNumber(value)) return DASH;
  const huge = Math.abs(value) >= 1e11;
  return formatter(currency, huge ? { notation: 'compact', maximumFractionDigits: 2 } : { maximumFractionDigits: 0 }).format(value);
}

export function formatPercent(value) {
  if (!isNumber(value)) return DASH;
  return `${value > 0 ? '+' : ''}${value.toFixed(2)}%`;
}

export const tone = (value) => (value > 0 ? 'up' : value < 0 ? 'down' : '');

export function formatQuantity(value, currency) {
  if (!isNumber(value)) return DASH;
  return formatter(currency, { maximumFractionDigits: 8 }).format(value);
}
