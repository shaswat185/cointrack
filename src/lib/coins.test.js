import { describe, expect, it } from 'vitest';
import { filterCoins, sortCoins } from './coins';

const coins = [
  { id: 'bitcoin', name: 'Bitcoin', symbol: 'btc', current_price: 100, market_cap_rank: 1 },
  { id: 'bitcoin-cash', name: 'Bitcoin Cash', symbol: 'bch', current_price: 5, market_cap_rank: 2 },
  { id: 'newcoin', name: 'New', symbol: 'new', current_price: null, market_cap_rank: null },
];

describe('filterCoins', () => {
  it('matches names containing spaces, ignoring case and padding', () => {
    expect(filterCoins(coins, '  Bitcoin Cash ').map((c) => c.id)).toEqual(['bitcoin-cash']);
  });
  it('matches symbols', () => {
    expect(filterCoins(coins, 'BTC').map((c) => c.id)).toEqual(['bitcoin']);
  });
  it('returns everything for a blank query', () => {
    expect(filterCoins(coins, '   ')).toHaveLength(3);
  });
});

describe('sortCoins', () => {
  const ids = (key, dir) => sortCoins(coins, { key, dir }).map((c) => c.id);
  it('sorts numbers both ways with missing values last', () => {
    expect(ids('current_price', 'asc')).toEqual(['bitcoin-cash', 'bitcoin', 'newcoin']);
    expect(ids('current_price', 'desc')).toEqual(['bitcoin', 'bitcoin-cash', 'newcoin']);
  });
  it('sorts text', () => {
    expect(ids('name', 'desc')).toEqual(['newcoin', 'bitcoin-cash', 'bitcoin']);
  });
  it('does not mutate the input', () => {
    sortCoins(coins, { key: 'current_price', dir: 'asc' });
    expect(coins[0].id).toBe('bitcoin');
  });
});
