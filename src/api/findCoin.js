import { marketsQuery } from './queries';

/** Newest market row for a coin among lists already loaded, at no request cost. */
export function findCoin(client, coinId, currency) {
  const firstPage = marketsQuery({ currency });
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
