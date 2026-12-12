import { describe, expect, it, vi } from 'vitest';
import { createClient } from './client';
import { createBinanceSource } from './binance';
import { createMarketClient } from './marketClient';
import { chartQuery, marketsQuery } from './queries';

const MINUTE = 60_000;
const markets = [
  { id: 'bitcoin', symbol: 'btc', current_price: 1000 },
  { id: 'ethereum', symbol: 'eth', current_price: 500 },
  { id: 'only-gecko', symbol: 'onl', current_price: 7 },
];
const rates = { rates: { usd: { value: 2 }, inr: { value: 200 } } }; // 1 USD = 100 INR

const reply = (body, status = 200) => ({
  ok: status === 200,
  status,
  headers: new Headers(),
  json: async () => body,
});

function setup({ liveWait } = {}) {
  const clock = { time: 1_000_000 };
  const now = () => clock.time;
  const state = {
    geckoStatus: 200,
    binanceStatus: 200,
    binanceHangs: false,
    ticker: [
      { symbol: 'BTCUSDT', price: '10.2' }, // ₹1020
      { symbol: 'ETHUSDT', price: '90' }, // ₹9000: another coin sharing the symbol
    ],
    klines: [
      [1000, '0', '0', '0', '9.8'],
      [2000, '0', '0', '0', '10.1'],
    ],
  };
  const gecko = vi.fn(async (url) => {
    const { pathname } = new URL(url);
    if (state.geckoStatus !== 200) return reply(null, state.geckoStatus);
    if (pathname === '/coins/markets') return reply(markets);
    if (pathname === '/exchange_rates') return reply(rates);
    return reply({ prices: [[1, 1]] });
  });
  const binance = vi.fn((url) => {
    if (state.binanceHangs) return new Promise(() => {});
    if (state.binanceStatus !== 200) return Promise.resolve(reply(null, state.binanceStatus));
    return Promise.resolve(reply(new URL(url).pathname === '/ticker/price' ? state.ticker : state.klines));
  });
  const make = (baseUrl, fetchFn) => createClient({ baseUrl, fetchFn, now, sleep: async () => {} });
  const source = createBinanceSource(make('https://binance.test', binance), { now });
  const client = createMarketClient(make('https://gecko.test', gecko), source, {
    now,
    liveWait,
  });
  const paths = (fn) => fn.mock.calls.map(([url]) => new URL(url).pathname);
  return { client, state, clock, gecko, binance, paths };
}

const load = (client, query, extra) => client.get(query.path, query.params, { ...query.options, ...extra });
const prices = (result) => result.data.map((c) => Number(c.current_price.toFixed(6)));

describe('live prices', () => {
  it('overlays Binance prices in the chosen currency', async () => {
    const { client } = setup();
    const result = await load(client, marketsQuery({ currency: 'inr' }));
    // Ethereum is too far from CoinGecko to be the same coin; only-gecko is not listed.
    expect(prices(result)).toEqual([1020, 500, 7]);
    expect(result.liveAt).toBe(1_000_000);
  });

  it('needs no exchange rate for USD', async () => {
    const { client, state, gecko, paths } = setup();
    state.ticker = [{ symbol: 'BTCUSDT', price: '1001' }];
    expect(prices(await load(client, marketsQuery({ currency: 'usd' })))[0]).toBe(1001);
    expect(paths(gecko)).toEqual(['/coins/markets']);
  });

  it('refreshes prices from Binance while the CoinGecko list stays cached', async () => {
    const { client, state, clock, gecko, paths } = setup();
    const query = marketsQuery({ currency: 'inr' });
    await load(client, query);
    clock.time += 4 * MINUTE;
    state.ticker = [{ symbol: 'BTCUSDT', price: '10.3' }];
    const result = await load(client, query);
    expect(prices(result)[0]).toBe(1030);
    expect(result.updatedAt).toBe(1_000_000);
    expect(result.liveAt).toBe(1_000_000 + 4 * MINUTE);
    expect(paths(gecko).filter((p) => p === '/coins/markets')).toHaveLength(1);
  });

  it('keeps live prices when CoinGecko is rate limiting', async () => {
    const { client, state, clock } = setup();
    const query = marketsQuery({ currency: 'inr' });
    await load(client, query);
    clock.time += 6 * MINUTE;
    state.geckoStatus = 429;
    const result = await load(client, query);
    expect(result.stale).toBe(true);
    expect(prices(result)[0]).toBe(1020);
  });

  it('shows CoinGecko prices when Binance fails', async () => {
    const { client, state } = setup();
    state.binanceStatus = 500;
    const result = await load(client, marketsQuery({ currency: 'inr' }));
    expect(prices(result)).toEqual([1000, 500, 7]);
    expect(result.liveAt).toBeUndefined();
  });

  it('does not wait for a slow Binance', async () => {
    const { client, state } = setup({ liveWait: 5 });
    state.binanceHangs = true;
    expect(prices(await load(client, marketsQuery({ currency: 'inr' })))).toEqual([1000, 500, 7]);
  });

  it('honours an abort that arrives while waiting for Binance', async () => {
    const { client, state } = setup({ liveWait: 30 });
    state.binanceHangs = true;
    const controller = new AbortController();
    const pending = load(client, marketsQuery({ currency: 'inr' }), { signal: controller.signal });
    setTimeout(() => controller.abort(), 5);
    await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
  });

  it('gives cached rows the same live price, but not an old one', async () => {
    const { client, clock } = setup();
    const query = marketsQuery({ currency: 'inr' });
    await load(client, query);
    expect(client.cached(query.path)[0].data[0].current_price).toBeCloseTo(1020);
    expect(client.peek(query.path, query.params).data[0].current_price).toBeCloseTo(1020);
    clock.time += 3 * MINUTE;
    expect(client.peek(query.path, query.params).data[0].current_price).toBeCloseTo(1000);
  });
});

describe('chart fallback', () => {
  const chart = chartQuery('bitcoin', 'inr', 365);

  it('uses CoinGecko while it answers', async () => {
    const { client, binance } = setup();
    expect((await load(client, chart)).data.prices).toEqual([[1, 1]]);
    expect(binance).not.toHaveBeenCalled();
  });

  it('draws from Binance candles when CoinGecko is rate limiting', async () => {
    const { client, state } = setup();
    await load(client, marketsQuery({ currency: 'inr' }));
    state.geckoStatus = 429;
    const { data } = await load(client, chart);
    expect(data.source).toBe('binance');
    expect(data.prices).toEqual([
      [1000, expect.closeTo(980)],
      [2000, expect.closeTo(1010)],
    ]);
  });

  it('reports the CoinGecko error if Binance cannot help', async () => {
    const { client, state } = setup();
    await load(client, marketsQuery({ currency: 'inr' }));
    state.geckoStatus = 429;
    state.binanceStatus = 400;
    await expect(load(client, chart)).rejects.toMatchObject({ status: 429 });
  });

  it('rejects candles that belong to a different coin with the same symbol', async () => {
    const { client, state } = setup();
    await load(client, marketsQuery({ currency: 'inr' }));
    state.geckoStatus = 429;
    state.klines = [[1000, '0', '0', '0', '90']];
    await expect(load(client, chart)).rejects.toMatchObject({ status: 429 });
  });
});
