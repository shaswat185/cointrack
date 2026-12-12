import { createBinanceSource } from './binance';
import { createClient } from './client';
import { createMarketClient } from './marketClient';

function safeStorage() {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}

const coinGecko = createClient({
  baseUrl: 'https://api.coingecko.com/api/v3',
  apiKey: import.meta.env.VITE_COINGECKO_API_KEY,
  storage: safeStorage(),
});

// Public market data: no key, and each visitor's IP has its own limit.
const binance = createClient({ baseUrl: 'https://data-api.binance.vision/api/v3' });

export const defaultClient = createMarketClient(coinGecko, createBinanceSource(binance));
