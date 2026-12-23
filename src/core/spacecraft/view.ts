import { DEG } from '../math/angles';
import { add, dot, length, normalize, scale, sub, ZERO, type Vec3 } from '../math/vec3';

/** A view opens this many times the craft's distance from its planet (or the Sun) away, so that both are in sight. */
export const CRAFT_VIEW_FACTOR = 2.4;
/** Nearer than this a moment's own view would lose the body behind the craft. */
const MOMENT_VIEW_FACTOR = 1.5;

export interface MomentView { distanceKm: number; azDeg: number; elDeg: number }

/**
 * Where the body may sit on screen, measured from the craft in the middle, in units of the distance to it (right and up).
 * Wide windows have the card on the left and the controls at the top right. On phones the card is above the craft.
 */
const FREE = {
  wide: { x: [0.16, 0.42], y: [-0.14, 0.06] },
  narrow: { x: [-0.08, 0.08], y: [-0.24, -0.1] },
} as const;

/**
 * The angle at the craft between the Sun and the camera in a close-up: the light then falls from the side and shows the shape.
 * Behind a Sun shield there is more to see, so for those the camera stands further round and higher.
 */
const CLOSE_ANGLE = { earth: { sun: 50 * DEG, front: 0.3, above: 0.15 }, sun: { sun: 88 * DEG, front: 0, above: 0.45 } } as const;

const outside = (value: number, [low, high]: readonly [number, number]) => Math.max(0, low - value, value - high);

/**
 * Where the camera stands for a moment at a body: the craft in front, the body beside it where no panel covers it, and as
 * much of the body's sunlit half in sight as that allows.
 */
export function momentView(craftKm: Vec3, bodyKm: Vec3, narrow = false, sunKm: Vec3 = ZERO): MomentView {
  const toBody = sub(bodyKm, craftKm);
  const light = normalize(sub(sunKm, bodyKm));
  const distanceKm = MOMENT_VIEW_FACTOR * length(toBody);
  const free = FREE[narrow ? 'narrow' : 'wide'];
  let best = { distanceKm, azDeg: 0, elDeg: 0 }, bestScore = -Infinity;
  for (let elDeg = -75; elDeg <= 75; elDeg += 5) {
    for (let azDeg = 0; azDeg < 360; azDeg += 5) {
      const el = elDeg * DEG, az = azDeg * DEG;
      const u: Vec3 = [Math.cos(el) * Math.cos(az), Math.cos(el) * Math.sin(az), Math.sin(el)];
      const right: Vec3 = [-Math.sin(az), Math.cos(az), 0];
      const up: Vec3 = [-Math.sin(el) * Math.cos(az), -Math.sin(el) * Math.sin(az), Math.cos(el)];
      const depth = distanceKm - dot(u, toBody);
      // The body stays behind the craft.
      if (depth <= distanceKm) continue;
      const off = outside(dot(right, toBody) / depth, free.x) + outside(dot(up, toBody) / depth, free.y);
      const lit = dot(normalize(sub(add(craftKm, scale(u, distanceKm)), bodyKm)), light);
      const score = lit - 20 * off - 0.002 * Math.abs(elDeg);
      if (score > bestScore) { bestScore = score; best = { distanceKm, azDeg, elDeg }; }
    }
  }
  return best;
}

/** From which side the camera looks in a close-up: a sunlit one, with the front in sight, and a body that is near behind the craft. */
export function closeView(craftKm: Vec3, frontWorld: Vec3, facing: 'earth' | 'sun', bodyKm?: Vec3, narrow = false, sunKm: Vec3 = ZERO): Omit<MomentView, 'distanceKm'> {
  const toSun = normalize(sub(sunKm, craftKm));
  const toBody = bodyKm ? normalize(sub(bodyKm, craftKm)) : null;
  const free = FREE[narrow ? 'narrow' : 'wide'];
  const want = CLOSE_ANGLE[facing];
  let best = { azDeg: 0, elDeg: 0 }, bestScore = -Infinity;
  for (let elDeg = -60; elDeg <= 60; elDeg += 5) {
    for (let azDeg = 0; azDeg < 360; azDeg += 5) {
      const el = elDeg * DEG, az = azDeg * DEG;
      const u: Vec3 = [Math.cos(el) * Math.cos(az), Math.cos(el) * Math.sin(az), Math.sin(el)];
      const sunAngle = Math.acos(Math.max(-1, Math.min(1, dot(u, toSun))));
      let score = Math.cos(sunAngle - want.sun) + want.front * dot(u, frontWorld) + want.above * Math.sin(el);
      const depth = toBody ? -dot(u, toBody) : 0;
      if (toBody && depth > 0.2) {
        const right: Vec3 = [-Math.sin(az), Math.cos(az), 0];
        const up: Vec3 = [-Math.sin(el) * Math.cos(az), -Math.sin(el) * Math.sin(az), Math.cos(el)];
        const off = outside(dot(right, toBody) / depth, free.x) + outside(dot(up, toBody) / depth, free.y);
        score += 0.8 * Math.max(0, 1 - 2 * off);
      }
      if (score > bestScore) { bestScore = score; best = { azDeg, elDeg }; }
    }
  }
  return best;
}
