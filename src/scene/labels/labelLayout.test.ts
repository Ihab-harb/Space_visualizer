import { describe, expect, it } from 'vitest';
import { labelPriority, resolveOverlaps, type LabelBox } from './labelLayout';

const box = (id: string, left: number, top: number, priority: number): LabelBox => ({ id, left, top, width: 80, height: 22, priority });

describe('label decluttering', () => {
  it('keeps the highest-priority label in an overlapping cluster', () => {
    const shown = resolveOverlaps([box('mercury', 100, 100, 1), box('venus', 120, 104, 2), box('earth', 130, 108, 5)]);
    expect([...shown]).toEqual(['earth']);
  });
  it('keeps labels that do not overlap', () => {
    expect(resolveOverlaps([box('a', 0, 0, 1), box('b', 200, 0, 1), box('c', 0, 200, 1)]).size).toBe(3);
  });
  it('is deterministic for equal priorities', () => {
    expect([...resolveOverlaps([box('venus', 0, 0, 1), box('mars', 10, 0, 1)])]).toEqual(['mars']);
  });
  it('ranks selected over hovered over size', () => {
    const sel = labelPriority({ selected: true, hovered: false, pixelRadius: 1 });
    const hov = labelPriority({ selected: false, hovered: true, pixelRadius: 500 });
    const big = labelPriority({ selected: false, hovered: false, pixelRadius: 400 });
    const small = labelPriority({ selected: false, hovered: false, pixelRadius: 3 });
    expect(sel).toBeGreaterThan(hov);
    expect(hov).toBeGreaterThan(big);
    expect(big).toBeGreaterThan(small);
  });
  it('ignores labels marked hidden, so they neither show nor block others', () => {
    const hiddenTop: LabelBox = { id: 'moon', left: 0, top: 0, width: 50, height: 20, priority: 99, hidden: true };
    const other: LabelBox = { id: 'earth', left: 10, top: 5, width: 50, height: 20, priority: 1 };
    const shown = resolveOverlaps([hiddenTop, other]);
    expect(shown.has('moon')).toBe(false);
    expect(shown.has('earth')).toBe(true);
  });

  it('hides labels under a panel, whatever their priority', () => {
    const panel = { id: '', left: 0, top: 0, width: 300, height: 200, priority: 0 };
    const shown = resolveOverlaps([box('earth', 100, 100, 9), box('mars', 400, 100, 1)], 4, [panel]);
    expect([...shown]).toEqual(['mars']);
  });
  it('needs four more pixels of room before a hidden label comes back (hysteresis)', () => {
    // 86 px apart: 80 px wide plus 6 px of gap, more than the 4 px padding, less than the 8 px a returning label needs.
    const boxes = [box('earth', 0, 0, 9), box('mars', 86, 0, 1)];
    expect(resolveOverlaps(boxes).has('mars')).toBe(true);
    expect(resolveOverlaps(boxes, 4, [], new Set(['earth'])).has('mars')).toBe(false);
    expect(resolveOverlaps(boxes, 4, [], new Set(['earth', 'mars'])).has('mars')).toBe(true);
    expect(resolveOverlaps([box('earth', 0, 0, 9), box('mars', 90, 0, 1)], 4, [], new Set(['earth'])).has('mars')).toBe(true);
  });
  it('shows every label in Top-down, except under a panel', () => {
    const panel = { id: '', left: 500, top: 0, width: 100, height: 100, priority: 0 };
    const shown = resolveOverlaps([box('mercury', 100, 100, 1), box('venus', 110, 104, 2), box('earth', 520, 20, 5)], 4, [panel], new Set(), true);
    expect([...shown].sort()).toEqual(['mercury', 'venus']);
  });
  it('always shows the selected label at once: no overlap, panel or hysteresis hides it', () => {
    const selected: LabelBox = { ...box('mercury', 100, 100, labelPriority({ selected: true, hovered: false, pixelRadius: 3, category: 'planet' })), pinned: true };
    const panel = { id: '', left: 90, top: 90, width: 30, height: 30, priority: 0 };
    const shown = resolveOverlaps([box('sun', 105, 102, 1e8), selected], 4, [panel], new Set(['sun']));
    expect(shown.has('mercury')).toBe(true);
    expect(shown.has('sun')).toBe(false);
  });
  it('lets the selected body, then planets, win over the Sun in the overview, so Earth shows', () => {
    const at = (id: string, left: number, priority: number) => box(id, left, 300, priority);
    const sun = at('sun', 600, labelPriority({ selected: false, hovered: false, pixelRadius: 6.0000001, category: 'star' }));
    const earth = at('earth', 640, labelPriority({ selected: false, hovered: false, pixelRadius: 3.0000002, category: 'planet' }));
    const venus = at('venus', 680, labelPriority({ selected: false, hovered: false, pixelRadius: 3.0000004, category: 'planet' }));
    // Readable scale draws the planets at the same few pixels: float noise in the size must not decide which label shows.
    expect([...resolveOverlaps([sun, earth, venus])]).toEqual(['earth']);
    const selectedSun = at('sun', 600, labelPriority({ selected: true, hovered: false, pixelRadius: 6, category: 'star' }));
    expect([...resolveOverlaps([selectedSun, earth])]).toEqual(['sun']);
    const moon = at('moon', 640, labelPriority({ selected: false, hovered: false, pixelRadius: 9, category: 'moon' }));
    expect([...resolveOverlaps([sun, moon])]).toEqual(['sun']);
  });
});
