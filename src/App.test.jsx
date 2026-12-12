import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import { createBinanceSource } from './api/binance';
import { createClient } from './api/client';
import { createMarketClient } from './api/marketClient';
import { fakeClient } from './test/fakeApi';

function open(path = '/', options) {
  window.history.pushState({}, '', path);
  const api = fakeClient(options);
  const view = render(<App client={api.client} />);
  return { ...api, ...view, user: userEvent.setup() };
}

const table = () => screen.findByRole('table', { name: /markets/i });
const coinNames = async () =>
  within(await table()).getAllByRole('link').map((a) => a.querySelector('.coin-name').textContent);

describe('markets page', () => {
  it('lists coins with price and changes', async () => {
    open();
    const row = (await screen.findByRole('link', { name: /bitcoin btc/i })).closest('tr');
    expect(row).toHaveTextContent('₹5,000.00');
    expect(row).toHaveTextContent('+2.00%');
    expect(row).toHaveTextContent('-3.00%');
  });

  it('shows global stats and trending coins', async () => {
    open();
    expect(await screen.findByText('52.3%')).toBeInTheDocument();
    expect(await screen.findByRole('link', { name: 'ETH' })).toHaveAttribute('href', '/coin/ethereum');
  });

  it('lets the user search for a name containing a space', async () => {
    const { user } = open();
    await table();
    await user.type(screen.getByRole('searchbox'), 'Bitcoin Cash');
    expect(screen.getByRole('searchbox')).toHaveValue('Bitcoin Cash');
    expect(await coinNames()).toEqual(['Bitcoin Cash']);
  });

  it('searches the API for coins outside the loaded page', async () => {
    const { user } = open();
    await table();
    await user.type(screen.getByRole('searchbox'), 'pepe');
    expect(await screen.findByRole('link', { name: /pepe token/i })).toBeInTheDocument();
  });

  it('says so when nothing matches', async () => {
    const { user } = open();
    await table();
    await user.type(screen.getByRole('searchbox'), 'zzzz');
    expect(await screen.findByText(/no coins match/i)).toBeInTheDocument();
  });

  it('focuses search with the slash key', async () => {
    const { user } = open();
    await table();
    await user.keyboard('/');
    expect(screen.getByRole('searchbox')).toHaveFocus();
    expect(screen.getByRole('searchbox')).toHaveValue('');
  });

  it('sorts by a column and flips direction', async () => {
    const { user } = open();
    await table();
    await user.click(screen.getByRole('button', { name: /^price/i }));
    expect(await coinNames()).toEqual(['Bitcoin', 'Ethereum', 'Bitcoin Cash']);
    await user.click(screen.getByRole('button', { name: /^price/i }));
    expect(await coinNames()).toEqual(['Bitcoin Cash', 'Ethereum', 'Bitcoin']);
    expect(screen.getByRole('columnheader', { name: /price/i })).toHaveAttribute('aria-sort', 'ascending');
  });

  it('keeps a persistent watchlist', async () => {
    const { user } = open();
    await table();
    await user.click(screen.getByRole('button', { name: /add ethereum to watchlist/i }));
    await user.click(screen.getByRole('tab', { name: /watchlist \(1\)/i }));
    await waitFor(async () => expect(await coinNames()).toEqual(['Ethereum']));
    expect(JSON.parse(localStorage.getItem('cointrack:watchlist'))).toEqual(['ethereum']);
    await user.click(screen.getByRole('button', { name: /remove ethereum from watchlist/i }));
    expect(await screen.findByText(/your watchlist is empty/i)).toBeInTheDocument();
  });

  it('switches currency and remembers it', async () => {
    const { user, requested } = open();
    await table();
    await user.selectOptions(screen.getByRole('combobox', { name: 'Currency' }), 'usd');
    expect((await screen.findAllByText('$5,000.00')).length).toBeGreaterThan(0);
    expect(requested().some((u) => u.searchParams.get('vs_currency') === 'usd')).toBe(true);
    expect(JSON.parse(localStorage.getItem('cointrack:currency'))).toBe('usd');
  });

  it('pages through the market', async () => {
    const { requested } = open('/?page=2');
    expect(await screen.findByText(/no more coins/i)).toBeInTheDocument();
    expect(requested().some((u) => u.searchParams.get('page') === '2')).toBe(true);
    expect(screen.getByRole('button', { name: /previous/i })).toBeEnabled();
  });

  it('explains failures and recovers on retry', async () => {
    const { user, state } = open('/', { failWith: 429 });
    expect(await screen.findByRole('alert')).toHaveTextContent(/too many requests/i);
    state.failWith = undefined;
    await user.click(screen.getByRole('button', { name: /try again/i }));
    expect(await table()).toBeInTheDocument();
  });

  it('toggles the theme', async () => {
    const { user } = open();
    await user.click(screen.getByRole('button', { name: /switch to dark theme/i }));
    expect(document.documentElement.dataset.theme).toBe('dark');
    await user.click(screen.getByRole('button', { name: /switch to light theme/i }));
    expect(document.documentElement.dataset.theme).toBe('light');
  });
});

