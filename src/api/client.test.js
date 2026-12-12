import { describe, expect, it, vi } from 'vitest';
import { createClient } from './client';

const ok = (body) => ({ ok: true, status: 200, headers: new Headers(), json: async () => body });
const fail = (status, headers = {}) => ({ ok: false, status, headers: new Headers(headers), json: async () => ({}) });

function setup(responses, extra = {}) {
  let time = 0;
  const fetchFn = vi.fn();
  for (const r of responses) {
    if (r instanceof Error) fetchFn.mockRejectedValueOnce(r);
    else fetchFn.mockResolvedValueOnce(r);
  }
  const sleep = vi.fn(async () => {});
  const client = createClient({
    baseUrl: 'https://api.test', fetchFn, sleep, now: () => time, storage: window.localStorage, ...extra,
  });
  return { client, fetchFn, sleep, advance: (ms) => { time += ms; } };
}

describe('createClient', () => {
  it('builds the URL, skips empty params and adds the API key', async () => {
    const { client, fetchFn } = setup([ok(1)], { apiKey: 'k' });
    await client.get('/x', { a: 1, b: undefined, c: '' });
    expect(fetchFn.mock.calls[0][0]).toBe('https://api.test/x?a=1&x_cg_demo_api_key=k');
  });

  it('serves fresh data from cache and refetches after the TTL', async () => {
    const { client, fetchFn, advance } = setup([ok(1), ok(2)]);
    expect((await client.get('/x', {}, { ttl: 100 })).data).toBe(1);
    expect((await client.get('/x', {}, { ttl: 100 })).data).toBe(1);
    expect(fetchFn).toHaveBeenCalledTimes(1);
    advance(101);
    expect((await client.get('/x', {}, { ttl: 100 })).data).toBe(2);
  });

  it('bypasses a fresh cache when forced', async () => {
    const { client } = setup([ok(1), ok(2)]);
    await client.get('/x', {}, { ttl: 100 });
    expect((await client.get('/x', {}, { ttl: 100, force: true })).data).toBe(2);
  });

  it('shares one network request between identical concurrent calls', async () => {
    const { client, fetchFn } = setup([ok(1)]);
    const [a, b] = await Promise.all([client.get('/x'), client.get('/x')]);
    expect([a.data, b.data]).toEqual([1, 1]);
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });

  it('retries server errors with backoff', async () => {
    const { client, sleep } = setup([fail(502), fail(503), ok('done')]);
    expect((await client.get('/x')).data).toBe('done');
    expect(sleep.mock.calls.map((c) => c[0])).toEqual([1000, 2000]);
  });

  it('honours a short Retry-After and gives up on a long one', async () => {
    const short = setup([fail(429, { 'retry-after': '3' }), ok(1)]);
    await short.client.get('/x');
    expect(short.sleep).toHaveBeenCalledWith(3000);

    const long = setup([fail(429, { 'retry-after': '60' })]);
    await expect(long.client.get('/y')).rejects.toMatchObject({ status: 429 });
    expect(long.sleep).not.toHaveBeenCalled();
  });

  it('does not burn quota retrying a rate limit, and cools down', async () => {
    const { client, fetchFn, sleep, advance } = setup([fail(429), ok('later')]);
    await expect(client.get('/x')).rejects.toMatchObject({ status: 429, retryAt: 30_000 });
    expect(sleep).not.toHaveBeenCalled();
    await expect(client.get('/y')).rejects.toMatchObject({ status: 429, retryAt: 30_000 });
    expect(fetchFn).toHaveBeenCalledTimes(1);
    advance(30_001);
    expect((await client.get('/y')).data).toBe('later');
  });

  it('lets a manual retry through during the cool-down', async () => {
    const { client } = setup([fail(429), ok(1)]);
    await expect(client.get('/x')).rejects.toMatchObject({ status: 429 });
    expect((await client.get('/x', {}, { force: true })).data).toBe(1);
  });

  it('retries an unreachable network only once', async () => {
    const down = new TypeError('Failed to fetch');
    const { client, fetchFn } = setup([down, down, down]);
    await expect(client.get('/x')).rejects.toMatchObject({ status: 0 });
    expect(fetchFn).toHaveBeenCalledTimes(2);
  });

  it('keeps only a limited number of persisted responses and spares other data', async () => {
    localStorage.setItem('cointrack:holdings', '[]');
    const { client } = setup(Array.from({ length: 45 }, (_, i) => ok(i)));
    for (let i = 0; i < 45; i += 1) await client.get(`/c${i}`, {}, { persist: true });
    const cached = Object.keys(localStorage).filter((k) => k.startsWith('cointrack:cache:'));
    expect(cached.length).toBeLessThanOrEqual(30);
    expect(cached.some((k) => k.endsWith('/c44'))).toBe(true);
    expect(localStorage.getItem('cointrack:holdings')).toBe('[]');
  });

  it('lists cached responses for a path', async () => {
    const { client } = setup([ok('a'), ok('b')]);
    await client.get('/m', { p: 1 });
    await client.get('/m', { p: 2 });
    expect(client.cached('/m').map((c) => [c.params.get('p'), c.data])).toEqual([['1', 'a'], ['2', 'b']]);
  });

  it('does not retry client errors', async () => {
    const { client, fetchFn } = setup([fail(404)]);
    await expect(client.get('/x')).rejects.toMatchObject({ status: 404 });
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });

  it('reports network failures with status 0', async () => {
    const down = new TypeError('Failed to fetch');
    const { client } = setup([down, down, down]);
    await expect(client.get('/x')).rejects.toMatchObject({ status: 0 });
  });

  it('falls back to stale data when a refresh fails', async () => {
    const { client, advance } = setup([ok('old'), fail(404)]);
    await client.get('/x', {}, { ttl: 10 });
    advance(11);
    const res = await client.get('/x', {}, { ttl: 10 });
    expect(res).toMatchObject({ data: 'old', stale: true });
    expect(res.error).toMatchObject({ status: 404 });
  });

  it('restores persisted entries in a new client', async () => {
    await setup([ok('saved')]).client.get('/x', {}, { ttl: 100, persist: true });
    const next = setup([]);
    expect(next.client.peek('/x')).toMatchObject({ data: 'saved' });
    expect((await next.client.get('/x', {}, { ttl: 100, persist: true })).data).toBe('saved');
    expect(next.fetchFn).not.toHaveBeenCalled();
  });

  it('keeps working when storage throws or holds junk', async () => {
    const broken = { getItem: () => '{oops', setItem: () => { throw new Error('quota'); } };
    const { client } = setup([ok(1)], { storage: broken });
    expect((await client.get('/x', {}, { persist: true })).data).toBe(1);
  });

  it('rejects only the caller that aborted, and cancels the fetch when none remain', async () => {
    let signal;
    let resolve;
    const fetchFn = vi.fn((url, init) => {
      signal = init.signal;
      return new Promise((r) => { resolve = r; });
    });
    const client = createClient({ baseUrl: 'https://api.test', fetchFn });
    const first = new AbortController();
    const a = client.get('/x', {}, { signal: first.signal });
    const b = client.get('/x');
    first.abort();
    await expect(a).rejects.toMatchObject({ name: 'AbortError' });
    expect(signal.aborted).toBe(false);
    resolve(ok(7));
    expect((await b).data).toBe(7);

    const second = new AbortController();
    const c = client.get('/y', {}, { signal: second.signal });
    second.abort();
    await expect(c).rejects.toMatchObject({ name: 'AbortError' });
    expect(signal.aborted).toBe(true);
  });
});
