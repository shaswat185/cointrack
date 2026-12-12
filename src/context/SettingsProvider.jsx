import { useCallback, useEffect, useMemo } from 'react';
import { usePersistentState } from '../hooks/usePersistentState';
import { CURRENCIES, SettingsContext } from './contexts';

const EMPTY = [];
const isCurrency = (v) => CURRENCIES.includes(v);
const isTheme = (v) => v === 'light' || v === 'dark';
const isIdList = (v) => Array.isArray(v) && v.every((id) => typeof id === 'string');
const isHoldingList = (v) =>
  Array.isArray(v) &&
  v.every((h) => h && typeof h.coinId === 'string' && Number.isFinite(h.quantity) && Number.isFinite(h.buyPrice));

const isVaadaList = (v) =>
  Array.isArray(v) &&
  v.every((x) => x && typeof x.coinId === 'string' && typeof x.note === 'string' && Number.isFinite(x.target));

const preferredTheme = () => (window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');

const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

export function SettingsProvider({ children }) {
  const [currency, setCurrency] = usePersistentState('cointrack:currency', 'inr', isCurrency);
  const [theme, setTheme] = usePersistentState('cointrack:theme', preferredTheme(), isTheme);
  const [watchlist, setWatchlist] = usePersistentState('cointrack:watchlist', EMPTY, isIdList);
  const [holdings, setHoldings] = usePersistentState('cointrack:holdings', EMPTY, isHoldingList);

  const [vaadas, setVaadas] = usePersistentState('cointrack:vaadas', EMPTY, isVaadaList);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  const toggleTheme = useCallback(() => setTheme((t) => (t === 'dark' ? 'light' : 'dark')), [setTheme]);
  const toggleWatch = useCallback(
    (id) => setWatchlist((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id])),
    [setWatchlist],
  );
  const addHolding = useCallback(
    (holding) => setHoldings((list) => [...list, { ...holding, id: newId() }]),
    [setHoldings],
  );
  const removeHolding = useCallback(
    (id) => setHoldings((list) => list.filter((h) => h.id !== id)),
    [setHoldings],
  );

  const addVaada = useCallback(
    (vaada) => setVaadas((list) => [...list, { ...vaada, id: newId(), createdAt: Date.now() }]),
    [setVaadas],
  );
  const updateVaada = useCallback(
    (id, changes) => setVaadas((list) => list.map((v) => (v.id === id ? { ...v, ...changes } : v))),
    [setVaadas],
  );
  const removeVaada = useCallback((id) => setVaadas((list) => list.filter((v) => v.id !== id)), [setVaadas]);

  const value = useMemo(
    () => ({
      currency, setCurrency, theme, toggleTheme,
      watchlist, toggleWatch, holdings, addHolding, removeHolding,
      vaadas, addVaada, updateVaada, removeVaada,
    }),
    [currency, setCurrency, theme, toggleTheme, watchlist, toggleWatch, holdings, addHolding, removeHolding,
      vaadas, addVaada, updateVaada, removeVaada],
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}