describe('coin page', () => {
  it('shows stats, a clean description and the chart', async () => {
    open('/coin/bitcoin');
    expect(await screen.findByRole('heading', { level: 1, name: /bitcoin/i })).toBeInTheDocument();
    expect(screen.getByText('Bitcoin is digital money.')).toBeInTheDocument();
    expect(screen.getByText('₹9,000.00')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /website/i })).toHaveAttribute('href', 'https://bitcoin.org/');
    expect(await screen.findByRole('img', { name: /price chart/i })).toBeInTheDocument();
  });

  it('shortens very large market figures', async () => {
    open('/coin/bitcoin');
    const marketCap = (await screen.findByText('Market cap')).nextSibling;
    expect(marketCap).toHaveTextContent(/^₹1LCr$/);
  });

  it('serves 30D, 90D and 1Y from a single request', async () => {
    const { user, requested } = open('/coin/bitcoin');
    for (const range of ['30D', '90D', '1Y']) await user.click(await screen.findByRole('button', { name: range }));
    expect(await screen.findByRole('img', { name: /price chart/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '1Y' })).toHaveAttribute('aria-pressed', 'true');
    const long = requested().filter((u) => Number(u.searchParams.get('days')) > 7);
    expect(long.map((u) => u.searchParams.get('days'))).toEqual(['365']);
  });

  it('opens from the list with stats and charts even when coin requests are rate limited', async () => {
    const { user, requested } = open('/', { failOn: /^\/coins\/bitcoin/ });
    await user.click(await screen.findByRole('link', { name: /bitcoin btc/i }));
    expect(await screen.findByRole('heading', { level: 1, name: /bitcoin/i })).toBeInTheDocument();
    expect(screen.getByText('24h high').nextSibling).toHaveTextContent('₹110.00');
    expect(screen.getByRole('img', { name: /price chart/i })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '24H' }));
    expect(screen.getByRole('img', { name: /price chart/i })).toBeInTheDocument();
    expect(requested().some((u) => u.pathname.endsWith('/market_chart'))).toBe(false);
    expect(await screen.findByText(/more details will load/i)).toBeInTheDocument();
  });

  it('reads chart values from the keyboard', async () => {
    const { user } = open('/coin/bitcoin');
    (await screen.findByRole('img', { name: /price chart/i })).focus();
    await user.keyboard('{ArrowLeft}');
    expect(screen.getByRole('status', { name: /selected point/i })).toHaveTextContent('₹20.00');
  });

  it('converts in both directions', async () => {
    const { user } = open('/coin/bitcoin');
    const amount = await screen.findByLabelText(/amount in btc/i);
    const fiat = screen.getByLabelText(/amount in inr/i);
    await user.clear(amount);
    await user.type(amount, '2');
    expect(fiat).toHaveValue('10000');
    await user.clear(fiat);
    await user.type(fiat, '2500');
    expect(amount).toHaveValue('0.5');
  });

  it('adds a holding that appears in the portfolio with profit', async () => {
    const { user } = open('/coin/bitcoin');
    await user.type(await screen.findByLabelText(/^quantity/i), '2');
    await user.clear(screen.getByLabelText(/buy price/i));
    await user.type(screen.getByLabelText(/buy price/i), '4000');
    await user.click(screen.getByRole('button', { name: /add to portfolio/i }));
    await user.click(screen.getByRole('link', { name: 'Portfolio' }));
    const row = (await screen.findByRole('cell', { name: /bitcoin/i })).closest('tr');
    await waitFor(() => expect(row).toHaveTextContent('+₹2,000.00'));
    expect(row).toHaveTextContent('+25.00%');
  });

  it('reports an unknown coin', async () => {
    open('/coin/nope');
    expect(await screen.findByRole('alert')).toHaveTextContent(/not found/i);
  });
});

