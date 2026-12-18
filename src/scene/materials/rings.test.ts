import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import type { Body } from '../../core/catalog/schema';
import { normalize, type Vec3 } from '../../core/math/vec3';
import { rayHitsEllipsoid } from '../../core/shadows/eclipse';
import { makeJupiter } from '../../test/fixtures';
import { STUDIO_RING_CEILING } from './illustrative';
import { createRingMaterial } from './RingShell';
import { RING_MAX_SAMPLES, RING_TEXTURE_OPTIONS, ringOpacity, ringSampleStep, ringFaceLighting, ringRadii, ringShadowCoord, ringsVisible } from './rings';

const DEG = Math.PI / 180;
const jupiter = makeJupiter();
const saturn: Body = {
  ...jupiter,
  id: 'saturn',
  shape: { ...jupiter.shape, equatorialRadiusKm: 60268, polarRadiusKm: 54364 },
  imagery: {
    rings: {
      texture: { tiers: { '2k': 'textures/saturn/rings_2k.webp' }, sourceId: 'nssdca-saturn-rings', illustrative: true },
      innerKm: { value: 74658, sourceId: 'nssdca-saturn-rings' },
      outerKm: { value: 139826, sourceId: 'nssdca-saturn-rings' },
    },
  },
};

it('limits the studio lights on the rings and leaves sunlight alone', () => {
  const material = createRingMaterial(1.23, 2.32);
  const [studio, sunlit] = material.fragmentShader.split('if (uStudio > 0.5) {')[1]!.split('} else {');
  expect(studio).toContain(`direct = ${STUDIO_RING_CEILING.toFixed(2)} * (1.0 - exp(-direct / ${STUDIO_RING_CEILING.toFixed(2)}));`);
  expect(sunlit).not.toContain('exp(');
  material.dispose();
});

it('lights staged rings with the three room lights and returns to solar illumination outside the stage', () => {
  const material = createRingMaterial(1.23, 2.32);
  try {
    expect(material.uniforms.uStudio.value).toBe(0);
    const studio = material.fragmentShader.split('if (uStudio > 0.5) {')[1]?.split('} else {');
    expect(studio).toBeDefined();
    for (const name of ['uKeyDirObj', 'uFillDirObj', 'uRimDirObj']) {
      expect(material.uniforms[name]).toBeDefined();
      expect(studio![0]).toContain('ringLight(' + name);
    }
    expect(studio![0]).not.toContain('uSun');
    expect(studio![1]).toContain('ringLight(uSunDirObj');
    expect(studio![1]).toContain('uSunIntensity');
    expect(material.fragmentShader).toContain('rayHitsEllipsoid(p, lightDir, uFlattening)');
  } finally {
    material.dispose();
  }
});

describe('ring helpers', () => {
  it('expresses ring radii in equatorial radii', () => {
    expect(ringRadii(saturn)!.inner).toBeCloseTo(74658 / 60268, 12);
    expect(ringRadii(saturn)!.outer).toBeCloseTo(139826 / 60268, 12);
    expect(ringRadii(jupiter)).toBeNull();
  });

  it('throws on non-numeric ring radii instead of hiding a data error', () => {
    const bad: Body = { ...saturn, imagery: { rings: { ...saturn.imagery!.rings!, innerKm: { value: 'x', sourceId: 'nssdca-saturn-rings' } } } };
    expect(() => ringRadii(bad)).toThrow(/saturn.*innerKm/);
  });

  it('casts the ring shadow on the winter hemisphere only', () => {
    const { inner, outer } = ringRadii(saturn)!;
    const sun = normalize([1, 0, 0.3]);
    const south: Vec3 = [Math.cos(-20 * DEG), 0, Math.sin(-20 * DEG)];
    // The ray climbs 0.3 per unit of x, so it meets z = 0 at x = cos 20° + sin 20° / 0.3.
    const r = Math.cos(20 * DEG) + Math.sin(20 * DEG) / 0.3;
    expect(ringShadowCoord(south, sun, inner, outer)).toBeCloseTo((r - inner) / (outer - inner), 9);
    const north: Vec3 = [Math.cos(20 * DEG), 0, Math.sin(20 * DEG)];
    expect(ringShadowCoord(north, sun, inner, outer)).toBeNull();
  });

  it('tells the lit face from the unlit face', () => {
    expect(ringFaceLighting(normalize([1, 0, 0.2]), normalize([0, 1, 0.5])).litFace).toBe(true);
    const under = ringFaceLighting(normalize([1, 0, 0.2]), normalize([0, 1, -0.5]));
    expect(under.litFace).toBe(false);
    expect(under.mu).toBeCloseTo(0.5 / Math.hypot(1, 0.5), 12);
  });

  it('puts ring particles behind the planet in its shadow (convention used by the ring shader)', () => {
    const sun = normalize([1, 0, 0.05]);
    expect(rayHitsEllipsoid([-1.6, 0, 0], sun, 54364 / 60268)).toBe(true);
    expect(rayHitsEllipsoid([1.6, 0, 0], sun, 54364 / 60268)).toBe(false);
  });
});

