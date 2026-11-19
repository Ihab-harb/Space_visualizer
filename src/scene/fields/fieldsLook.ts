import type { Fields } from '../../core/details/schema';

/**
 * Look constants of the Fields view (M2b.4b spec §5). Everything here is illustrative: the shape of the lines, the tail,
 * the particles, the magnetopause surface and the aurora colours carry no data. Only the axis, the nose distance and a
 * quoted auroral latitude come from the cited facts. Tuned on the Task 5 screenshots.
 */

/** Magnetic longitudes a shell is drawn at, on High and Medium (Low draws half; `PRESETS.fieldLongitudes`). */
export const FIELD_LONGITUDES = 8;
/** Segments per field line, foot to foot. */
export const FIELD_LINE_STEPS = 64;
/** Shells at or beyond this apex distance (body radii) are stretched into the night-side tail when there is a magnetopause. */
export const TAIL_SHELL = 5;
/** How far the anti-sunward part of a tail shell is stretched, at its far end. */
export const TAIL_STRETCH = 3;
/** The magnetopause tail ends at this many nose distances from the body; it fades out before it ends. */
export const TAIL_LENGTH = 3;
/** The Sun direction (body frame) may move this far before the lines and particles are rebuilt. */
export const SUN_REBUILD_RAD = (1 * Math.PI) / 180;

/**
 * Field lines: the body's colour near the planet (its saturation raised so pale colours still read), turning to a cool
 * tint outward; brighter near the planet, fading outward.
 */
export const LINE_LOOK = {
  coolTint: '#7cc8ff',
  /** How far the outer colour is moved from the body's colour to the cool tint (0 to 1). */
  tintMix: 0.75,
  /** HSL saturation of the inner colour is raised to at least this. */
  innerSaturation: 0.55,
  /** Brightness at the surface and at the outermost drawn shell (and beyond, in the tail). */
  inner: 0.55,
  outer: 0.08,
  /**
   * Many lines meet near a body whose field is framed wide (Jupiter): the inner brightness is scaled by
   * sqrt(densityShell / outermost shell), never below densityFloor, so the lines' feet do not add up to a white knot.
   */
  densityShell: 10,
  densityFloor: 0.3,
} as const;

/** Particles flowing along the lines toward the poles. */
export const PARTICLE_LOOK = {
  color: '#bfe6ff',
  opacity: 0.85,
  /** Sprite diameter in CSS pixels. */
  sizePx: 2.6,
  /** Track cycles per second for a track one body radius long; longer tracks run slower in cycles, faster in radii. */
  speed: 0.32,
} as const;

/** Points a particle track is resampled to (by arc length), apex to foot. */
export const TRACK_POINTS = 48;

/** The magnetopause: a faint translucent shell with a brighter Fresnel edge. */
export const MAGNETOPAUSE_LOOK = {
  color: '#7fb8ff',
  /** Face-on opacity and the extra opacity at the grazing edge. */
  base: 0.004,
  rim: 0.09,
  rimPower: 3.5,
  /** Segments around the Sun line and along it. */
  around: 72,
  along: 48,
} as const;

/** Aurora colours. Earth is green with a red fringe; the giants are a pale violet. */
export const AURORA_LOOK = {
  earth: { core: '#5cff9a', fringe: '#ff5a5a' },
  giant: { core: '#c9a6ff', fringe: '#c9a6ff' },
} as const;
/** Magnetic latitude of an oval whose latitude no source states; the card then says "position illustrative". */
export const AURORA_DEFAULT_LAT_DEG = 70;
/** Width of a band whose extent no source states (degrees of magnetic latitude). */
export const AURORA_DEFAULT_WIDTH_DEG = 5;
/** The soft glow beyond each edge of the band (degrees of magnetic latitude). */
export const AURORA_SOFT_DEG = 2.5;
/** The band is drawn this far off the flattened surface (1 %). */
export const AURORA_LIFT = 1.01;
/** Segments around an oval. */
export const AURORA_STEPS = 160;
/** Shimmer speed (radians of phase per second) and depth (0 none, 1 full). */
export const SHIMMER = { speed: 0.5, depth: 0.3 } as const;
/** Aurora brightness. */
export const AURORA_GAIN = 1.4;

export interface AuroraBand {
  fromDeg: number;
  toDeg: number;
  /** The latitude comes from a quoted sentence (otherwise its position is illustrative). */
  quoted: boolean;
}

/** Where the oval is drawn, in magnetic latitude: the quoted range, a quoted latitude centred in the default width, or the default. */
export function auroraBand(fields: Fields): AuroraBand | null {
  if (!fields.aurora) return null;
  const quoted = fields.auroraLatitude;
  if (quoted && quoted.to !== null) return { fromDeg: Math.min(quoted.from, quoted.to), toDeg: Math.max(quoted.from, quoted.to), quoted: true };
  const centre = quoted ? quoted.from : AURORA_DEFAULT_LAT_DEG;
  return { fromDeg: centre - AURORA_DEFAULT_WIDTH_DEG / 2, toDeg: centre + AURORA_DEFAULT_WIDTH_DEG / 2, quoted: !!quoted };
}

export function auroraLook(bodyId: string): { core: string; fringe: string } {
  return bodyId === 'earth' ? { ...AURORA_LOOK.earth } : { ...AURORA_LOOK.giant };
}
