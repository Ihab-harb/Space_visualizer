import { useEffect } from 'react';
import { useChapterStore } from '../../state/chapterStore';

/** While chapters play, any pointer, wheel or touch input outside a chapter control pauses them. */
export function useChapterInterrupt(): void {
  useEffect(() => {
    const onInput = (e: Event): void => {
      const s = useChapterStore.getState();
      if (s.bodyId === null || !s.playing) return;
      const t = e.target;
      if (t instanceof Element && t.closest('[data-chapter-control]')) return;
      s.pause();
    };
    const events = ['pointerdown', 'wheel', 'touchstart'] as const;
    for (const ev of events) window.addEventListener(ev, onInput, { capture: true, passive: true });
    return () => { for (const ev of events) window.removeEventListener(ev, onInput, { capture: true }); };
  }, []);
}
