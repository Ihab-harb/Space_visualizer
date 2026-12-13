import { angleBetween, length, scale, sub, type Vec3 } from '../../core/math/vec3';
import { sunVisibleFraction } from '../../core/shadows/eclipse';
import type { BodyFrameUniforms } from './bodyUniforms';
import { ECLIPSE_TINT } from './illustrative';

type Occluder = BodyFrameUniforms['occluders'][number];

/** CPU reference for ECLIPSE in chunks.ts. Change both implementations together.
 * Distances are in true equatorial radii. toSun is the vector from the sample to the Sun.
 */
export function occluderVisibility(p: Vec3, toSun: Vec3, dSun: number, sunRadius: number, occ: Occluder) {
  const toOcc = sub(occ.posTrue, p);
  const dOcc = length(toOcc);
  if (dOcc >= dSun || dOcc <= occ.radiusTrue) return { visible: 1, umbra: 0 };
  const solar = Math.asin(Math.min(1, sunRadius / dSun));
  const angular = Math.asin(occ.radiusTrue / dOcc);
  const separation = angleBetween(toSun, toOcc);
  const umbra = angular > solar ? Math.max(0, 1 - separation / (angular - solar)) : 0;
  return { visible: sunVisibleFraction(solar, angular, separation), umbra };
}

export function eclipseLight(p: Vec3, sunPosition: Vec3, sunRadius: number, occluders: readonly Occluder[]): Vec3 {
  const toSun = sub(sunPosition, p);
  const dSun = length(toSun);
  let visAir = 1, visOther = 1, umbraAir = 0;
  for (let i = 0; i < Math.min(4, occluders.length); i++) {
    const occ = occluders[i]!;
    const { visible, umbra } = occluderVisibility(p, toSun, dSun, sunRadius, occ);
    if (occ.atmosphere) {
      visAir *= visible;
      umbraAir = Math.max(umbraAir, umbra);
    } else {
      visOther *= visible;
    }
  }
  const amount = ECLIPSE_TINT.amount * (1 - visAir);
  const tint = (channel: number) => 1 + (channel - 1) * amount;
  const [r, g, b] = ECLIPSE_TINT.color;
  const floorLight = ECLIPSE_TINT.floor * (1 - ECLIPSE_TINT.centreDarkening * umbraAir);
  return scale([tint(r), tint(g), tint(b)], visOther * Math.max(visAir, floorLight));
}