describe('ringsVisible', () => {
  it('shows rings when nothing is explored, or another body is', () => {
    expect(ringsVisible('saturn', null)).toBe(true);
    expect(ringsVisible('saturn', { bodyId: 'jupiter', progress: 1, view: 'exploded' })).toBe(true);
  });
  it('shows the explored body rings in Whole (progress 0) and hides them as soon as it opens', () => {
    expect(ringsVisible('saturn', { bodyId: 'saturn', progress: 0, view: 'whole' })).toBe(true);
    expect(ringsVisible('saturn', { bodyId: 'saturn', progress: 0.001, view: 'section' })).toBe(false);
    expect(ringsVisible('saturn', { bodyId: 'saturn', progress: 1, view: 'exploded' })).toBe(false);
  });
  it('keeps them on Fields, which opens like Surface', () => {
    expect(ringsVisible('saturn', { bodyId: 'saturn', progress: 1, view: 'fields' })).toBe(true);
  });
});

it('increases slant opacity with a grazing-angle limit and leaves gaps clear', () => {
  const tau = 0.2;
  expect(ringOpacity(tau, 1)).toBeCloseTo(1 - Math.exp(-tau), 12);
  expect(ringOpacity(tau, 0.1)).toBeGreaterThan(ringOpacity(tau, 1));
  expect(ringOpacity(tau, 0)).toBeCloseTo(1 - Math.exp(-tau / 0.05), 12);
  expect(ringOpacity(0, 0)).toBe(0);
});

it('uses linear ring albedo and integrates the original profile across the pixel footprint', () => {
  expect(RING_TEXTURE_OPTIONS.srgb).toBe(false);
  expect(RING_TEXTURE_OPTIONS.mipmaps).toBe(false);
  const material = createRingMaterial(1.63, 2.0);
  try {
    expect(material.fragmentShader).toContain('fwidth(x)');
    expect(material.fragmentShader).toContain('texelFetch(uRingMap');
    expect(material.fragmentShader).toContain('opacity /= footprint');
    expect(material.fragmentShader).toContain('vec4(color, opacity)');
  } finally {
    material.dispose();
  }
});

describe('rings a few pixels wide', () => {
  type Texel = [colour: number, alpha: number];
  /** What the shader sums for one pixel: the profile over `footprint` texels around `centre`, every `step` texels. */
  function pixel(profile: Texel[], centre: number, footprint: number, mu: number, step: number) {
    const left = Math.max(0, centre - footprint / 2), right = Math.min(profile.length, centre + footprint / 2);
    let colour = 0, opacity = 0;
    for (let i = Math.floor(left / step) * step; i < right; i += step) {
      const [c, a] = profile[Math.min(i + Math.floor(step / 2), profile.length - 1)]!;
      const weight = (Math.min(right, i + step) - Math.max(left, i)) * ringOpacity(-Math.log(1 - Math.min(a, 0.9999)), mu);
      colour += c * weight;
      opacity += weight;
    }
    return [colour / footprint, opacity / footprint] as const;
  }

  it('sums every texel until the cap, then never takes more samples than the cap', () => {
    expect([0.5, 1, 100, RING_MAX_SAMPLES].map(ringSampleStep)).toEqual([1, 1, 1, 1]);
    for (const footprint of [RING_MAX_SAMPLES + 1, 400, 2048, 1e5]) {
      expect(footprint / ringSampleStep(footprint)).toBeLessThanOrEqual(RING_MAX_SAMPLES);
    }
  });

  it.each(['saturn', 'uranus'])('stays within three display levels of the full sum on the %s profile', async id => {
    const { data, info } = await sharp(`public/textures/${id}/rings_2k.webp`).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const row = (info.height >> 1) * info.width * 4;
    const profile = Array.from({ length: info.width }, (_, i): Texel => [data[row + i * 4 + 1]! / 255, data[row + i * 4 + 3]! / 255]);
    let worst = 0;
    for (const footprint of [150, 300, 420, 777, 2048, 5000]) for (const mu of [0.02, 0.2, 0.5, 1]) for (let k = 0; k <= 24; k++) {
      const centre = -footprint / 2 + (k / 24) * (profile.length + footprint);
      const full = pixel(profile, centre, footprint, mu, 1), capped = pixel(profile, centre, footprint, mu, ringSampleStep(footprint));
      worst = Math.max(worst, Math.abs(full[0] - capped[0]));
    }
    expect(worst * 255).toBeLessThan(3);
  });
});
