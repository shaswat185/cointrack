import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { PAGE_SIZE, marketsQuery, searchQuery } from '../api/queries';
import { CoinTable } from '../components/CoinTable';
import { MarketOverview } from '../components/MarketOverview';
import { ErrorState, Skeleton, StaleNotice } from '../components/States';
import { useSettings } from '../context/contexts';
import { useDebounce } from '../hooks/useDebounce';
import { PHONE, useMediaQuery } from '../hooks/useMediaQuery';
import { useResource } from '../hooks/useResource';
import { useTitle } from '../hooks/useTitle';
import { filterCoins } from '../lib/coins';

// Binance prices move every poll; the client's cache limits CoinGecko requests.
const REFRESH_MS = 30_000;

function useSlashToFocus(ref) {
  useEffect(() => {
    const onKey = (event) => {
      if (event.key !== '/' || /^(INPUT|SELECT|TEXTAREA)$/.test(event.target.tagName)) return;
      event.preventDefault();
      ref.current?.focus();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [ref]);
}

export default function HomePage() {
  useTitle();
  const { currency, watchlist } = useSettings();
  const [params, setParams] = useSearchParams();
  const page = Math.max(1, Math.floor(Number(params.get('page'))) || 1);
  const tab = params.get('tab') === 'watchlist' ? 'watchlist' : 'all';
  const [query, setQuery] = useState(() => params.get('q') ?? '');
  const debounced = useDebounce(query.trim().toLowerCase(), 300);
  const inputRef = useRef(null);
  const phone = useMediaQuery(PHONE);
  useSlashToFocus(inputRef);

  const update = (changes, options) =>
    setParams((current) => {
      const next = new URLSearchParams(current);
      for (const [name, value] of Object.entries(changes)) {
        if (value) next.set(name, value);
        else next.delete(name);
      }
      return next;
    }, options);

  // Keep the URL shareable, and follow it when navigation (not typing) changes it.
  const urlQuery = params.get('q') ?? '';
  const written = useRef(urlQuery);
  useEffect(() => {
    if (debounced === urlQuery) return;
    written.current = debounced;
    update({ q: debounced }, { replace: true });
  }, [debounced]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (urlQuery === written.current) return;
    written.current = urlQuery;
    setQuery(urlQuery);
  }, [urlQuery]);

  const watching = tab === 'watchlist';
  const marketQuery = watching
    ? watchlist.length ? marketsQuery({ currency, ids: [...watchlist].sort() }) : null
    : marketsQuery({ currency, page });
  const market = useResource(marketQuery, {
    refreshMs: REFRESH_MS,
    group: watching ? `watchlist:${currency}` : undefined,
  });

  const all = market.data ?? [];
  const coins = watching ? all.filter((c) => watchlist.includes(c.id)) : all;
  const local = filterCoins(coins, query);

  // Only go to the API when the loaded coins have no match.
  const needsRemote = !watching && query.trim().length >= 2 && market.data !== undefined && local.length === 0;
  const settled = debounced === query.trim().toLowerCase();
  const search = useResource(needsRemote && settled ? searchQuery(debounced) : null);
  const ids = search.data?.coins?.slice(0, 25).map((c) => c.id);
  const remote = useResource(needsRemote && ids?.length ? marketsQuery({ currency, ids }) : null);

  const visible = needsRemote ? (ids?.length ? remote.data ?? [] : []) : local;
  const searching = needsRemote && (!settled || search.loading || remote.loading);
  const searchError = needsRemote ? search.error ?? remote.error : undefined;

  let content;
  if (watching && !watchlist.length) {
    content = <p className="state">Your watchlist is empty. Tap ☆ next to a coin to follow it.</p>;
  } else if (market.data === undefined) {
    content = market.error
      ? <ErrorState error={market.error} onRetry={market.refresh} />
      : <Skeleton label="Loading markets" />;
  } else if (visible.length) {
    content = <CoinTable coins={visible} />;
  } else if (searching) {
    content = <Skeleton rows={3} label="Searching" />;
  } else if (searchError) {
    content = <ErrorState error={searchError} onRetry={search.error ? search.refresh : remote.refresh} />;
  } else {
    content = <p className="state">{query.trim() ? `No coins match “${query.trim()}”.` : 'No more coins to show.'}</p>;
  }

  return (
    <>
      <h1 className="sr-only">Cryptocurrency markets</h1>
      <MarketOverview />

      <div className="toolbar">
        {!phone && (
          <div className="tabs" role="tablist" aria-label="Coin lists">
            <button type="button" role="tab" aria-selected={!watching} onClick={() => update({ tab: '' })}>
              All coins
            </button>
            <button type="button" role="tab" aria-selected={watching} onClick={() => update({ tab: 'watchlist' })}>
              Watchlist ({watchlist.length})
            </button>
          </div>
        )}
        <input
          ref={inputRef}
          type="search"
          className="search"
          aria-label="Search coins"
          placeholder={phone ? 'Search coins' : 'Search coins  ( / )'}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <div className="updated">
          {market.updatedAt && (
            <span className="muted">
              Updated {new Date(market.liveAt ?? market.updatedAt).toLocaleTimeString('en-IN')}
            </span>
          )}
          <button type="button" className="button" onClick={market.refresh} disabled={market.loading}>
            Refresh
          </button>
        </div>
      </div>

      {market.data !== undefined && <StaleNotice error={market.error} />}
      {content}

      {!watching && !query.trim() && (
        <nav className="pagination" aria-label="Pagination">
          <button
            type="button"
            className="button"
            disabled={page === 1}
            onClick={() => update({ page: page > 2 ? String(page - 1) : '' })}
          >
            ← Previous
          </button>
          <span>Page {page}</span>
          <button
            type="button"
            className="button"
            disabled={all.length < PAGE_SIZE}
            onClick={() => update({ page: String(page + 1) })}
          >
            Next →
          </button>
        </nav>
      )}
    </>
  );
}
