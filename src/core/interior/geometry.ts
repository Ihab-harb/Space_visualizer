import type { GeometryView } from '../../state/exploreStore';
import { resolveLayerRanges } from '../details/checks';
import type { InteriorLayer } from '../details/schema';

export interface DrawnLayer {
  id: string;
  name: string;
  /** Radii as fractions of the body's drawn radius (1 = surface), outer > inner. */
  outer: number;
  inner: number;
  /** Soft band widths (fraction of radius) where a bound is a range; 0 for a sharp boundary. */
  outerBand: number;
  innerBand: number;
  /** Drawn thicker than scale (spec section 6, under 1.2 % of the radius). */
  thickened: boolean;
  /** Under 0.5 % of the radius before any thickening (the Earth's crust): too thin to read at true scale. */
  tiny: boolean;
  sizeKind: 'cited' | 'estimate' | 'illustrative';
  state: InteriorLayer['state'];
  /** The outer boundary is gradual (a cited dilute or diffuse core): drawn as a soft band, never as a line. */
  gradual: boolean;
}

/**
 * Width of the soft band drawn across a gradual boundary (fraction of the radius, centred on the stated bound). The sources
 * say only that there is no sharp edge, so the width is illustrative (tuned on the Explore screenshots). It never exceeds
 * either layer it joins, and a wider cited range keeps its own band.
 */
export const GRADUAL_BAND = 0.12;

/** A layer thinner than this fraction of the radius is flagged `tiny`. */
export const TINY_LAYER = 0.005;

/** Smallest gap kept between two radii so a layer never collapses to nothing. */
const TINY = 1e-6;
/**
 * Exploded spacing (spec §6, mockup B; tuned on the Task 8 screenshots). Each cap lifts clear of the dome below it, so
 * EXPLODE_REVEAL of that dome's height shows under the cap's open base, plus EXPLODE_MARGIN of clear space; the cap above
 * the innermost sphere clears the whole sphere. The outermost shell lifts at most EXPLODE_MAX radii in total (spacing
 * shrinks evenly past that). Body radii.
 */
export const EXPLODE_REVEAL = 0.8;
export const EXPLODE_MARGIN = 0.08;
export const EXPLODE_MAX = 1.8;

const clamp01 = (x: number) => (Number.isFinite(x) ? Math.min(1, Math.max(0, x)) : 0);

/**
 * The shells to draw, outside in. A range bound draws at its midpoint with a soft band; a layer thinner than `minThickness`
 * (default 1.2 % of the radius) is thickened by moving its inner bound inward, never past the layers below it. The layers
 * tile the radius: each shared boundary is drawn where the layer above ends.
 */
export function drawnLayers(layers: readonly InteriorLayer[], bodyRadiusKm: number, opts: { minThickness?: number } = {}): DrawnLayer[] {
  if (!(bodyRadiusKm > 0) || !Number.isFinite(bodyRadiusKm) || layers.length === 0) return [];
  const minThickness = opts.minThickness ?? 0.012;
  const ranges = resolveLayerRanges(layers, bodyRadiusKm);
  const n = layers.length;
  const out: DrawnLayer[] = [];
  let ceiling = 1;
  layers.forEach((layer, i) => {
    const range = ranges[i]!;
    const floor = (n - 1 - i) * TINY;
    // Layers tile the radius: below the first, a layer's top is the bottom of the layer above. The sources round shared
    // boundaries independently (the check allows max(40 km, 0.5 %)); a gap left open would show the background as a seam.
    const outer = i === 0 ? Math.max(floor + TINY, Math.min(clamp01((range.outer.min + range.outer.max) / 2 / bodyRadiusKm), ceiling)) : Math.max(floor + TINY, ceiling);
    // The last layer is the centre sphere: it always reaches the centre, whatever its stated inner bound says.
    let inner = i === n - 1 ? 0 : Math.max(floor, Math.min(clamp01((range.inner.min + range.inner.max) / 2 / bodyRadiusKm), outer - TINY));
    const tiny = outer - inner < TINY_LAYER;
    let thickened = false;
    if (outer - inner < minThickness) {
      inner = i === n - 1 ? 0 : Math.max(floor, outer - minThickness);
      thickened = true;
    }
    const sizeKind = range.shared || layer.sizeKind === 'illustrative' ? 'illustrative' : layer.sizeKind === 'estimate' ? 'estimate' : 'cited';
    const band = (r: { min: number; max: number }) => (range.shared ? 0 : Math.min(outer - inner, Math.max(0, (r.max - r.min) / bodyRadiusKm)));
    out.push({ id: layer.id, name: layer.name, outer, inner, outerBand: band(range.outer), innerBand: i === n - 1 ? 0 : band(range.inner), thickened, tiny, sizeKind, state: layer.state, gradual: i > 0 && !!layer.gradual });
    ceiling = inner;
  });
  // A gradual boundary is soft on both sides: the layer's top and the bottom of the layer above share one band.
  for (let i = 1; i < out.length; i++) {
    const cur = out[i]!;
    const above = out[i - 1]!;
    if (!cur.gradual) continue;
    const width = Math.min(GRADUAL_BAND, cur.outer - cur.inner, above.outer - above.inner);
    cur.outerBand = Math.max(cur.outerBand, width);
    above.innerBand = Math.max(above.innerBand, width);
  }
  return out;
}

/**
 * How far each layer lifts along screen-up, in body radii. Zero at progress 0; the outermost lifts most, the innermost (a
 * whole sphere) stays. Built from the inside out: each gap is what the dome below needs to show (see EXPLODE_REVEAL).
 */
export function explodeOffsets(layers: readonly DrawnLayer[], progress: number): number[] {
  const p = clamp01(progress);
  const n = layers.length;
  const full = new Array<number>(n).fill(0);
  for (let i = n - 2; i >= 0; i--) {
    const below = layers[i + 1]!;
    full[i] = full[i + 1]! + (i + 1 === n - 1 ? below.outer : below.outer * EXPLODE_REVEAL) + EXPLODE_MARGIN;
  }
  const fit = n > 1 && full[0]! > EXPLODE_MAX ? EXPLODE_MAX / full[0]! : 1;
  return full.map((o) => p * o * fit);
}

/** What each view shows at an animation progress (0 to 1): whether the wedge is cut away and how far the shells are exploded. */
export function sectionVisible(view: GeometryView, progress: number): { cut: boolean; explode: number } {
  const p = clamp01(progress);
  if (view === 'exploded') return { cut: false, explode: p };
  if (view === 'section') return { cut: p > 0, explode: 0 };
  return { cut: false, explode: 0 };
}
