import { describe, expect, it } from 'vitest';
import { agrees, applyLivePrices } from './livePrices';

const coins = [
  { id: 'bitcoin', symbol: 'btc', current_price: 1000 },
  { id: 'other', symbol: 'eth', current_price: 5 },
];

describe('applyLivePrices', () => {
  it('converts and marks the coins whose price agrees', () => {
    const result = applyLivePrices(coins, new Map([['BTC', 10.1], ['ETH', 30]]), 100);
    expect(result[0]).toMatchObject({ current_price: expect.closeTo(1010), live: true });
    expect(result[1]).toBe(coins[1]);
  });

  it('returns the same list when nothing changes', () => {
    expect(applyLivePrices(coins, new Map(), 100)).toBe(coins);
  });

  it('never matches a missing or zero reference', () => {
    expect(agrees(NaN, 10, 0.05)).toBe(false);
    expect(agrees(10, 0, 0.05)).toBe(false);
  });
});
