import { useCallback, useEffect, useState } from 'react';

function read(key, fallback, isValid) {
  try {
    const value = JSON.parse(window.localStorage.getItem(key));
    return value !== null && isValid(value) ? value : fallback;
  } catch {
    return fallback;
  }
}

/** State mirrored to localStorage, validated on read and synced across tabs. */
export function usePersistentState(key, fallback, isValid) {
  const [value, setValue] = useState(() => read(key, fallback, isValid));

  useEffect(() => {
    const onStorage = (event) => {
      if (event.key === key) setValue(read(key, fallback, isValid));
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [key, fallback, isValid]);

  const update = useCallback(
    (next) => {
      setValue((current) => {
        const resolved = typeof next === 'function' ? next(current) : next;
        try {
          window.localStorage.setItem(key, JSON.stringify(resolved));
        } catch {
          // Private mode or full storage: keep the in-memory value.
        }
        return resolved;
      });
    },
    [key],
  );

  return [value, update];
}
