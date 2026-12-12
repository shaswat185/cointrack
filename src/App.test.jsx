import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import App from './App';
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

  it('loads another chart range', async () => {
    const { user, requested } = open('/coin/bitcoin');
    await user.click(await screen.findByRole('button', { name: '30D' }));
    await waitFor(() => expect(requested().some((u) => u.searchParams.get('days') === '30')).toBe(true));
    expect(screen.getByRole('button', { name: '30D' })).toHaveAttribute('aria-pressed', 'true');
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

describe('unknown routes', () => {
  it('shows a not found page', async () => {
    open('/nowhere');
    expect(await screen.findByRole('heading', { name: /page not found/i })).toBeInTheDocument();
  });
});
