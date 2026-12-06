import { ShaderLib, WebGLRenderer } from 'three';
import { expect, it } from 'vitest';
import { createBaseUniforms } from '../materials/createBodyMaterial';
import { createInteriorMaterial, createSharedUniforms } from './interiorMaterial';
import { createCutawayDepth } from './CutawayDepth';

function compile(source: ReturnType<typeof createCutawayDepth>) {
  const shader = { ...ShaderLib.depth, uniforms: { ...ShaderLib.depth.uniforms } };
  source.onBeforeCompile(shader as Parameters<typeof source.onBeforeCompile>[0], {} as WebGLRenderer);
  return shader;
}

it('clips the displaced outer mesh against its current body-frame plane in the depth pass', () => {
  const uniforms = createBaseUniforms();
  const depth = createCutawayDepth('body', uniforms);
  const shader = compile(depth);
  expect(shader.vertexShader).toContain('vUnit = position;');
  expect(shader.fragmentShader).toContain('dot(uClip.xyz, surfacePoint(vUnit)) > uClip.w');
  expect(shader.uniforms.uClip).toBe(uniforms.uClip);
  expect(shader.uniforms.uFlattening).toBe(uniforms.uFlattening);
  depth.dispose();
});

it('uses the current cut for shells and hollows and the drawn annulus for each face', () => {
  const shared = createSharedUniforms();
  for (const part of ['shell', 'hollow', 'face'] as const) {
    const visible = createInteriorMaterial(part, shared, 1);
    const depth = createCutawayDepth(part, visible.uniforms);
    const shader = compile(depth);
    expect(shader.uniforms.uLocal).toBe(visible.uniforms.uLocal);
    expect(shader.vertexShader).toContain('vBody = (uLocal * vec4(position, 1.0)).xyz;');
    if (part === 'face') {
      expect(shader.uniforms.uRange).toBe(visible.uniforms.uRange);
      expect(shader.uniforms.uFlattening).toBe(shared.uFlattening);
      expect(shader.fragmentShader).toContain('r > uRange.y + aa || r < uRange.x - aa');
    } else {
      expect(shader.uniforms.uPlane).toBe(shared.uPlane);
      expect(shader.uniforms.uPlaneOffset).toBe(shared.uPlaneOffset);
      expect(shader.uniforms.uClipOn).toBe(visible.uniforms.uClipOn);
      expect(shader.fragmentShader).toContain('if (clipped(vBody)) discard;');
    }
    depth.dispose();
    visible.dispose();
  }
});
