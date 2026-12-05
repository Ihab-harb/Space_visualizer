import type { Stage } from '../../state/exhibitStage';

/** Illustrative dimensions in body equatorial radii. The stand's local origin is the top of its cradle. */
export const STAND_SIZES = {
  standTop: 1.12, pedestalHeight: 0.55, pedestalTopRadius: 0.5, pedestalBaseRadius: 0.85, cradleRadius: 0.62,
} as const;

export function standTop(bottom: number): number {
  return Math.min(bottom, -1) - (STAND_SIZES.standTop - 1);
}

export function stageFraming(stage: Stage | null, extent: { bottom: number; top: number }) {
  if (stage !== 'lab' && stage !== 'exploded') return extent;
  return { bottom: standTop(extent.bottom) - STAND_SIZES.pedestalHeight, top: extent.top };
}

export function standParts() {
  const { pedestalHeight, pedestalTopRadius, pedestalBaseRadius, cradleRadius } = STAND_SIZES;
  const pedestal: Array<[number, number]> = [
    [pedestalBaseRadius, -pedestalHeight + 0.025], [0.85, -0.49], [0.82, -0.46],
    [0.76, -0.43], [0.72, -0.38], [0.71, -0.16], [0.69, -0.13],
    [pedestalTopRadius, -0.085], [cradleRadius, -0.055], [cradleRadius, -0.03], [0, -0.03],
  ];
  return {
    pedestal, cradle: { radius: cradleRadius, tube: 0.027 },
    dialSlots: [{ angleRad: -0.41, heightFrac: 0.50 }, { angleRad: 0.41, heightFrac: 0.50 }],
  };
}
