import { describe, expect, it } from 'vitest';
import { MAX_INTERIOR_LAYERS } from '../../core/details/checks';
import type { InteriorLayer } from '../../core/details/schema';
import { drawnLayers, GRADUAL_BAND } from '../../core/interior/geometry';
import { createCutawayDepth } from './CutawayDepth';
import { createInteriorMaterial, createSharedUniforms, INTERIOR_LOOK, MAX_LAYERS, writeLayerTable } from './interiorMaterial';

describe('interior materials', () => {
  it('bound the saturation push below zero at a small fraction of the luma (amber needs a little negative blue under AgX)', () => {
    expect(INTERIOR_LOOK.negativeFloor).toBeGreaterThan(0);
    expect(INTERIOR_LOOK.negativeFloor).toBeLessThanOrEqual(0.25);
    const shared = createSharedUniforms();
    for (const part of ['face', 'shell', 'hollow'] as const) {
      const material = createInteriorMaterial(part, shared, 0);
      const src = material.fragmentShader.replace(/\s+/g, ' ');
      expect(src).toContain(`vec3 pushed = luma + (c - luma) * (1.0 + ${INTERIOR_LOOK.saturation.toFixed(3)} * clamp(glow, 0.0, 1.0));`);
      expect(src).toContain(`return max(pushed, vec3(-${INTERIOR_LOOK.negativeFloor.toFixed(3)}) * luma);`);
      material.dispose();
    }
  });
  it('a gradual boundary (Jupiter dilute core) gets a soft band on both sides, so no boundary line is drawn there', () => {
    const shared = createSharedUniforms();
    const layers = [illus('envelope'), illus('metallic'), { ...illus('core'), outerRadiusKm: r(63), innerRadiusKm: r(0), sizeKind: 'estimate', estimate: true, gradual: { sourceId: 's' } }] as unknown as InteriorLayer[];
    writeLayerTable(shared, drawnLayers(layers, 100), 'gas-giant');
    expect(shared.uBandTop!.value[2]).toBeCloseTo(GRADUAL_BAND, 10);
    expect(shared.uBandBottom!.value[1]).toBeCloseTo(GRADUAL_BAND, 10);
    const face = createInteriorMaterial('face', shared, 0).fragmentShader.replace(/\s+/g, ' ');
    // Lines and the shading step only at sharp boundaries; a band boundary blends.
    expect(face).toContain('if (uBandTop[i] <= 0.0) line = max(line');
    expect(face).toContain('if (uBandTop[i] > 0.0) continue; float d = uOuter[i] - r;');
    // The dome of a banded layer softens toward the layer above at its limb, and the hollow above toward the layer below.
    const shell = createInteriorMaterial('shell', shared, 2).fragmentShader.replace(/\s+/g, ' ');
    expect(shell).toContain('uBandTop[uLayer] > 0.0');
    const hollow = createInteriorMaterial('hollow', shared, 1).fragmentShader.replace(/\s+/g, ' ');
    expect(hollow).toContain('uBandBottom[uLayer] > 0.0');
  });
  it('holds as many layers as the details check allows', () => expect(MAX_LAYERS).toBe(MAX_INTERIOR_LAYERS));
});

const r = (v: number) => ({ min: v, max: v, sourceId: 's', from: 'percent', stated: { min: v, max: v } });
const illus = (id: string) => ({ id, name: id, from: 'percent', sizeKind: 'illustrative', state: 'unknown', composition: null, uncertain: false });

it('shares the full simplex gradient table across interior parts and preserves all five octaves', () => {
  const shared = createSharedUniforms();
  const texture = shared.uGradients!.value;
  const data = texture.image.data as Float32Array;
  expect(data.length).toBe(578 * 4);
  for (let i = 0; i < 289; i++) {
    const gradient = data.subarray(i * 4, i * 4 + 3);
    expect(gradient).toEqual(data.subarray((i + 289) * 4, (i + 289) * 4 + 3));
    expect(Math.hypot(...gradient)).toBeGreaterThan(0.65);
    expect(Math.hypot(...gradient)).toBeLessThanOrEqual(1.001);
  }
  for (const part of ['face', 'shell', 'hollow'] as const) {
    const material = createInteriorMaterial(part, shared, 0);
    expect(material.uniforms.uGradients!.value).toBe(texture);
    expect(material.fragmentShader).toContain('texelFetch(uGradients');
    expect(material.fragmentShader).toContain('i < 5');
    // Octaves finer than a pixel are left out. The pixel size needs derivatives, so it is taken before any discard.
    const main = material.fragmentShader.split('void main() {')[1]!;
    expect(main.indexOf('float pixel = pixelSize(p);')).toBeGreaterThan(-1);
    expect(main.indexOf('float pixel = pixelSize(p);')).toBeLessThan(main.indexOf('discard'));
    expect(main).toContain('r, g, pixel)');
    material.dispose();
  }
  texture.dispose();
});

it('cuts a body with three different axes to its own outline', () => {
  const shared = createSharedUniforms();
  expect(shared.uEquatorialRatio!.value).toBe(1);
  for (const part of ['face', 'shell', 'hollow'] as const) {
    const material = createInteriorMaterial(part, shared, 0);
    expect(material.fragmentShader).toContain('length(vec3(p.x, p.y / uEquatorialRatio, p.z / uFlattening))');
    if (part !== 'face') expect(material.fragmentShader).toContain('p.y / (uEquatorialRatio * uEquatorialRatio)');
    material.dispose();
  }
  const depth = createCutawayDepth('face', shared);
  const shader = { uniforms: {}, vertexShader: '', fragmentShader: '#include <clipping_planes_fragment>' };
  depth.onBeforeCompile(shader as never, null as never);
  expect(shader.fragmentShader).toContain('uniform float uEquatorialRatio;');
  depth.dispose();
  shared.uGradients!.value.dispose();
});
