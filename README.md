# CoinTrack

Live cryptocurrency tracker built with React and Vite, using the CoinGecko API.

## Features

- Markets table: price, 1h / 24h / 7d change, market cap, volume, 7-day sparkline, sortable columns, pagination
- Search (falls back to CoinGecko search for coins outside the current page)
- Watchlist and portfolio tracker with profit/loss, stored only in your browser
- Coin page: price chart (24H to 1Y), key stats, two-way converter
- INR / USD / EUR, light and dark theme, global market stats and trending coins
- Auto refresh while the tab is visible

## Run it

Needs Node.js 20.19+ (or 22.12+).

```bash
npm install
cp .env.example .env   # optional: add your CoinGecko demo key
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

`api/client.js` handles the limits of a free API:

- TTL cache (memory, plus localStorage for first-page market data) so revisits render instantly
- identical concurrent requests are merged into one
- rate limits and server errors are retried with backoff, honouring `Retry-After`
- if a refresh fails, the last saved data is shown with a notice
- requests are cancelled when no component needs them

## Deploying

This is a single-page app: configure your host to serve `index.html` for unknown paths,
otherwise refreshing `/coin/bitcoin` returns 404.
