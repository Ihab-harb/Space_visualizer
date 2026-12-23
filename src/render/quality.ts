import type { Tier } from '../core/catalog/schema';

export type QualityLevel = 'high' | 'medium' | 'low';
export type QualityMode = 'auto' | QualityLevel;

export const LEVELS_LOW_TO_HIGH: readonly QualityLevel[] = ['low', 'medium', 'high'];

export interface ExhibitPreset {
  shadowMapSize: 0 | 512 | 1024 | 2048;
  glass: 'refract' | 'fresnel' | 'off';
  dof: 'strong' | 'off';
  transmissionScale: number;
}

export const EXHIBIT_PRESETS: Record<QualityLevel, ExhibitPreset> = {
  high: { shadowMapSize: 2048, glass: 'refract', dof: 'strong', transmissionScale: 0.5 },
  medium: { shadowMapSize: 1024, glass: 'fresnel', dof: 'off', transmissionScale: 0 },
  low: { shadowMapSize: 0, glass: 'fresnel', dof: 'off', transmissionScale: 0 },
};

export const MEDIUM_LADDER: readonly Partial<ExhibitPreset>[] = [
  { shadowMapSize: 512 }, { shadowMapSize: 0 }, { glass: 'off' },
];
export const EXHIBIT_MEDIUM_STEP = 0;

export function exhibitPresetFor(level: QualityLevel, ladderStep = EXHIBIT_MEDIUM_STEP): ExhibitPreset {
  if (level !== 'medium' || ladderStep < 1) return EXHIBIT_PRESETS[level];
  return Object.assign({}, EXHIBIT_PRESETS.medium, ...MEDIUM_LADDER.slice(0, ladderStep));
}

export interface QualityPreset {
  maxPixelRatio: number;
  /** [widthSegments, heightSegments] for body spheres. */
  sphereSegments: readonly [number, number];
  maxTier: Tier;
  atmosphereSamples: number;
  bloomLevels: number;
  /** Depth of field, grain, chromatic aberration and streaks. */
  detailFx: 'full' | 'light' | 'off';
  sunRays: boolean;
  /** Scale of the offscreen flare target. At one the flare runs directly in the composer pass. */
  flareResolutionScale: number;
  /** Explore Fields: magnetic longitudes each shell is drawn at, and particles per track (0: none). */
  fieldLongitudes: number;
  fieldParticles: number;
  /** MSAA samples on the composer's input buffer. */
  multisampling: 0 | 2 | 4;
  /** Resolution scale of the god rays' internal render targets. */
  raysResolutionScale: number;
  /** Resolution scale of the depth of field's circle-of-confusion and bokeh targets. */
  dofResolutionScale: number;
  /** Depth of field pass (needs detailFx on). */
  dof: boolean;
  /** Anamorphic streaks pass (needs detailFx on). */
  streaks: boolean;
}

/** Spec §5 quality table. */
export const PRESETS: Record<QualityLevel, QualityPreset> = {
  high: { maxPixelRatio: 2, sphereSegments: [192, 96], maxTier: '8k', atmosphereSamples: 16, bloomLevels: 8, detailFx: 'full', sunRays: true, flareResolutionScale: 1, fieldLongitudes: 8, fieldParticles: 3, multisampling: 4, raysResolutionScale: 0.5, dofResolutionScale: 0.5, dof: true, streaks: true },
  medium: { maxPixelRatio: 1.25, sphereSegments: [96, 48], maxTier: '2k', atmosphereSamples: 8, bloomLevels: 5, detailFx: 'light', sunRays: true, flareResolutionScale: 0.25, fieldLongitudes: 8, fieldParticles: 2, multisampling: 0, raysResolutionScale: 0.5, dofResolutionScale: 0.5, dof: false, streaks: false },
  low: { maxPixelRatio: 1, sphereSegments: [48, 24], maxTier: '1k', atmosphereSamples: 4, bloomLevels: 3, detailFx: 'off', sunRays: false, flareResolutionScale: 1, fieldLongitudes: 4, fieldParticles: 0, multisampling: 0, raysResolutionScale: 0.5, dofResolutionScale: 0.5, dof: false, streaks: false },
};

export function pixelRatioFor(level: QualityLevel, devicePixelRatio: number): number {
  return Math.min(devicePixelRatio, PRESETS[level].maxPixelRatio);
}

/** Phones (coarse pointer and a narrow viewport) start at Low. */
export function initialLevel(env: { coarsePointer: boolean; viewportWidth: number }): QualityLevel {
  return env.coarsePointer && env.viewportWidth < 900 ? 'low' : 'high';
}

const MODE_CYCLE: readonly QualityMode[] = ['auto', 'high', 'medium', 'low'];
export function nextMode(mode: QualityMode): QualityMode {
  return MODE_CYCLE[(MODE_CYCLE.indexOf(mode) + 1) % MODE_CYCLE.length]!;
}

export function stepDown(level: QualityLevel): QualityLevel {
  return LEVELS_LOW_TO_HIGH[Math.max(0, LEVELS_LOW_TO_HIGH.indexOf(level) - 1)]!;
}
export function stepUp(level: QualityLevel): QualityLevel {
  return LEVELS_LOW_TO_HIGH[Math.min(LEVELS_LOW_TO_HIGH.length - 1, LEVELS_LOW_TO_HIGH.indexOf(level) + 1)]!;
}

export function parseQualityMode(s: string | null): QualityMode | undefined {
  return s !== null && (MODE_CYCLE as readonly string[]).includes(s) ? (s as QualityMode) : undefined;
}

/** Canvas pixel ratio for a level on this device; the single source for the Canvas dpr prop. */
export function canvasDpr(level: QualityLevel, devicePixelRatio: number | undefined): number {
  return pixelRatioFor(level, devicePixelRatio && devicePixelRatio > 0 ? devicePixelRatio : 1);
}

export type PassId = 'bloom' | 'rays' | 'flare' | 'streaks' | 'dof' | 'exposure' | 'tonemap' | 'chromatic' | 'vignette' | 'grain';

/**
 * Post-processing passes the composer mounts, in render order (plan Global Constraints). Effects off keeps bloom and a
 * neutral tone map. Depth of field is mounted whenever the level has detail effects and the preset's `dof` is on, selected body or not: without a
 * selection EffectsStack makes it neutral (blend opacity 0), so selecting never rebuilds the composer (ruling I6).
 */
export function activePasses(level: QualityLevel, effects: boolean): PassId[] {
  return passesFor(PRESETS[level], effects);
}

export function passesFor(p: QualityPreset, effects: boolean): PassId[] {
  if (!effects) return ['bloom', 'tonemap'];
  const detail = p.detailFx !== 'off';
  const out: PassId[] = ['bloom'];
  if (p.sunRays) out.push('rays', 'flare');
  if (detail && p.streaks) out.push('streaks');
  if (detail && p.dof) out.push('dof');
  out.push('exposure', 'tonemap');
  if (detail) out.push('chromatic');
  out.push('vignette');
  if (detail) out.push('grain');
  return out;
}