describe('portfolio page', () => {
  it('validates, adds and removes holdings', async () => {
    const { user } = open('/portfolio');
    expect(await screen.findByText(/no holdings yet/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /add to portfolio/i }));
    expect(screen.getByText(/choose a coin/i)).toBeInTheDocument();
    expect(screen.getByText(/quantity greater than 0/i)).toBeInTheDocument();

    await screen.findByRole('option', { name: /ethereum/i });
    await user.selectOptions(screen.getByLabelText(/^coin/i), 'ethereum');
    await user.type(screen.getByLabelText(/^quantity/i), '3');
    await user.type(screen.getByLabelText(/buy price/i), '200');
    await user.click(screen.getByRole('button', { name: /add to portfolio/i }));
    const row = (await screen.findByRole('cell', { name: /ethereum/i })).closest('tr');
    await waitFor(() => expect(row).toHaveTextContent('₹900.00'));

    await user.click(within(row).getByRole('button', { name: /^remove/i }));
    await user.click(within(row).getByRole('button', { name: /confirm/i }));
    expect(screen.getByText(/no holdings yet/i)).toBeInTheDocument();
  });

  it('ignores corrupted stored data', async () => {
    localStorage.setItem('cointrack:holdings', '{"not":"a list"}');
    localStorage.setItem('cointrack:watchlist', 'oops');
    open('/portfolio');
    expect(await screen.findByText(/no holdings yet/i)).toBeInTheDocument();
  });
});

describe('responsive data', () => {
  it('labels every holding value so rows can stack as cards', async () => {
    localStorage.setItem('cointrack:holdings', JSON.stringify([
      { id: 'h', coinId: 'bitcoin', quantity: 125000, buyPrice: 1, currency: 'inr' },
    ]));
    open('/portfolio');
    const row = (await screen.findByRole('cell', { name: /bitcoin/i })).closest('tr');
    const labels = [...row.querySelectorAll('td[data-label]')].map((td) => td.dataset.label);
    expect(labels).toEqual(['Quantity', 'Price', 'Value', 'Profit / loss']);
    expect(row).toHaveTextContent('1,25,000');
  });

  it('clears the search box when navigating back to all markets', async () => {
    const { user } = open();
    await table();
    await user.type(screen.getByRole('searchbox'), 'eth');
    await waitFor(() => expect(window.location.search).toBe('?q=eth'));
    await user.click(screen.getByRole('link', { name: 'Markets' }));
    await waitFor(() => expect(screen.getByRole('searchbox')).toHaveValue(''));
  });
});

describe('unknown routes', () => {
  it('shows a not found page', async () => {
    open('/nowhere');
    expect(await screen.findByRole('heading', { name: /page not found/i })).toBeInTheDocument();
  });
});

describe('phone layout', () => {
  const onPhone = () =>
    vi.stubGlobal('matchMedia', (query) => ({
      matches: query.includes('max-width'),
      addEventListener() {},
      removeEventListener() {},
    }));
  afterEach(() => vi.unstubAllGlobals());

  it('navigates with a bottom bar, including the watchlist', async () => {
    onPhone();
    const { user } = open();
    const bar = await screen.findByRole('navigation', { name: 'Main' });
    expect(bar).toHaveClass('bottom-nav');
    await user.click(within(bar).getByRole('link', { name: /watchlist/i }));
    expect(await screen.findByText(/your watchlist is empty/i)).toBeInTheDocument();
    expect(within(bar).getByRole('link', { name: /watchlist/i })).toHaveAttribute('aria-current', 'page');
  });

  it('does not mention keyboard shortcuts', async () => {
    onPhone();
    open();
    expect(await screen.findByRole('searchbox')).toHaveAttribute('placeholder', 'Search coins');
  });

  it('sorts from a menu, since there are no column headers', async () => {
    onPhone();
    const { user } = open();
    await table();
    await user.selectOptions(screen.getByLabelText('Sort by'), 'current_price:asc');
    expect(await coinNames()).toEqual(['Bitcoin Cash', 'Ethereum', 'Bitcoin']);
  });
});

