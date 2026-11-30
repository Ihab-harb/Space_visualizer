import { useEffect, useState } from 'react';

const readRatio = () => typeof window === 'undefined' ? 1 : window.devicePixelRatio;

/** A resolution media query fires when the window leaves its current display scale. */
export function useDevicePixelRatio(): number {
  const [ratio, setRatio] = useState(readRatio);
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const query = window.matchMedia(`(resolution: ${ratio}dppx)`);
    const refresh = () => setRatio(readRatio());
    query.addEventListener('change', refresh);
    refresh();
    return () => query.removeEventListener('change', refresh);
  }, [ratio]);
  return ratio;
}
