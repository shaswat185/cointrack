import { useCallback, useEffect, useRef, useState } from 'react';
import { useClient } from '../context/contexts';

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

  useEffect(() => {
    if (!refreshMs || !key) return undefined;
    const poll = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    const timer = setInterval(poll, refreshMs);
    // Catch up on return; the TTL decides whether a request is actually needed.
    const onVisible = () => {
      if (document.visibilityState === 'visible') setTick((t) => t + 1);
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [key, refreshMs, refresh]);

  if (!key) return { data: undefined, loading: false, refresh };
  if (state.key === key) return { ...state, refresh };

  const cached = client.peek(query.path, query.params);
  const kept = group && state.group === group ? state.data : undefined;
  return { data: cached?.data ?? kept, updatedAt: cached?.updatedAt, loading: true, refresh };
}
