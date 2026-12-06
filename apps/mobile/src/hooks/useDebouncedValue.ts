import { useEffect, useState } from 'react';

/**
 * Returns `value` after it has stopped changing for `delayMs`. The first render
 * returns it at once; every later change restarts the wait, so only the last
 * value of a burst (a search box being typed into) comes through.
 */
export function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState<T>(value);

  useEffect(() => {
    const handle = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(handle);
  }, [value, delayMs]);

  return debounced;
}
