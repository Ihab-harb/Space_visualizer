const QUERY = '(prefers-reduced-motion: reduce)';

let cached: boolean | null = null;
let unsubscribe: (() => void) | undefined;

function read(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  const mq = window.matchMedia(QUERY);
  const onChange = (e: MediaQueryListEvent) => {
    cached = e.matches;
  };
  if (mq.addEventListener) {
    mq.addEventListener('change', onChange);
    unsubscribe = () => mq.removeEventListener?.('change', onChange);
  } else if (mq.addListener) {
    mq.addListener(onChange);
    unsubscribe = () => mq.removeListener?.(onChange);
  }
  return mq.matches === true;
}

/** The reduced-motion setting. One media query per page, cached and kept current by its `change` event. */
export function prefersReducedMotion(): boolean {
  return (cached ??= read());
}

export function resetReducedMotionForTests(): void {
  unsubscribe?.();
  unsubscribe = undefined;
  cached = null;
}
