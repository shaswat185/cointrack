const isBlank = (value) => String(value ?? '').trim() === '';

export function validateHolding({ coinId, quantity, buyPrice }) {
  const errors = {};
  if (!coinId) errors.coinId = 'Choose a coin.';
  if (isBlank(quantity) || !(Number(quantity) > 0) || !Number.isFinite(Number(quantity))) {
    errors.quantity = 'Enter a quantity greater than 0.';
  }
  if (isBlank(buyPrice) || !(Number(buyPrice) >= 0) || !Number.isFinite(Number(buyPrice))) {
    errors.buyPrice = 'Enter a buy price of 0 or more.';
  }
  return errors;
}

// `rates` is CoinGecko's /exchange_rates map (every currency quoted against BTC).
function convert(amount, from, to, rates) {
  if (from === to) return amount;
  const source = rates?.[from]?.value;
  const target = rates?.[to]?.value;
  return source && target ? (amount * target) / source : null;
}

const percent = (profit, cost) => (cost > 0 ? (profit / cost) * 100 : null);

export function summarizePortfolio(holdings, prices, currency, rates) {
  const rows = holdings.map((holding) => {
    const price = prices[holding.coinId] ?? null;
    const value = price === null ? null : price * holding.quantity;
    const cost = convert(holding.buyPrice * holding.quantity, holding.currency, currency, rates);
    const profit = value === null || cost === null ? null : value - cost;
    return { ...holding, price, value, cost, profit, profitPercent: profit === null ? null : percent(profit, cost) };
  });
  const priced = rows.filter((row) => row.profit !== null);
  const sum = (key) => priced.reduce((total, row) => total + row[key], 0);
  const value = sum('value');
  const cost = sum('cost');
  return {
    rows,
    totals: {
      value,
      cost,
      profit: value - cost,
      profitPercent: percent(value - cost, cost),
      incomplete: priced.length < rows.length,
    },
  };
}
