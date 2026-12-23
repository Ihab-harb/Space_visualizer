import { useViewStore } from '../state/viewStore';
import { useSelectionStore } from '../state/selectionStore';
import { useEffect } from 'react';
import { declutterLabels, placeMoonLabels, type LabelBox } from '../scene/labels/labelLayout';

/** Spec §4: labels fade when bodies overlap. Reads label rectangles at 10 Hz and hides the lower-priority ones. */
export function useLabelDeclutter(layer: React.RefObject<HTMLElement | null>): void {
  useEffect(() => {
    let previous = new Set<string>();
    const shifts = new WeakMap<HTMLElement, { x: number; y: number }>();
    const declutter = () => {
      const root = layer.current;
      if (!root) return;
      const els = [...root.querySelectorAll<HTMLElement>('.body-label')];
      const boxes: LabelBox[] = els.map((el) => {
        const r = el.getBoundingClientRect();
        const shift = shifts.get(el);
        return {
          id: el.dataset.labelId ?? '', moonOf: el.dataset.moonOf,
          discPx: Number(el.dataset.discPx ?? 0), ringsPx: Number(el.dataset.ringsPx ?? 0),
          left: r.left - (shift?.x ?? 0), top: r.top - (shift?.y ?? 0), width: r.width, height: r.height,
          priority: Number(el.dataset.priority ?? 0), hidden: el.hidden === true, pinned: el.classList.contains('is-selected'),
        };
      });
      const cover = [...document.querySelectorAll<HTMLElement>('.app-chrome .glass:not([aria-hidden="true"]), .catalog-search__results')]
        .map(el => el.getBoundingClientRect()).filter(r => r.width && r.height)
        .map(r => ({ id: '', priority: 0, left: r.left, top: r.top, width: r.width, height: r.height }));
      const onScreen = boxes.filter(b => b.width > 0 && b.left >= 0 && b.top >= 0 && b.left + b.width <= window.innerWidth && b.top + b.height <= window.innerHeight);
      const view = useViewStore.getState().view;
      const offsets = placeMoonLabels(onScreen, cover, { width: window.innerWidth, height: window.innerHeight }, previous, view);
      const shown = declutterLabels(onScreen, cover, previous, view);
      previous = shown;
      els.forEach((el, i) => {
        const box = boxes[i]!;
        el.classList.toggle('is-hidden', !shown.has(box.id));
        const shift = offsets.get(box.id);
        if (!shift) {
          if (shifts.delete(el)) {
            el.style.removeProperty('translate');
            el.classList.remove('has-leader');
          }
          return;
        }
        shifts.set(el, shift);
        el.style.translate = `${shift.x}px ${shift.y}px`;
        if (!box.moonOf || shift.x === 0) {
          el.classList.remove('has-leader');
          return;
        }
        const dx = Math.sign(shift.x) * box.width / 2 - shift.x;
        const dy = -16 - shift.y;
        el.classList.add('has-leader');
        el.style.setProperty('--leader-start', shift.x > 0 ? '0%' : '100%');
        el.style.setProperty('--leader-angle', Math.atan2(dy, dx) + 'rad');
        el.style.setProperty('--leader-length', Math.max(0, Math.hypot(dx, dy) - 5) + 'px');
      });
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
