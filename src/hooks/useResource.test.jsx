import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ClientContext } from '../context/contexts';
import { fakeClient } from '../test/fakeApi';
import { useResource } from './useResource';

const query = { path: '/coins/bitcoin', options: {} };
const run = (client) =>
  renderHook(() => useResource(query), {
    wrapper: ({ children }) => <ClientContext.Provider value={client}>{children}</ClientContext.Provider>,
  });
const pass = (ms) => act(() => vi.advanceTimersByTimeAsync(ms));

describe('useResource recovery', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('retries by itself after a rate limit', async () => {
    const { client, state } = fakeClient({ failWith: 429 });
    const { result } = run(client);
    await pass(0);
    expect(result.current.error).toMatchObject({ status: 429 });
    state.failWith = undefined;
    await pass(31_000);
    expect(result.current.data.id).toBe('bitcoin');
    expect(result.current.error).toBeUndefined();
  });

  it('does not keep retrying a missing coin, and gives up eventually', async () => {
    const missing = fakeClient({ failWith: 404 });
    run(missing.client);
    await pass(600_000);
    expect(missing.fetchFn).toHaveBeenCalledTimes(1);

    const limited = fakeClient({ failWith: 429 });
    run(limited.client);
    await pass(3_600_000);
    expect(limited.fetchFn.mock.calls.length).toBeLessThanOrEqual(5);
  });
});
