import { labelLayout, rectsOverlap, type LabelAnchor, type Rect, type Size } from '../../ui/explore/labelLayout';
import type { BodyCategory } from '../../core/catalog/schema';
import type { ViewId } from '../../state/viewStore';

export interface LabelBox {
  id: string;
  left: number;
  top: number;
  width: number;
  height: number;
  priority: number;
  moonOf?: string;
  /** Projected radii for the selected body and its moons. */
  discPx?: number;
  ringsPx?: number;
  /** A label hidden by the scene (e.g. a satellite inside its parent's disc): never shown, never blocks others. */
  hidden?: boolean;
  /** The selected body's label: always shown, never decluttered (carry-over row 87). */
  pinned?: boolean;
}

/** Greedy declutter: highest priority first; a label shows if it overlaps no label already shown. */
export function resolveOverlaps(boxes: readonly LabelBox[], paddingPx = 4, cover: readonly LabelBox[] = [], previous: ReadonlySet<string> = new Set()): Set<string> {
  const ordered = boxes.filter((b) => !b.hidden).sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || b.priority - a.priority || a.id.localeCompare(b.id));
  const accepted: LabelBox[] = [];
  const hit = (a: LabelBox, b: LabelBox, paddingPx: number) =>
    a.left - paddingPx < b.left + b.width && b.left - paddingPx < a.left + a.width && a.top - paddingPx < b.top + b.height && b.top - paddingPx < a.top + a.height;
  for (const box of ordered) {
    if (box.pinned) {
      accepted.push(box);
      continue;
    }
    if (cover.some(panel => hit(panel, box, 0))) continue;
    // A hidden label needs a little extra space before it reappears.
    const gap = paddingPx + (previous.size && !previous.has(box.id) ? 4 : 0);
    if (!accepted.some(a => hit(a, box, gap))) accepted.push(box);
  }
  return new Set(accepted.map((b) => b.id));
}

/**
 * Selected, then hovered, then by category (a hovered moon still yields to planets): planets before the Sun, so the Sun's label (drawn among the inner planets in the
 * overview) gives way to them (carry-over row 90), then dwarf planets, moons and small bodies. Within a category the larger
 * drawn body wins; the size is rounded to whole pixels so float noise between equally inflated bodies does not decide it.
 */
export function labelPriority(input: { selected: boolean; hovered: boolean; pixelRadius: number; category?: BodyCategory }): number {
  const categoryRank = { planet: 5, star: 4, 'dwarf-planet': 3, moon: 2, asteroid: 1, comet: 1, spacecraft: 0 };
  const rank = input.category ? categoryRank[input.category] : 0;
  const hoverBoost = input.category === 'moon' ? 1e5 : 1e6;
  return rank * 1e5 + (input.selected ? 1e7 : 0) + (input.hovered ? hoverBoost : 0) + Math.round(Math.min(input.pixelRadius, 99999));
}

/**
 * The labels the declutter shows (useLabelDeclutter calls this every tick). Every view, Top-down included, declutters the
 * same way: overlapping labels give way by priority, with hysteresis and the panels as cover (ruling R6).
 */
export function declutterLabels(boxes: readonly LabelBox[], cover: readonly LabelBox[], previous: ReadonlySet<string>, _view: ViewId): Set<string> {
  return resolveOverlaps(boxes, 4, cover, previous);
}

/**
 * Whether the scene hides a body's label this frame, before the declutter: no position at this date, or Explore. Outside
 * Top-down a satellite drawn inside its parent's disc hides its label too; Top-down gives every body a label (spec §9).
 */
export function sceneHidesLabel(input: { view: ViewId; bodyHidden: boolean; unknown: boolean; exploring: boolean }): boolean {
  return input.unknown || input.exploring || (input.bodyHidden && input.view !== 'top');
}

const toRect = (b: LabelBox): Rect => ({ left: b.left, top: b.top, right: b.left + b.width, bottom: b.top + b.height });

/** The pill normally sits 16 px below its body's projected centre (.body-label). */
const centre = (b: LabelBox) => ({ x: b.left + b.width / 2, y: b.top + b.height / 2 - 16 });

