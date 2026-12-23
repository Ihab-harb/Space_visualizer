/** Look constants for the spacecraft models (illustrative; no data meaning). */
export const CRAFT_LOOK = {
  /** Strength of the Sun's light at every distance, as for the planets. */
  sun: 2.3,
  /** The mirrored sky: all round, round the Sun, and a faint cool light from behind so that the night side can be read. */
  skyDark: '0.03', skySun: '1.1', skyBack: '0.22',
  /** The share of the mirrored sky that stays in a planet's shadow. */
  ambient: 0.35,
  shadowBias: -0.0005, shadowNormalBiasM: 0.02,
} as const;

/** The model takes over from the marker when its farthest point is this many CSS pixels from its centre; it loads a little earlier. */
export const MODEL_LOAD_PX = 3, MODEL_FROM_PX = 12, MODEL_FULL_PX = 24;

/** How much of the marker is left: 1 while the model is too small to see, 0 when it can be made out. */
export function markerShare(modelPx: number): number {
  return Math.min(1, Math.max(0, (MODEL_FULL_PX - modelPx) / (MODEL_FULL_PX - MODEL_FROM_PX)));
}
