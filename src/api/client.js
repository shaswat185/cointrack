const STORAGE_PREFIX = 'cointrack:cache:';
const INDEX_KEY = 'cointrack:cache-index';
const MAX_ENTRIES = 60;
const MAX_PERSISTED = 30;
const COOLDOWN = 30_000;
const MAX_RETRIES = 2;
const MAX_RETRY_WAIT = 10_000;
const TIMEOUT = 15_000;

export class ApiError extends Error {
  constructor(status, retryAt) {
    super(`Request failed (${status || 'network'})`);
    this.name = 'ApiError';
    this.status = status;
    this.retryAt = retryAt;
  }
}

const abortError = () => new DOMException('Aborted', 'AbortError');
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Small read-through cache around fetch: TTL cache, request de-duplication,
 * retry with backoff, and stale data as a fallback when the API is unavailable.
 */
export function createClient({
  baseUrl,
  apiKey,
  fetchFn = (...args) => fetch(...args),
  sleep = wait,
  now = Date.now,
  storage,
}) {
  const memory = new Map();
  const inFlight = new Map();
  // Set after a rate limit: further calls would only extend it.
  let cooldownUntil = 0;

  function buildUrl(path, params = {}) {
    const query = new URLSearchParams();
    for (const [name, value] of Object.entries(params)) {
      if (value !== undefined && value !== null && value !== '') query.set(name, value);
    }
    if (apiKey) query.set('x_cg_demo_api_key', apiKey);
    const search = query.toString();
    return `${baseUrl}${path}${search ? `?${search}` : ''}`;
  }

  function remember(url, entry, persist) {
    memory.delete(url);
    memory.set(url, entry);
    if (memory.size > MAX_ENTRIES) memory.delete(memory.keys().next().value);
    if (persist && storage) save(url, entry);
  }

  // Keeps the persisted cache bounded so it never crowds out the user's own data.
  function save(url, entry) {
    try {
      let index = [];
      try {
        index = JSON.parse(storage.getItem(INDEX_KEY)) ?? [];
      } catch {
        // A damaged index is rebuilt below.
      }
      index = [...index.filter((item) => item !== url), url];
      while (index.length > MAX_PERSISTED) storage.removeItem(STORAGE_PREFIX + index.shift());
      try {
        storage.setItem(STORAGE_PREFIX + url, JSON.stringify(entry));
      } catch {
        Object.keys(storage)
          .filter((key) => key.startsWith(STORAGE_PREFIX))
          .forEach((key) => storage.removeItem(key));
        index = [url];
        storage.setItem(STORAGE_PREFIX + url, JSON.stringify(entry));
      }
      storage.setItem(INDEX_KEY, JSON.stringify(index));
    } catch {
      // Storage full or blocked: the memory cache still works.
    }
  }

  function lookup(url) {
    if (memory.has(url)) return memory.get(url);
    try {
      const entry = JSON.parse(storage?.getItem(STORAGE_PREFIX + url) ?? 'null');
      if (entry) memory.set(url, entry);
      return entry;
    } catch {
      return null;
    }
  }

  async function request(url, signal) {
    for (let attempt = 0; ; attempt += 1) {
      let status = 0;
      let retryAfter = 0;
      try {
        const response = await fetchFn(url, {
          signal: AbortSignal.any ? AbortSignal.any([signal, AbortSignal.timeout(TIMEOUT)]) : signal,
        });
        if (response.ok) {
          const body = await response.json();
          cooldownUntil = 0;
          return body;
        }
        status = response.status;
        retryAfter = Number(response.headers.get('retry-after')) * 1000;
      } catch {
        if (signal.aborted) throw abortError();
      }
      // A rate limit is only retried when the server says the wait is short.
      const retryable = status === 0 || status >= 500 || (status === 429 && retryAfter > 0);
      const limit = status === 0 ? 1 : MAX_RETRIES;
      const delay = retryAfter || 1000 * 2 ** attempt;
      if (!retryable || attempt >= limit || delay > MAX_RETRY_WAIT) {
        if (status !== 429) throw new ApiError(status);
        cooldownUntil = now() + (retryAfter || COOLDOWN);
        throw new ApiError(status, cooldownUntil);
      }
      await sleep(delay);
      if (signal.aborted) throw abortError();
    }
  }

  function share(url, persist) {
    let shared = inFlight.get(url);
    if (shared) return shared;
    const controller = new AbortController();
    shared = { controller, subscribers: 0 };
    shared.promise = request(url, controller.signal)
      .then((data) => {
        const entry = { data, updatedAt: now() };
        remember(url, entry, persist);
        return entry;
      })
      .finally(() => {
        if (inFlight.get(url) === shared) inFlight.delete(url);
      });
    inFlight.set(url, shared);
    return shared;
  }

  // Each caller can abort on its own; the fetch is cancelled once nobody is waiting.
  function subscribe(url, persist, signal) {
    if (signal?.aborted) return Promise.reject(abortError());
    const shared = share(url, persist);
    shared.subscribers += 1;
    if (!signal) return shared.promise;
    return new Promise((resolve, reject) => {
      const onAbort = () => {
        shared.subscribers -= 1;
        if (shared.subscribers === 0) {
          shared.controller.abort();
          inFlight.delete(url);
        }
        reject(abortError());
      };
      signal.addEventListener('abort', onAbort, { once: true });
      shared.promise.then(resolve, reject).finally(() => signal.removeEventListener('abort', onAbort));
    });
  }

  return {
    key: buildUrl,

    /** Responses already in memory for a path, oldest first. */
    cached(path) {
      const prefix = `${baseUrl}${path}`;
      return [...memory]
        .filter(([url]) => url === prefix || url.startsWith(`${prefix}?`))
        .map(([url, entry]) => ({ ...entry, params: new URL(url).searchParams }));
    },

    peek(path, params) {
      return lookup(buildUrl(path, params));
    },

    async get(path, params, { ttl = 0, persist = false, force = false, signal } = {}) {
      const url = buildUrl(path, params);
      const cached = lookup(url);
      if (!force && cached && now() - cached.updatedAt < ttl) return { ...cached, stale: false };
      try {
        if (!force && cooldownUntil > now()) throw new ApiError(429, cooldownUntil);
        return { ...(await subscribe(url, persist, signal)), stale: false };
      } catch (error) {
        if (error.name !== 'AbortError' && cached) return { ...cached, stale: true, error };
        throw error;
      }
    },
  };
}
