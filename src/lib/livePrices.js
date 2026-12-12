// Symbols are not unique, so a live price only counts if it agrees with the reference.
const TOLERANCE = 0.05;

export const agrees = (value, reference, tolerance) => Math.abs(value / reference - 1) < tolerance;

/** Puts live USDT prices into a market list; returns the same list if none apply. */
export function applyLivePrices(coins, bySymbol, factor) {
  let changed = false;
  const next = coins.map((coin) => {
    const price = bySymbol.get(coin.symbol.toUpperCase()) * factor;
    if (!agrees(price, coin.current_price, TOLERANCE)) return coin;
    changed = true;
    return { ...coin, current_price: price, live: true };
  });
  return changed ? next : coins;
}
