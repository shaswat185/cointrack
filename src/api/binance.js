/** Binance public market data (no key). Everything here is quoted in USDT. */
const QUOTE = 'USDT';
const PRICE_TTL = 30_000;
const PAUSE = 60_000;

export function createBinanceSource(client, { now = Date.now } = {}) {
  // Circuit breaker: after a failure, leave Binance alone instead of waiting on it again.
  let pausedUntil = 0;

  function pause(error) {
    // 400 only means the pair is not listed.
    if (error.status !== 400) pausedUntil = now() + PAUSE;
  }

  async function request(path, params, ttl) {
    if (pausedUntil > now()) throw new Error('Binance is paused');
    try {
      const result = await client.get(path, params, { ttl });
      if (result.stale) pause(result.error);
      return result;
    } catch (error) {
      pause(error);
      throw error;
    }
  }

  return {
    async prices() {
      const { data, updatedAt } = await request('/ticker/price', undefined, PRICE_TTL);
      const bySymbol = new Map(
        data.filter((t) => t.symbol.endsWith(QUOTE)).map((t) => [t.symbol.slice(0, -QUOTE.length), Number(t.price)]),
      );
      return { bySymbol, at: updatedAt };
    },

    /** [time, closing price] points covering the last `days`. */
    async closes(symbol, days) {
      const hourly = days <= 7;
      const { data, updatedAt } = await request(
        '/klines',
        { symbol: `${symbol.toUpperCase()}${QUOTE}`, interval: hourly ? '1h' : '1d', limit: hourly ? days * 24 : days },
        hourly ? 5 * 60_000 : 60 * 60_000,
      );
      return { points: data.map((candle) => [candle[0], Number(candle[4])]), updatedAt };
    },
  };
}
