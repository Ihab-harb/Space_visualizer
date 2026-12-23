import type { Body } from '../../core/catalog/schema';
import type { Vec3 } from '../../core/math/vec3';
import { rayPlaneRadius } from '../../core/shadows/eclipse';
import type { GeometryView } from '../../state/exploreStore';
import { interiorOpen } from '../interior/exploreFrame';

/** Ring radii in units of the planet's equatorial radius (the object-space unit of the body mesh). */
export function ringRadii(body: Body): { inner: number; outer: number } | null {
  const rings = body.imagery?.rings;
  if (!rings) return null;
  const inner = rings.innerKm.value;
  const outer = rings.outerKm.value;
  if (typeof inner !== 'number') throw new Error(`Body ${body.id}: imagery.rings.innerKm must be a number, got ${typeof inner}.`);
  if (typeof outer !== 'number') throw new Error(`Body ${body.id}: imagery.rings.outerKm must be a number, got ${typeof outer}.`);
  const eq = body.shape.equatorialRadiusKm;
  return { inner: inner / eq, outer: outer / eq };
}

/** Ring-profile coordinate (0 inner edge, 1 outer edge) where sunlight reaching `point` crossed the ring plane. */
export function ringShadowCoord(point: Vec3, sunDir: Vec3, inner: number, outer: number): number | null {
  const r = rayPlaneRadius(point, sunDir);
  if (r === null || r < inner || r > outer) return null;
  return (r - inner) / (outer - inner);
}

// The radial profile stores tint × relative albedo directly, without an sRGB transfer function.
// Both the visible rings and their shadows share this full-resolution texture.
export const RING_TEXTURE_OPTIONS = { maxTier: '2k', srgb: false, mipmaps: false } as const;

export const MIN_RING_MU = 0.05;

/**
 * Most profile texels summed for one pixel. A ring a few pixels wide squeezes hundreds of texels into each pixel, and
 * summing all 2,048 made the far rings of Saturn and Uranus cost 0.6 ms in every view that has them in frame.
 */
export const RING_MAX_SAMPLES = 128;

/** Texels covered by each sample for a pixel that spans `footprint` texels: 1 (the exact sum) until the cap is reached. */
export function ringSampleStep(footprint: number): number {
  return Math.max(1, Math.ceil(footprint / RING_MAX_SAMPLES));
}

/** Optical depth is measured perpendicular to the ring plane. Mirrors the slant correction in RingShell. */
export function ringOpacity(opticalDepth: number, mu: number): number {
  return 1 - Math.exp(-opticalDepth / Math.max(Math.abs(mu), MIN_RING_MU));
}

/** The camera sees the lit face when it is on the same side of the ring plane as the Sun. */
export function ringFaceLighting(sunDirObj: Vec3, camDirObj: Vec3): { litFace: boolean; mu0: number; mu: number } {
  return { litFace: sunDirObj[2] * camDirObj[2] >= 0, mu0: Math.abs(sunDirObj[2]), mu: Math.abs(camDirObj[2]) };
}

/** Rings show unless their own body is opened in an interior view (Fields keeps them), so they never cross the cut (spec §6). */
export function ringsVisible(bodyId: string, explore: { bodyId: string; progress: number; view: GeometryView } | null): boolean {
  return !(explore && explore.bodyId === bodyId && interiorOpen(explore));
}
