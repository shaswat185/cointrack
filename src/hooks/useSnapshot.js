import { marketsQuery } from '../api/queries';
import { useClient } from '../context/contexts';

/**
 * Newest market row for a coin among lists already loaded, at no request cost.
 * Lets the coin page open instantly even when the free API is rate limiting.
 */
export function useSnapshot(coinId, currency) {
  const client = useClient();
  const firstPage = marketsQuery({ currency, page: 1 });
  const lists = client.cached(firstPage.path).filter((list) => list.params.get('vs_currency') === currency);
  const saved = client.peek(firstPage.path, firstPage.params);
  if (saved) lists.push(saved);

  let best = null;
  for (const { data, updatedAt } of lists) {
    const coin = data.find((c) => c.id === coinId);
    if (coin && (!best || updatedAt > best.updatedAt)) best = { coin, updatedAt };
  }
  return best;
}
