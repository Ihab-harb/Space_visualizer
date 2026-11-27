const QUERY = '(prefers-reduced-motion: reduce)';

let cached: boolean | null = null;

function read(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  const mq = window.matchMedia(QUERY);
  mq.addEventListener?.('change', (e: { matches: boolean }) => {
    cached = e.matches;
  });
  return mq.matches === true;
}

/** The reduced-motion setting. One media query per page, cached and kept current by its `change` event. */
export function prefersReducedMotion(): boolean {
  return (cached ??= read());
}

export function resetReducedMotionForTests(): void {
  cached = null;
}
