import { describe, expect, it, vi } from 'vitest';
import { Mesh, MeshBasicMaterial, PerspectiveCamera, SphereGeometry } from 'three';
import { createRaySourceInView, exploreGlareKeep, skipWhenInvisible, sunExploreWeight } from './sunFx';

it('keeps rays for a partly visible proxy and skips one entirely outside the light mask', () => {
  const inView = createRaySourceInView();
  const camera = new PerspectiveCamera(90, 1, 0.001, 1e13);
  camera.position.x = 20;
  camera.updateMatrixWorld();
  const proxy = new Mesh(new SphereGeometry(1), new MeshBasicMaterial());
  proxy.scale.setScalar(2);
  const visibleAt = (worldX: number) => {
    proxy.position.set(worldX, 0, -10);
    proxy.updateMatrixWorld();
    return inView(camera, proxy);
  };
  expect(visibleAt(20)).toBe(true);
  expect(visibleAt(31)).toBe(true);
  expect(visibleAt(35)).toBe(false);
  expect(visibleAt(31)).toBe(true);
  proxy.geometry.dispose();
  proxy.material.dispose();
});

describe('Sun effects in Explore', () => {
  it('keeps the flare and god rays outside Explore', () => {
    expect(exploreGlareKeep(null)).toBe(1);
  });
  it('fades them with the focus whichever body is explored, the Sun or another', () => {
    expect(exploreGlareKeep({ bodyId: 'sun', focus: 1 })).toBe(0);
    expect(exploreGlareKeep({ bodyId: 'earth', focus: 1 })).toBe(0);
    expect(exploreGlareKeep({ bodyId: 'earth', focus: 0.25 })).toBeCloseTo(0.75);
    expect(exploreGlareKeep({ bodyId: 'earth', focus: 0 })).toBe(1);
  });
  it('the exposure floor and reduced bloom stay the Sun’s own', () => {
    expect(sunExploreWeight({ bodyId: 'earth', focus: 1 }, 'sun')).toBe(0);
    expect(sunExploreWeight({ bodyId: 'sun', focus: 0.5 }, 'sun')).toBe(0.5);
  });
});

describe('skipWhenInvisible', () => {
  it('skips update while the blend opacity is 0 and passes the arguments through otherwise', () => {
    const original = vi.fn();
    const effect = { update: original as (...a: never[]) => void, blendMode: { opacity: { value: 0 } } };
    skipWhenInvisible(effect);
    (effect.update as (...a: unknown[]) => void)('r', 'b', 0.016);
    expect(original).not.toHaveBeenCalled();
    effect.blendMode.opacity.value = 0.2;
    (effect.update as (...a: unknown[]) => void)('r', 'b', 0.016);
    expect(original).toHaveBeenCalledTimes(1);
    expect(original).toHaveBeenCalledWith('r', 'b', 0.016);
  });
});
