import { AdditiveBlending, ShaderMaterial } from 'three';
import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../../core/math/vec3';
import { makeEarth, makeJupiter, makeMoon, makeSun } from '../../test/fixtures';
import { FRAG_OUTRO } from './chunks';
import { createBodyMaterial, NO_CLIP, wrapForExplore } from './createBodyMaterial';
import { pickOccluders } from './useBodyUniforms';

describe('createBodyMaterial', () => {
  it('builds a ShaderMaterial with log-depth chunks and shared uniforms', () => {
    const m = createBodyMaterial({ fragment: `void main(){ gl_FragColor = vec4(1.0); ${FRAG_OUTRO} }`, blending: AdditiveBlending });
    expect(m).toBeInstanceOf(ShaderMaterial);
    expect(m.vertexShader).toContain('#include <logdepthbuf_vertex>');
    expect(m.fragmentShader).toContain('#include <logdepthbuf_fragment>');
    expect(m.fragmentShader).toContain('#include <tonemapping_fragment>');
    expect(m.uniforms.uSunDirObj).toBeDefined();
    expect(m.uniforms.uOccluders!.value).toHaveLength(4);
    expect(m.blending).toBe(AdditiveBlending);
  });
  it('rebuilds the unit vector from a site-relative ground cap (zero site for the globe)', () => {
    const m = createBodyMaterial({ fragment: `void main(){ gl_FragColor = vec4(1.0); ${FRAG_OUTRO} }` });
    expect(m.vertexShader).toContain('vec3 unit = position + uSite;');
    expect(m.vertexShader).toContain('vUnit = unit;');
    expect(m.vertexShader).toContain('projectionMatrix * modelViewMatrix * vec4(position, 1.0)');
    expect(m.uniforms.uSite!.value.toArray()).toEqual([0, 0, 0]);
  });
});

describe('pickOccluders', () => {
  it('returns nearest other bodies, never itself or the Sun', () => {
    const bodies = [makeSun(), makeEarth(), makeJupiter()];
    const positions = new Map<string, Vec3>([['sun', [0, 0, 0]], ['earth', [1.5e8, 0, 0]], ['jupiter', [7.8e8, 0, 0]]]);
    expect(pickOccluders('earth', bodies, positions).map((o) => o.id)).toEqual(['jupiter']);
  });
});

describe('pickOccluders ordering and limits', () => {
  const mk = (id: string, category: 'star' | 'planet' = 'planet') => ({ ...makeEarth(), id, category });
  const bodies = [mk('sun', 'star'), mk('self'), mk('far'), mk('near'), mk('mid'), mk('mid2'), mk('mid3'), mk('nopos')];
  const positions = new Map<string, Vec3>([
    ['sun', [1, 0, 0]],
    ['self', [0, 0, 0]],
    ['far', [900, 0, 0]],
    ['near', [10, 0, 0]],
    ['mid', [30, 0, 0]],
    ['mid2', [0, 50, 0]],
    ['mid3', [0, 0, 70]],
  ]);

  it('orders by distance, caps at 4 by default, excludes self, Sun and bodies without a position', () => {
    expect(pickOccluders('self', bodies, positions).map((o) => o.id)).toEqual(['near', 'mid', 'mid2', 'mid3']);
  });

  it('honours an explicit smaller max', () => {
    expect(pickOccluders('self', bodies, positions, 2).map((o) => o.id)).toEqual(['near', 'mid']);
  });

  it('returns [] when the body itself has no position', () => {
    expect(pickOccluders('nopos', bodies, positions)).toEqual([]);
  });
});

describe('pickOccluders for the Earth–Moon pair', () => {
  // 2024-04-08 geometry, roughly: the Moon between Earth and the Sun.
  const bodies = [makeSun(), makeEarth(), makeMoon(), makeJupiter()];
  const positions = new Map<string, Vec3>([['sun', [0, 0, 0]], ['earth', [1.4e8, 4.9e7, 0]], ['moon', [1.4e8 - 3.4e5, 4.9e7 - 1.2e5, 1e3]], ['jupiter', [7.8e8, 0, 0]]]);

  it('puts Earth first for the Moon, flagged as having an atmosphere', () => {
    const first = pickOccluders('moon', bodies, positions)[0]!;
    expect(first.id).toBe('earth');
    expect(first.atmosphere).toBe(true);
    expect(first.radiusKm).toBe(makeEarth().shape.equatorialRadiusKm);
  });
  it('puts the Moon first for Earth, flagged as airless', () => {
    const first = pickOccluders('earth', bodies, positions)[0]!;
    expect(first.id).toBe('moon');
    expect(first.atmosphere).toBe(false);
    expect(first.radiusKm).toBe(makeMoon().shape.equatorialRadiusKm);
  });
});

describe('Explore clip and dim support', () => {
  it('wraps the material main with the cut and the dimming, keeping log depth', () => {
    const m = createBodyMaterial({ fragment: `void main(){ gl_FragColor = vec4(1.0); ${FRAG_OUTRO} }`, clipScale: 1.006 });
    expect(m.fragmentShader).toContain('void svBodyMain() {');
    expect(m.fragmentShader).toMatch(/void main\(\) \{\n\s+if \(dot\(uClip\.xyz, surfacePoint\(vUnit\) \* 1\.0060\) > uClip\.w\) discard;/);
    expect(m.fragmentShader).toContain('gl_FragColor.rgb *= uDim;');
    expect(m.fragmentShader).toContain('#include <logdepthbuf_fragment>');
    expect(m.uniforms.uClip!.value.w).toBe(NO_CLIP);
    expect(m.uniforms.uDim!.value).toBe(1);
  });
  it('refuses a fragment without main', () => {
    expect(() => wrapForExplore('float f() { return 1.0; }', 1)).toThrow(/main/);
  });
});
