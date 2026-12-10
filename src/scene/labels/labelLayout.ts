import type { BodyCategory } from '../../core/catalog/schema';
import type { ViewId } from '../../state/viewStore';

export interface LabelBox {
  id: string;
  left: number;
  top: number;
  width: number;
  height: number;
  priority: number;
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
 * Selected, then hovered, then by category: planets before the Sun, so the Sun's label (drawn among the inner planets in the
 * overview) gives way to them (carry-over row 90), then dwarf planets, moons and small bodies. Within a category the larger
 * drawn body wins; the size is rounded to whole pixels so float noise between equally inflated bodies does not decide it.
 */
export function labelPriority(input: { selected: boolean; hovered: boolean; pixelRadius: number; category?: BodyCategory }): number {
  const categoryRank = { planet: 5, star: 4, 'dwarf-planet': 3, moon: 2, asteroid: 1, comet: 1, spacecraft: 0 };
  const rank = input.category ? categoryRank[input.category] : 0;
  return rank * 1e5 + (input.selected ? 1e7 : 0) + (input.hovered ? 1e6 : 0) + Math.round(Math.min(input.pixelRadius, 99999));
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
