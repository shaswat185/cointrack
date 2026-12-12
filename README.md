# CoinTrack

Live cryptocurrency tracker built with React and Vite, using the CoinGecko API,
with live prices from Binance public market data.

## Features

- Markets table: price, 1h / 24h / 7d change, market cap, volume, 7-day sparkline, sortable columns, pagination
- Search (falls back to CoinGecko search for coins outside the current page)
- Watchlist and portfolio tracker with profit/loss, stored only in your browser
- Coin page: price chart (24H to 1Y), key stats, two-way converter
- INR / USD / EUR, light and dark theme, global market stats and trending coins
- Auto refresh while the tab is visible
- **Vaada**: seal a note to your future self that opens only when a coin reaches your price
- Phone layout with bottom navigation and card-style rows

## Run it

Needs Node.js 20.19+ (or 22.12+).

```bash
npm install
cp .env.example .env   # strongly recommended: add a free CoinGecko demo key
npm run dev
```

| Command | What it does |
|---|---|
| `npm test` | Unit and integration tests |
| `npm run test:coverage` | Tests with coverage report |
| `npm run lint` | ESLint, zero warnings allowed |
| `npm run build` / `npm run preview` | Production build and local preview |

## Architecture

```
pages / components   UI only
hooks, context       data subscriptions, user settings (persisted)
api/                 queries (endpoints + cache policy) and client
lib/                 pure functions: formatting, sorting, chart maths, portfolio maths
```

`api/marketClient.js` puts CoinGecko and Binance (`api/binance.js`, no key needed) behind one client:

- CoinGecko supplies names, ranks and history and is cached longer; Binance prices refresh every 30s
- a Binance price is used only if it is within 5% of CoinGecko's, as symbols are not unique
- if CoinGecko cannot serve a chart, it is drawn from Binance candles at today's exchange rate
- if Binance is unreachable, the app behaves as it did with CoinGecko alone, and after a failure
  Binance is left alone for a minute (circuit breaker)

`api/client.js` handles the limits of a free API:

- TTL cache (memory, plus a bounded localStorage cache) so revisits render instantly
- identical concurrent requests are merged into one
- server errors are retried with backoff; after a rate limit it cools down and retries later
- the coin page is built from already loaded list data, and 24H/7D charts need no request
- if a refresh fails, the last saved data is shown with a notice
- requests are cancelled when no component needs them

## Deploying

This is a single-page app, so the host must serve `index.html` for unknown paths.
`vercel.json` does that on Vercel and lets browsers cache the hashed files in `/assets` for a year.
Other hosts need the equivalent setting.
