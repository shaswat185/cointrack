import { describe, expect, it, vi } from 'vitest';
import { createBinanceSource } from './binance';
import { createClient } from './client';

function setup() {
  const clock = { time: 1_000_000 };
  const now = () => clock.time;
  const state = { status: 200 };
  const fetchFn = vi.fn(async (url) => ({
    ok: state.status === 200,
    status: state.status,
    headers: new Headers(),
    json: async () =>
      new URL(url).pathname === '/klines' ? [[1000, '1', '2', '0', '9.5']] : [{ symbol: 'BTCUSDT', price: '10' }],
  }));
  const source = createBinanceSource(createClient({ baseUrl: 'https://b.test', fetchFn, now, sleep: async () => {} }), {
    now,
  });
  return { source, state, clock, fetchFn };
}

describe('Binance source', () => {
  it('reads prices by symbol', async () => {
    const { source } = setup();
    const { bySymbol, at } = await source.prices();
    expect(bySymbol.get('BTC')).toBe(10);
    expect(at).toBe(1_000_000);
  });

  it('reads closing prices for a chart, hourly for short ranges', async () => {
    const { source, fetchFn } = setup();
    expect((await source.closes('btc', 7)).points).toEqual([[1000, 9.5]]);
    const url = new URL(fetchFn.mock.calls[0][0]);
    expect(Object.fromEntries(url.searchParams)).toEqual({ symbol: 'BTCUSDT', interval: '1h', limit: '168' });
  });

  it('stops calling for a while after a failure', async () => {
    const { source, state, clock, fetchFn } = setup();
    state.status = 500;
    await expect(source.prices()).rejects.toThrow();
    const calls = fetchFn.mock.calls.length;
    state.status = 200;
    await expect(source.prices()).rejects.toThrow(/paused/i);
    expect(fetchFn).toHaveBeenCalledTimes(calls);
    clock.time += 61_000;
    await expect(source.prices()).resolves.toBeDefined();
  });

  it('pauses too when only old data could be returned', async () => {
    const { source, state, clock, fetchFn } = setup();
    await source.prices();
    clock.time += 31_000;
    state.status = 500;
    await source.prices();
    const calls = fetchFn.mock.calls.length;
    await expect(source.prices()).rejects.toThrow(/paused/i);
    expect(fetchFn).toHaveBeenCalledTimes(calls);
  });

  it('does not pause for a coin that Binance does not list', async () => {
    const { source, state } = setup();
    state.status = 400;
    await expect(source.closes('nope', 30)).rejects.toThrow();
    state.status = 200;
    await expect(source.prices()).resolves.toBeDefined();
  });
});
