import { expect, it } from 'vitest';
import { markerShare, MODEL_FROM_PX, MODEL_FULL_PX, MODEL_LOAD_PX } from './craftLook';

it('hands over from the marker to the model, which is loaded before that', () => {
  expect(MODEL_LOAD_PX).toBeLessThan(MODEL_FROM_PX);
  expect([0, MODEL_FROM_PX, (MODEL_FROM_PX + MODEL_FULL_PX) / 2, MODEL_FULL_PX, 1e4].map(markerShare)).toEqual([1, 1, 0.5, 0, 0]);
});
