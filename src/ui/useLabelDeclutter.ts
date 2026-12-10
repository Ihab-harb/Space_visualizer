import { useViewStore } from '../state/viewStore';
import { useSelectionStore } from '../state/selectionStore';
import { useEffect } from 'react';
import { resolveOverlaps, type LabelBox } from '../scene/labels/labelLayout';

/** Spec §4: labels fade when bodies overlap. Reads label rectangles at 10 Hz and hides the lower-priority ones. */
export function useLabelDeclutter(layer: React.RefObject<HTMLElement | null>): void {
  useEffect(() => {
    let previous = new Set<string>();
    const declutter = () => {
      const root = layer.current;
      if (!root) return;
      const els = [...root.querySelectorAll<HTMLElement>('.body-label')];
      const boxes: LabelBox[] = els.map((el) => {
        const r = el.getBoundingClientRect();
        return { id: el.dataset.labelId ?? '', left: r.left, top: r.top, width: r.width, height: r.height, priority: Number(el.dataset.priority ?? 0), hidden: el.hidden === true, pinned: el.classList.contains('is-selected') };
      });
      const cover = [...document.querySelectorAll<HTMLElement>('.app-chrome .glass:not([aria-hidden="true"]), .catalog-search__results')]
        .map(el => el.getBoundingClientRect()).filter(r => r.width && r.height)
        .map(r => ({ id: '', priority: 0, left: r.left, top: r.top, width: r.width, height: r.height }));
      const onScreen = boxes.filter(b => b.width > 0 && b.left >= 0 && b.top >= 0 && b.left + b.width <= window.innerWidth && b.top + b.height <= window.innerHeight);
      const shown = resolveOverlaps(onScreen, 4, cover, previous, useViewStore.getState().view === 'top');
      previous = shown;
      for (const el of els) el.classList.toggle('is-hidden', !shown.has(el.dataset.labelId ?? ''));
    };
    const id = window.setInterval(declutter, 100);
    // A new selection is laid out at once, on the next frame (its label carries is-selected by then), not on the next tick.
    let frame = 0;
    const unsubscribe = useSelectionStore.subscribe((state, before) => {
      if (state.selectedId === before.selectedId) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(declutter);
    });
    return () => {
      window.clearInterval(id);
      cancelAnimationFrame(frame);
      unsubscribe();
    };
  }, [layer]);
}
