import { useSyncExternalStore } from 'react';

/** Phone width (spec §3.3): floating labels become numbered dots with a tap-to-open list. */
export const NARROW_QUERY = '(max-width: 720px)';

function subscribeNarrow(onChange: () => void): () => void {
  const mq = typeof window !== 'undefined' ? window.matchMedia?.(NARROW_QUERY) : undefined;
  mq?.addEventListener?.('change', onChange);
  return () => mq?.removeEventListener?.('change', onChange);
}
export const isNarrow = () => (typeof window !== 'undefined' && window.matchMedia?.(NARROW_QUERY).matches) === true;

export function useNarrowViewport(): boolean {
  return useSyncExternalStore(subscribeNarrow, isNarrow, () => false);
}
