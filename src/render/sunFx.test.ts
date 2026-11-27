import { describe, expect, it, vi } from 'vitest';
import { exploreGlareKeep, skipWhenInvisible, sunExploreWeight } from './sunFx';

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
