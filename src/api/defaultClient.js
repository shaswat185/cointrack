import { createClient } from './client';

function safeStorage() {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}

export const defaultClient = createClient({
  baseUrl: 'https://api.coingecko.com/api/v3',
  apiKey: import.meta.env.VITE_COINGECKO_API_KEY,
  storage: safeStorage(),
});
