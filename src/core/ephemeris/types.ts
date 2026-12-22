import type { Vec3 } from '../math/vec3';

export const NO_MODEL = 'none';

export interface BodyState {
  /** Heliocentric ecliptic J2000 position, km. */
  positionKm: Vec3;
  /** False when the date is outside every validity range of the body's model. */
  inValidRange: boolean;
  /** Planet table id, 'horizons-chebyshev', 'ellipse-segments', 'orbital-harmonics', 'horizons-path' (a spacecraft), 'none', or null for a fixed body. */
  tableId: string | null;
}
