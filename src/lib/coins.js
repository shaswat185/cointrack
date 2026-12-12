export function filterCoins(coins, query) {
  const q = query.trim().toLowerCase();
  if (!q) return coins;
  return coins.filter((coin) =>
    [coin.name, coin.symbol, coin.id].some((field) => field?.toLowerCase().includes(q)),
  );
}

export function sortCoins(coins, { key, dir }) {
  const sign = dir === 'asc' ? 1 : -1;
  return [...coins].sort((a, b) => {
    const x = a[key];
    const y = b[key];
    // Missing values stay at the bottom in both directions.
    if (x == null || y == null) return (x == null) - (y == null);
    return sign * (typeof x === 'string' ? x.localeCompare(y) : x - y);
  });
}
