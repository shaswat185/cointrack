import { useCallback, useEffect, useRef, useState } from 'react';
import { useClient } from '../context/contexts';

const MAX_AUTO_RETRIES = 4;
const FIRST_RETRY = 15_000;

const isTemporary = ({ status }) => status === 0 || status === 429 || status >= 500;

/**
 * Subscribes a component to one API query.
 * - cached data renders immediately
 * - `refreshMs` polls, but only while the tab is visible
 * - `group` lets old data stay on screen while a related query loads
 */
export function useResource(query, { refreshMs, group } = {}) {
  const client = useClient();
  const key = query ? client.key(query.path, query.params) : null;
  const queryRef = useRef(query);
  queryRef.current = query;
  const force = useRef(false);
  const [tick, setTick] = useState(0);
  const [state, setState] = useState({ key: null });

  useEffect(() => {
    if (!key) return undefined;
    const controller = new AbortController();
    const { path, params, options } = queryRef.current;
    const forced = force.current;
    force.current = false;
    setState((s) => (s.key === key ? { ...s, loading: true } : s));
    client
      .get(path, params, { ...options, force: forced, signal: controller.signal })
      .then((result) => setState({ ...result, key, group, loading: false }))
      .catch((error) => {
        if (error.name === 'AbortError') return;
        setState((s) => ({ ...(s.key === key ? s : {}), key, group, error, loading: false }));
      });
    return () => controller.abort();
  }, [client, key, tick, group]);

  const refresh = useCallback(() => {
    force.current = true;
    setTick((t) => t + 1);
  }, []);

  const retries = useRef({ key: null, count: 0 });
  useEffect(() => {
    if (state.key !== key || state.loading) return undefined;
    if (retries.current.key !== key || !state.error) retries.current = { key, count: 0 };
    const { error } = state;
    const { count } = retries.current;
    if (!error || !isTemporary(error) || count >= MAX_AUTO_RETRIES) return undefined;
    const cooldown = error.retryAt ? error.retryAt - Date.now() + 500 : 0;
    const timer = setTimeout(
      () => {
        if (document.visibilityState !== 'visible') return;
        retries.current.count += 1;
        setTick((t) => t + 1);
      },
      Math.max(cooldown, FIRST_RETRY * 2 ** count),
    );
    return () => clearTimeout(timer);
  }, [state, key]);

  // Polling and catch-up both go through the cache, so the TTL limits real requests.
  useEffect(() => {
    if (!key) return undefined;
    const reload = () => {
      if (document.visibilityState === 'visible') setTick((t) => t + 1);
    };
    const timer = refreshMs ? setInterval(reload, refreshMs) : undefined;
    document.addEventListener('visibilitychange', reload);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', reload);
    };
  }, [key, refreshMs]);

  if (!key) return { data: undefined, loading: false, refresh };
  if (state.key === key) return { ...state, refresh };

  const cached = client.peek(query.path, query.params);
  const kept = group && state.group === group ? state.data : undefined;
  return { data: cached?.data ?? kept, updatedAt: cached?.updatedAt, loading: true, refresh };
}
