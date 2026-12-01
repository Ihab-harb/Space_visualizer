import { LensFlareEffect } from '@react-three/postprocessing';
import { Color, HalfFloatType, Mesh, Scene, ShaderMaterial, WebGLRenderTarget, type WebGLRenderer } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { LowResFlareEffect } from './lowResFlare';

function setup(stationaryRefreshSeconds = 0) {
  const source = new LensFlareEffect();
  const effect = new LowResFlareEffect(source, 0.25, stationaryRefreshSeconds);
  const previous = new WebGLRenderTarget();
  const clearColor = new Color('red');
  const renderer = {
    getRenderTarget: () => previous,
    setRenderTarget: vi.fn<(target: WebGLRenderTarget | null) => void>(),
    render: vi.fn<(scene: Scene) => void>(),
    compile: vi.fn<(scene: Scene) => void>(),
    clear: vi.fn(),
    getClearColor: (out: Color) => out.copy(clearColor),
    getClearAlpha: () => 1,
    setClearColor: vi.fn((color: Color) => clearColor.copy(color)),
  };
  const update = () => effect.update(renderer as unknown as WebGLRenderer, previous, 0.02);
  const initialize = () => effect.initialize(renderer as unknown as WebGLRenderer);
  return { source, effect, renderer, previous, initialize, update };
}

describe('LowResFlareEffect', () => {
  it('reuses stationary glare briefly and immediately follows the Sun, fades and viewport', () => {
    const { source, effect, renderer, previous, update } = setup(0.1);
    try {
      source.animated = false;
      source.opacity = 0.3;
      update();
      update();
      expect(renderer.render).toHaveBeenCalledTimes(1);
      source.lensPosition.x += 0.001;
      update();
      source.opacity = 0.2;
      update();
      source.screenRes.y += 1;
      update();
      effect.setSize(800, 450);
      update();
      expect(renderer.render).toHaveBeenCalledTimes(5);
      for (let i = 0; i < 6; i++) update();
      expect(renderer.render).toHaveBeenCalledTimes(6);
      source.opacity = 1;
      update();
      source.opacity = 0.2;
      update();
      expect(renderer.render).toHaveBeenCalledTimes(7);
      source.animated = true;
      update();
      update();
      expect(renderer.render).toHaveBeenCalledTimes(9);
    } finally {
      effect.dispose();
      source.dispose();
      previous.dispose();
    }
  });

  it('compiles the hidden flare for its HDR target before the first reveal', () => {
    const { source, effect, renderer, previous, initialize, update } = setup();
    source.opacity = 1;
    effect.setSize(1600, 900);
    initialize();
    expect(renderer.compile).toHaveBeenCalledTimes(1);
    expect(renderer.render).not.toHaveBeenCalled();
    const target = renderer.setRenderTarget.mock.calls[0]![0]!;
    expect(target.texture).toBe(effect.uniforms.get('flareMap')!.value);
    expect(renderer.setRenderTarget.mock.invocationCallOrder[0]).toBeLessThan(renderer.compile.mock.invocationCallOrder[0]!);
    expect(renderer.compile.mock.invocationCallOrder[0]).toBeLessThan(renderer.setRenderTarget.mock.invocationCallOrder[1]!);
    expect(renderer.setRenderTarget).toHaveBeenLastCalledWith(previous);
    source.opacity = 0.4;
    update();
    expect(renderer.render.mock.calls[0]![0]).toBe(renderer.compile.mock.calls[0]![0]);
    expect(renderer.compile).toHaveBeenCalledTimes(1);
    effect.dispose();
    source.dispose();
    previous.dispose();
  });
  it('renders the live flare to a small HDR target and restores the previous target', () => {
    const { effect, source, renderer, previous, update } = setup();
    effect.setSize(1600, 900);
    source.opacity = 0.4;
    update();
    const target = renderer.setRenderTarget.mock.calls[0]![0]!;
    expect([target.width, target.height]).toEqual([400, 225]);
    expect(target.depthBuffer).toBe(false);
    expect(target.texture.type).toBe(HalfFloatType);
    expect(effect.uniforms.get('flareMap')!.value).toBe(target.texture);
    expect(renderer.setRenderTarget).toHaveBeenLastCalledWith(previous);
    expect(renderer.render).toHaveBeenCalledTimes(1);
    const scene = renderer.render.mock.calls[0]![0];
    const material = (scene.children[0] as Mesh).material as ShaderMaterial;
    expect(material.uniforms.lensPosition).toBe(source.uniforms.get('lensPosition'));
    expect(material.uniforms.time!.value).toBeCloseTo(0.02);
    expect(material.fragmentShader).toContain(source.getFragmentShader());
    expect(effect.getFragmentShader()).toContain('texture2D(flareMap, uv)');
    effect.dispose();
    source.dispose();
    previous.dispose();
  });

  it('clears hidden flares once, renders immediately when visible and clears again after resize', () => {
    const { effect, source, renderer, previous, update } = setup();
    const blend = effect.blendMode.blendFunction;
    const fragment = effect.getFragmentShader();
    source.opacity = 1;
    update();
    update();
    expect(renderer.render).not.toHaveBeenCalled();
    expect(renderer.clear).toHaveBeenCalledTimes(1);
    source.opacity = 0.4;
    update();
    expect(renderer.render).toHaveBeenCalledTimes(1);
    source.opacity = 1;
    update();
    update();
    expect(renderer.clear).toHaveBeenCalledTimes(2);
    expect(renderer.setClearColor).toHaveBeenLastCalledWith(new Color('red'), 1);
    effect.setSize(100, 80);
    update();
    expect(renderer.clear).toHaveBeenCalledTimes(3);
    expect(effect.blendMode.blendFunction).toBe(blend);
    expect(effect.getFragmentShader()).toBe(fragment);
    effect.dispose();
    source.dispose();
    previous.dispose();
  });
});
