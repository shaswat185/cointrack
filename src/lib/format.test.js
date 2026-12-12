import { describe, expect, it } from 'vitest';
import { formatCompact, formatMoney, formatNumber, formatPercent, formatQuantity } from './format';

describe('formatMoney', () => {
  it('formats rupees with Indian grouping', () => {
    expect(formatMoney(1234567.5, 'inr')).toBe('₹12,34,567.50');
  });
  it('formats dollars', () => {
    expect(formatMoney(1234.5, 'usd')).toBe('$1,234.50');
  });
  it('keeps significant digits for tiny prices instead of showing zero', () => {
    expect(formatMoney(0.00081234, 'usd')).toBe('$0.0008123');
  });
  it('shows a dash for missing or non-finite values', () => {
    for (const v of [null, undefined, NaN, Infinity]) expect(formatMoney(v, 'inr')).toBe('—');
  });
  it('formats zero', () => {
    expect(formatMoney(0, 'usd')).toBe('$0.00');
  });
});

describe('other formatters', () => {
  it('compacts large money values', () => {
    expect(formatCompact(1_500_000_000, 'usd')).toBe('$1.5B');
    expect(formatCompact(null, 'usd')).toBe('—');
  });
  it('signs percentages', () => {
    expect(formatPercent(2.345)).toBe('+2.35%');
    expect(formatPercent(-1)).toBe('-1.00%');
    expect(formatPercent(0)).toBe('0.00%');
    expect(formatPercent(undefined)).toBe('—');
  });
  it('formats plain numbers', () => {
    expect(formatNumber(21000000, 'usd')).toBe('21,000,000');
    // Trillions would break across lines on a phone.
    expect(formatNumber(589e12, 'usd')).toBe('589T');
    expect(formatNumber(null, 'usd')).toBe('—');
  });
});

describe('formatQuantity', () => {
  it('groups large holdings and keeps small fractions', () => {
    expect(formatQuantity(125000000000, 'usd')).toBe('125,000,000,000');
    expect(formatQuantity(0.00000001, 'usd')).toBe('0.00000001');
    expect(formatQuantity(1.5, 'inr')).toBe('1.5');
    expect(formatQuantity(undefined, 'inr')).toBe('—');
  });
});