describe('vaada (sealed notes)', () => {
  const seal = async (user, target, note) => {
    await user.type(await screen.findByLabelText(/open when price reaches/i), target);
    await user.type(screen.getByLabelText(/message to your future self/i), note);
    await user.click(screen.getByRole('button', { name: /seal it/i }));
  };

  it('hides the note until the price gets there', async () => {
    const { user } = open('/coin/bitcoin');
    await seal(user, '4000', 'Do not panic sell');
    expect(screen.getByText(/opens when price falls to ₹4,000.00/i)).toBeInTheDocument();
    expect(screen.queryByText('Do not panic sell')).not.toBeInTheDocument();
  });

  it('opens it with a banner once the price crosses', async () => {
    localStorage.setItem('cointrack:vaadas', JSON.stringify([
      { id: 'v1', coinId: 'ethereum', coinName: 'Ethereum', currency: 'inr', target: 250, direction: 'above', note: 'Book some profit', createdAt: 0 },
    ]));
    const { user } = open('/portfolio');
    const banner = await screen.findByRole('region', { name: /vaada opened/i });
    expect(banner).toHaveTextContent('Book some profit');
    await user.click(within(banner).getByRole('button', { name: /got it/i }));
    expect(screen.queryByRole('region', { name: /vaada opened/i })).not.toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem('cointrack:vaadas'))[0]).toMatchObject({ seen: true });
  });

  it('validates input', async () => {
    const { user } = open('/coin/bitcoin');
    await user.click(await screen.findByRole('button', { name: /seal it/i }));
    expect(screen.getByText(/write a message/i)).toBeInTheDocument();
  });
});

// Bitcoin trades at 5000 INR on the fake CoinGecko, and 1 USD is 100 INR there.
function openWithBinance(path, options) {
  window.history.pushState({}, '', path);
  const api = fakeClient(options);
  const bodies = { '/ticker/price': [{ symbol: 'BTCUSDT', price: '50.5' }], '/klines': [[1000, 0, 0, 0, '49'], [2000, 0, 0, 0, '50']] };
  const binance = createClient({
    baseUrl: 'https://binance.test',
    fetchFn: async (url) => ({ ok: true, status: 200, headers: new Headers(), json: async () => bodies[new URL(url).pathname] }),
  });
  render(<App client={createMarketClient(api.client, createBinanceSource(binance))} />);
  return { ...api, user: userEvent.setup() };
}

describe('Binance data', () => {
  it('shows the live price in the markets list and on the coin page', async () => {
    const { user } = openWithBinance('/');
    const link = await screen.findByRole('link', { name: /bitcoin btc/i });
    expect(link.closest('tr')).toHaveTextContent('₹5,050.00');
    await user.click(link);
    expect(await screen.findByRole('heading', { name: /bitcoin btc/i })).toBeInTheDocument();
    expect(document.querySelector('.price')).toHaveTextContent('₹5,050.00');
  });

  it('says when a chart is drawn from Binance', async () => {
    const { user } = openWithBinance('/', { failOn: /market_chart/ });
    await user.click(await screen.findByRole('link', { name: /bitcoin btc/i }));
    await user.click(await screen.findByRole('button', { name: '1Y' }));
    expect(await screen.findByText(/binance data, at today/i)).toBeInTheDocument();
  });

  it('credits both sources', async () => {
    openWithBinance('/');
    expect(screen.getByRole('link', { name: 'Binance' })).toBeInTheDocument();
  });
});
