import { describe, expect, it } from 'vitest';
import { declutterLabels, labelPriority, placeMoonLabels, resolveOverlaps, sceneHidesLabel, type LabelBox } from './labelLayout';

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
  it('keeps the planet label when a moon overlaps it, even on hover', () => {
    const planet = box('jupiter', 0, 0, labelPriority({ category: 'planet', selected: false, hovered: false, pixelRadius: 5 }));
    const moon = box('io', 2, 0, labelPriority({ category: 'moon', selected: false, hovered: true, pixelRadius: 8 }));
    expect([...resolveOverlaps([moon, planet])]).toEqual(['jupiter']);
  });
  it('places the Galilean moons clear of Jupiter and the header at the reference camera', () => {
    const planet = { ...box('jupiter', 522, 364, 10), width: 236, pinned: true };
    const moon = (id: string, x: number, y: number, width: number) =>
      ({ ...box(id, x, y, 2), width, moonOf: 'jupiter' });
    const boxes = [planet, moon('io', 528, 376, 116), moon('europa', 592, 347, 152),
      moon('ganymede', 555, 339, 185), moon('callisto', 189, 374, 175)];
    const cover = [{ ...box('header', 16, 16, 0), width: 520, height: 330 }];
    const previous = new Set(['jupiter']);
    const offsets = placeMoonLabels(boxes, cover, { width: 1280, height: 720 }, previous, 'orbit');
    expect(offsets.size).toBe(5);
    expect(declutterLabels(boxes, cover, previous, 'orbit')).toEqual(new Set(boxes.map(b => b.id)));
    expect(planet.top).toBeGreaterThan(376);
  });
  it('moves a lone moon away from its parent caption in Top-down Fit', () => {
    const earth = { ...box('earth', 818, 401, 10), width: 180, pinned: true, discPx: 4 };
    const moon = { ...box('moon', 950, 411, 2), width: 155, moonOf: 'earth', discPx: 3 };
    const boxes = [earth, moon];
    const previous = new Set(['earth']);
    expect(declutterLabels(boxes, [], previous, 'top').has('moon')).toBe(false);
    const offsets = placeMoonLabels(boxes, [], { width: 1280, height: 720 }, previous, 'top');
    expect(offsets.has('moon')).toBe(true);
    expect(declutterLabels(boxes, [], previous, 'top')).toEqual(new Set(['earth', 'moon']));
  });
  it('leaves the selected disc and its single moon clear, unless a panel blocks the move', () => {
    const pluto = { ...box('pluto', 150, 205, 10), pinned: true, discPx: 16 };
    const charon = { ...box('charon', 260, 305, 2), moonOf: 'pluto', discPx: 8 };
    const viewport = { width: 390, height: 500 };
    const bar = { ...box('bar', 0, 330, 0), width: 390 };
    const moved = placeMoonLabels([pluto, { ...charon }], [bar], viewport, new Set(), 'orbit');
    expect(pluto.top).toBe(224);
    expect(moved.has('charon')).toBe(false);
    placeMoonLabels([{ ...pluto, top: 205 }, charon], [], viewport, new Set(), 'orbit');
    expect(charon.top).toBe(316);
  });
  it('moves a ringed planet label below the rings, or below the disc if the bar blocks it', () => {
    const planet = { ...box('uranus', 522, 364, 10), width: 236, height: 24, pinned: true, discPx: 100, ringsPx: 200 };
    const viewport = { width: 1280, height: 720 };
    const moved = (cover: LabelBox[]) => {
      const label = { ...planet };
      placeMoonLabels([label], cover, viewport, new Set(), 'orbit');
      return label.top;
    };
    expect(moved([])).toBeGreaterThan(560);
    const bar = { ...box('bar', 0, 550, 0), width: 1280, height: 170 };
    expect(moved([bar])).toBeGreaterThan(460);
    expect(moved([bar])).toBeLessThan(526);
    expect(moved([{ ...bar, top: 400, height: 320 }])).toBe(planet.top);
  });
  it('keeps Saturn’s shifted caption off Titan near the bottom edge of the rings', () => {
    const saturn = { ...box('saturn', 523, 364, 10), width: 234, height: 24, pinned: true, discPx: 15, ringsPx: 34 };
    const titan = { ...box('titan', 455, 415, 2), width: 160, height: 24, moonOf: 'saturn' };
    placeMoonLabels([saturn, titan], [], { width: 1280, height: 720 }, new Set(), 'orbit');
    expect(saturn.top).toBeGreaterThan(411 + 8);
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
  it('declutters Top-down by priority too: selected first, then category, then size, with hysteresis and panel cover', () => {
    const panel = { id: '', left: 500, top: 0, width: 100, height: 100, priority: 0 };
    const p = (category: 'planet' | 'star' | 'moon', pixelRadius: number, selected = false) => labelPriority({ selected, hovered: false, pixelRadius, category });
    const earth = box('earth', 100, 100, p('planet', 3));
    const mars = box('mars', 110, 104, p('planet', 2));
    const sun = box('sun', 120, 100, p('star', 9));
    const under = box('jupiter', 520, 20, p('planet', 8));
    expect([...declutterLabels([earth, mars, sun, under], [panel], new Set(), 'top')]).toEqual(['earth']);
    // The selected label wins its pile.
    const selectedMars: LabelBox = { ...mars, priority: p('planet', 2, true), pinned: true };
    expect([...declutterLabels([earth, selectedMars, sun], [], new Set(), 'top')]).toEqual(['mars']);
    // Hysteresis as in the other views: a hidden label needs 4 more pixels of room to come back.
    const near = [box('earth', 0, 0, p('planet', 3)), box('moon', 86, 0, p('moon', 1))];
    expect(declutterLabels(near, [], new Set(['earth']), 'top').has('moon')).toBe(false);
    expect(declutterLabels(near, [], new Set(['earth', 'moon']), 'top').has('moon')).toBe(true);
  });
  it('labels every body in Top-down: a moon drawn inside its parent keeps its label (it still declutters)', () => {
    expect(sceneHidesLabel({ view: 'top', bodyHidden: true, unknown: false, exploring: false })).toBe(false);
    expect(sceneHidesLabel({ view: 'orbit', bodyHidden: true, unknown: false, exploring: false })).toBe(true);
    expect(sceneHidesLabel({ view: 'top', bodyHidden: false, unknown: true, exploring: false })).toBe(true);
    expect(sceneHidesLabel({ view: 'top', bodyHidden: false, unknown: false, exploring: true })).toBe(true);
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
