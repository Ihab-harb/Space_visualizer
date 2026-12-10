import type { BodyCategory } from '../../core/catalog/schema';

export interface LabelBox {
  id: string;
  left: number;
  top: number;
  width: number;
  height: number;
  priority: number;
  /** A label hidden by the scene (e.g. a satellite inside its parent's disc): never shown, never blocks others. */
  hidden?: boolean;
}

/** Greedy declutter: highest priority first; a label shows if it overlaps no label already shown. */
export function resolveOverlaps(boxes: readonly LabelBox[], paddingPx = 4, cover: readonly LabelBox[] = [], previous: ReadonlySet<string> = new Set(), all = false): Set<string> {
  const ordered = boxes.filter((b) => !b.hidden).sort((a, b) => b.priority - a.priority || a.id.localeCompare(b.id));
  const accepted: LabelBox[] = [];
  const hit = (a: LabelBox, b: LabelBox, paddingPx: number) =>
    a.left - paddingPx < b.left + b.width && b.left - paddingPx < a.left + a.width && a.top - paddingPx < b.top + b.height && b.top - paddingPx < a.top + a.height;
  for (const box of ordered) {
    if (cover.some(panel => hit(panel, box, 0))) continue;
    // A hidden label needs a little extra space before it reappears.
    const gap = paddingPx + (previous.size && !previous.has(box.id) ? 4 : 0);
    if (all || !accepted.some(a => hit(a, box, gap))) accepted.push(box);
  }
  return new Set(accepted.map((b) => b.id));
}

export function labelPriority(input: { selected: boolean; hovered: boolean; pixelRadius: number; category?: BodyCategory }): number {
  const categoryRank = { star: 5, planet: 4, 'dwarf-planet': 3, moon: 2, asteroid: 1, comet: 1, spacecraft: 0 };
  const rank = input.category ? categoryRank[input.category] : 0;
  return rank * 1e5 + (input.selected ? 1e7 : 0) + (input.hovered ? 1e6 : 0) + Math.min(input.pixelRadius, 1e5);
}
