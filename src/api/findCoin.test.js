import { describe, expect, it } from 'vitest';
import { fakeClient } from '../test/fakeApi';
import { findCoin } from './findCoin';
import { marketsQuery } from './queries';

describe('findCoin', () => {
  it('finds a coin among loaded lists without a request', async () => {
    const { client, fetchFn } = fakeClient();
    const query = marketsQuery({ currency: 'inr' });
    await client.get(query.path, query.params, query.options);
    expect(findCoin(client, 'bitcoin', 'inr').coin.current_price).toBe(5000);
    expect(findCoin(client, 'bitcoin', 'usd')).toBeNull();
    expect(findCoin(client, 'missing', 'inr')).toBeNull();
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });
});
