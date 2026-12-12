import { useEffect } from 'react';

export function useTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} · CoinTrack` : 'CoinTrack · Live crypto prices';
  }, [title]);
}
