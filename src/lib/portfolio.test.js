import { describe, expect, it } from 'vitest';
import { summarizePortfolio, validateHolding } from './portfolio';

describe('validateHolding', () => {
  it('accepts a positive quantity and non-negative price', () => {
    expect(validateHolding({ coinId: 'bitcoin', quantity: '0.5', buyPrice: '0' })).toEqual({});
  });
  it('reports each invalid field', () => {
    const errors = validateHolding({ coinId: '', quantity: '-1', buyPrice: 'abc' });
    expect(Object.keys(errors).sort()).toEqual(['buyPrice', 'coinId', 'quantity']);
  });
  it('rejects blank values', () => {
    const errors = validateHolding({ coinId: 'b', quantity: ' ', buyPrice: '' });
    expect(Object.keys(errors).sort()).toEqual(['buyPrice', 'quantity']);
  });
});

describe('summarizePortfolio', () => {
  const holdings = [
    { id: '1', coinId: 'bitcoin', quantity: 2, buyPrice: 100, currency: 'usd' },
    { id: '2', coinId: 'ethereum', quantity: 1, buyPrice: 1000, currency: 'inr' },
  ];
  const prices = { bitcoin: 150, ethereum: 20 };
  const rates = { usd: { value: 1 }, inr: { value: 100 } };

  it('converts cost into the display currency and computes profit', () => {
    const { rows, totals } = summarizePortfolio(holdings, prices, 'usd', rates);
    expect(rows[0]).toMatchObject({ value: 300, cost: 200, profit: 100, profitPercent: 50 });
    expect(rows[1]).toMatchObject({ value: 20, cost: 10, profit: 10 });
    expect(totals).toMatchObject({ value: 320, cost: 210, profit: 110 });
  });
  it('excludes unpriced holdings from totals and flags them', () => {
    const { rows, totals } = summarizePortfolio(holdings, { bitcoin: 150 }, 'usd', rates);
    expect(rows[1].value).toBeNull();
    expect(totals).toMatchObject({ value: 300, cost: 200, incomplete: true });
  });
  it('does not guess when an exchange rate is missing', () => {
    const { rows } = summarizePortfolio(holdings, prices, 'usd', undefined);
    expect(rows[0].value).toBe(300);
    expect(rows[1].cost).toBeNull();
  });
  it('has a null percentage for zero cost', () => {
    const { totals } = summarizePortfolio([{ ...holdings[0], buyPrice: 0 }], prices, 'usd', rates);
    expect(totals.profitPercent).toBeNull();
  });
});