/** Spread a selected planet's moons to either side, using the Surface pin layout to avoid the panels. */
export function placeMoonLabels(boxes: LabelBox[], cover: LabelBox[], viewport: Size, previous: ReadonlySet<string>, view: ViewId) {
  const planet = boxes.find(b => b.pinned && !b.hidden);
  const moons = planet ? boxes.filter(b => !b.hidden && b.moonOf === planet.id) : [];
  const offsets = new Map<string, { x: number; y: number }>();
  if (!planet || view === 'ground') return offsets;

  const parent = centre(planet);
  // Keep the caption clear of the rings where possible, then try the globe alone.
  // Prefer a centred caption for a lone moon when it fits.
  const belowDisc = (body: LabelBox, satellites: LabelBox[]) => {
    if (!body.discPx || (!body.ringsPx && body.discPx <= 4)) return;
    const origin = centre(body);
    const nearby = satellites.map(centre).filter(m => Math.abs(m.x - origin.x) <= body.width / 2 + 8);
    nearby.sort((a, b) => a.y - b.y);
    const radii = body.ringsPx ? [body.ringsPx, body.discPx] : [body.discPx];
    for (const radius of radii) {
      let top = Math.ceil(origin.y + radius + 8);
      for (const moon of nearby) {
        if (moon.y >= top - 8 && moon.y <= top + body.height + 8) top = Math.ceil(moon.y + 9);
      }
      if (top <= body.top || top + body.height > viewport.height) continue;
      const rect = toRect({ ...body, top });
      if (cover.some(panel => rectsOverlap(rect, toRect(panel)))) continue;
      offsets.set(body.id, { x: 0, y: top - body.top });
      body.top = top;
      break;
    }
  };
  belowDisc(planet, moons);
  if (!moons.length) return offsets;
  if (moons.length === 1) {
    const moon = moons[0]!;
    const originalTop = moon.top;
    belowDisc(moon, []);
    // Near conjunction the centred Moon caption can collide with Earth's even at Fit.
    // In Top-down, fall back to the same side placement as a multi-moon system.
    if (view !== 'top' || resolveOverlaps([planet, moon], 8, cover).has(moon.id)) return offsets;
    moon.top = originalTop;
    offsets.delete(moon.id);
  }
  const anchors: LabelAnchor[] = moons.map(moon => {
    const { x, y } = centre(moon);
    return { id: moon.id, x, y, side: x < parent.x ? 'left' : 'right', priority: moon.priority, full: moon, collapsed: moon };
  });
  // Keep the selected planet's pill clear of moons passing just below its disc.
  if (!offsets.has(planet.id) && anchors.some(a => Math.abs(a.x - parent.x) < planet.width / 2 && a.y >= planet.top - 4 && a.y <= planet.top + planet.height + 4)) {
    // Leave a row between the disc and its caption for the moon and its leader.
    const shift = 2 * (planet.height + 6);
    const moved = { ...planet, top: planet.top + shift };
    if (moved.top + moved.height <= viewport.height && !cover.some(panel => rectsOverlap(toRect(moved), toRect(panel)))) {
      planet.top = moved.top;
      offsets.set(planet.id, { x: 0, y: shift });
    }
  }

  const others = boxes.filter(b => b.moonOf !== planet.id);
  const visible = declutterLabels(others, cover, previous, view);
  const reserved = [...cover, ...others.filter(b => visible.has(b.id))].map(toRect);
  const labels = labelLayout(anchors, viewport, reserved, {
    body: { ...parent, r: 24 }, lead: 20, gap: 9, maxShiftFraction: 0.1, sameSideOnly: true,
  });
  labels.forEach(({ rect, mode }, i) => {
    const box = moons[i]!;
    if (mode === 'hidden') {
      box.hidden = true;
      return;
    }
    offsets.set(box.id, { x: rect.left - box.left, y: rect.top - box.top });
    box.left = rect.left;
    box.top = rect.top;
  });
  return offsets;
}
