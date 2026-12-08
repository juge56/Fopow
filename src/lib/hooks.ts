import { useLayoutEffect, useRef } from 'react';

/**
 * Keeps a ref pointing at the latest value, so long-lived callbacks (gesture
 * handlers, animation callbacks) can read current props and state. The ref is
 * updated after render, never during it. Only read `.current` inside callbacks.
 */
export function useLatest<T>(value: T) {
  const ref = useRef(value);
  useLayoutEffect(() => {
    ref.current = value;
  });
  return ref;
}
