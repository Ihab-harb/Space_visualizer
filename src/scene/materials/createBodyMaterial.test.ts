import { AdditiveBlending, ShaderMaterial } from 'three';
import { describe, expect, it } from 'vitest';
import { FRAG_OUTRO } from './chunks';
import { createBodyMaterial, NO_CLIP, wrapForExplore } from './createBodyMaterial';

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
