/** Every CoinGecko endpoint the app uses, with its caching policy. */
const SECOND = 1000;
const MINUTE = 60 * SECOND;

export const PAGE_SIZE = 50;

export function marketsQuery({ currency, page = 1, ids }) {
  return {
    path: '/coins/markets',
    params: {
      vs_currency: currency,
      ids: ids?.join(','),
      order: 'market_cap_desc',
      per_page: ids ? 250 : PAGE_SIZE,
      page: ids ? 1 : page,
      sparkline: true,
      price_change_percentage: '1h,24h,7d',
    },
    // Only first pages are persisted, to stay well inside the storage quota.
    options: { ttl: 90 * SECOND, persist: !ids && page === 1 },
  };
}

export const globalQuery = () => ({ path: '/global', options: { ttl: 5 * MINUTE, persist: true } });

export const trendingQuery = () => ({ path: '/search/trending', options: { ttl: 10 * MINUTE, persist: true } });

export const searchQuery = (query) => ({ path: '/search', params: { query }, options: { ttl: 5 * MINUTE } });

export const ratesQuery = () => ({ path: '/exchange_rates', options: { ttl: 10 * MINUTE, persist: true } });

export const coinQuery = (id) => ({
  path: `/coins/${encodeURIComponent(id)}`,
  // Skipping the unused sections cuts the response to a fraction of its size.
  params: { localization: false, tickers: false, community_data: false, developer_data: false },
  options: { ttl: 2 * MINUTE, persist: true },
});

export const chartQuery = (id, currency, days) => ({
  path: `/coins/${encodeURIComponent(id)}/market_chart`,
  params: { vs_currency: currency, days },
  options: days > 7 ? { ttl: 30 * MINUTE, persist: true } : { ttl: 5 * MINUTE },
});
