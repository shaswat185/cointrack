import { findCoin } from '../api/findCoin';
import { useClient } from '../context/contexts';

/** Lets the coin page open instantly, even when the free API is rate limiting. */
export function useSnapshot(coinId, currency) {
  return findCoin(useClient(), coinId, currency);
}
