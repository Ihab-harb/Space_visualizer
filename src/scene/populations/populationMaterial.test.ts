import { describe, expect, it } from 'vitest';
import { KEPLER_STEPS } from '../../core/populations/orbit';
import { createPopulationMaterial, createPopulationUniforms, dotOpacity } from './populationMaterial';

describe('population dots', () => {
  it('fade as they crowd together and when the camera is inside the group', () => {
    expect(dotOpacity(0, 5)).toBeCloseTo(0.85, 10);
    expect(dotOpacity(1, 5)).toBeLessThan(0.3);
    expect(dotOpacity(0.01, 0.2)).toBeLessThan(0.25);
    for (const depth of [0, 0.5, 1, 40]) for (const coverage of [0, 0.1, 3, 1e6]) {
      const opacity = dotOpacity(coverage, depth);
      expect(opacity).toBeGreaterThan(0);
      expect(opacity).toBeLessThanOrEqual(0.85);
    }
  });

  it('share one date and camera, run the tested number of solver steps, and never write depth', () => {
    const shared = createPopulationUniforms();
    const [a, b] = [createPopulationMaterial(shared, '#ffffff'), createPopulationMaterial(shared, '#000000')];
    shared.uDays.value = 12;
    expect(a.uniforms.uDays.value).toBe(12);
    expect(b.uniforms.uDays.value).toBe(12);
    expect(a.uniforms.uColor).not.toBe(b.uniforms.uColor);
    expect(a.vertexShader).toContain(`i < ${KEPLER_STEPS}`);
    expect(a.vertexShader).toContain('#include <logdepthbuf_vertex>');
    expect([a.depthWrite, a.transparent]).toEqual([false, false]);
    a.dispose();
    b.dispose();
  });
});
