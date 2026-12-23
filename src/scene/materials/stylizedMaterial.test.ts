import { describe, expect, it } from 'vitest';
import { createStylizedMaterial } from './StylizedMaterial';

describe('Exhibit body materials', () => {
  it('passes the linear face colour alongside the body-frame varyings', () => {
    const material = createStylizedMaterial('lit');
    expect(material.vertexColors).toBe(false);
    for (const expression of ['attribute vec3 aColor', 'vColor = aColor', 'vUnit = position', 'vUv = uv', 'vPlane = position.xy', '#include <logdepthbuf_vertex>']) {
      expect(material.vertexShader).toContain(expression);
    }
  });

  it('lights each facet, preserves shadows and clips against the Explore plane', () => {
    const material = createStylizedMaterial('lit');
    for (const expression of ['cross(dFdx(p), dFdy(p))', 'eclipseLight(p)', 'ringTransmission(p)', 'surfaceNormal(normalize(vUnit))', 'void svBodyMain()', 'if (dot(uClip.xyz', '#include <logdepthbuf_fragment>']) {
      expect(material.fragmentShader).toContain(expression);
    }
    expect(material.fragmentShader).toMatch(/0\.350 \* pow\(.+, 3\.0\) \* max\(.+ \+ 0\.300, 0\.0\)/);
  });

  it('keeps the Sun emissive and preserves its Explore cut', () => {
    const material = createStylizedMaterial('sun');
    expect(material.toneMapped).toBe(false);
    expect(material.fragmentShader).toContain('vColor * 2.2');
    expect(material.fragmentShader).not.toContain('eclipseLight');
    expect(material.fragmentShader).not.toContain('#include <tonemapping_fragment>');
    expect(material.fragmentShader).toContain('if (dot(uClip.xyz');
  });
});
