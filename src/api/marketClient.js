/**
 * One client for the UI over two sources: CoinGecko for names, ranks and history,
 * Binance for fresh prices and for charts when CoinGecko cannot serve them.
 */
import { agrees, applyLivePrices } from '../lib/livePrices';
import { findCoin } from './findCoin';
import { marketsQuery, ratesQuery } from './queries';

const PRICE_MAX_AGE = 2 * 60_000;
const LIVE_WAIT = 3_000;
const CHART_TOLERANCE = 0.1;

const MARKETS = marketsQuery({ currency: 'usd' }).path;
const CHART = /^\/coins\/([^/]+)\/market_chart$/;

function within(ms, promise) {
  let timer;
  const timeout = new Promise((resolve) => {
    timer = setTimeout(resolve, ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

export function createMarketClient(gecko, binance, { now = Date.now, liveWait = LIVE_WAIT } = {}) {
  let ticker = null; // { bySymbol, at }
  const factors = new Map([['usd', 1]]); // currency units per USDT

  async function factorFor(currency) {
    if (factors.get(currency) === 1) return 1;
    const { path, params, options } = ratesQuery();
    const { data } = await gecko.get(path, params, options);
    const factor = data.rates[currency].value / data.rates.usd.value;
    factors.set(currency, factor);
    return factor;
  }

  async function refreshTicker(currency) {
    const [prices] = await Promise.all([binance.prices(), factorFor(currency)]);
    ticker = prices;
  }

  function withLivePrices(entry, currency) {
    const factor = factors.get(currency);
    if (!entry || !factor || !ticker || now() - ticker.at >= PRICE_MAX_AGE) return entry;
    const data = applyLivePrices(entry.data, ticker.bySymbol, factor);
    // updatedAt stays CoinGecko's: the sparkline is dated from it.
    return data === entry.data ? entry : { ...entry, data, liveAt: ticker.at };
  }

  async function markets(path, params, options) {
    const currency = params.vs_currency;
    // Started alongside CoinGecko. A failure only means no live prices this time.
    const live = refreshTicker(currency).catch(() => {});
    const result = await gecko.get(path, params, options);
    await within(liveWait, live);
    options?.signal?.throwIfAborted();
    return withLivePrices(result, currency);
  }

  async function binanceChart(coinId, { vs_currency: currency, days }) {
    const known = findCoin(gecko, coinId, currency);
    if (!known) return null;
    const [{ points, updatedAt }, factor] = await Promise.all([
      binance.closes(known.coin.symbol, days),
      factorFor(currency),
    ]);
    // Older candles are converted at today's rate, so the chart says where it came from.
    const prices = points.map(([time, close]) => [time, close * factor]);
    if (!prices.length || !agrees(prices.at(-1)[1], known.coin.current_price, CHART_TOLERANCE)) return null;
    return { data: { prices, source: 'binance' }, updatedAt, stale: false };
  }

  async function chart(coinId, path, params, options) {
    try {
      return await gecko.get(path, params, options);
    } catch (error) {
      if (error.name === 'AbortError') throw error;
      const fallback = await binanceChart(coinId, params).catch(() => null);
      options?.signal?.throwIfAborted();
      if (fallback) return fallback;
      throw error;
    }
  }

  return {
    key: (path, params) => gecko.key(path, params),

    get(path, params, options) {
      if (path === MARKETS) return markets(path, params, options);
      const coinId = CHART.exec(path)?.[1];
      return coinId
        ? chart(decodeURIComponent(coinId), path, params, options)
        : gecko.get(path, params, options);
    },

    peek(path, params) {
      const entry = gecko.peek(path, params);
      return path === MARKETS ? withLivePrices(entry, params.vs_currency) : entry;
    },

    cached(path) {
      const entries = gecko.cached(path);
      return path === MARKETS ? entries.map((e) => withLivePrices(e, e.params.get('vs_currency'))) : entries;
    },
  };
}
