import { LensFlareEffect } from '@react-three/postprocessing';
import { Color } from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FLARE_EARLY_OUT, patchLensFlareEarlyOut } from './lensFlarePatch';

const make = () =>
  new LensFlareEffect({
    glareSize: 0.08,
    flareSize: 0.004,
    flareSpeed: 0.004,
    flareShape: 0.1,
    animated: false,
    starPoints: 6,
    haloScale: 0.5,
    secondaryGhosts: true,
    aditionalStreaks: false,
    ghostScale: 0.1,
    starBurst: false,
    colorGain: new Color(3, 2.7, 2.1),
    opacity: 1,
  });
// setFragmentShader is protected in the typings only.
const asPatchable = (e: LensFlareEffect) => e as unknown as Parameters<typeof patchLensFlareEarlyOut>[0];

describe('patchLensFlareEarlyOut', () => {
  afterEach(() => vi.restoreAllMocks());

  it('inserts the early return first in mainImage and changes nothing else', () => {
    const e = make();
    const before = e.getFragmentShader()!;
    const fn = e.blendMode.blendFunction;
    expect(patchLensFlareEarlyOut(asPatchable(e))).toBe('patched');
    const after = e.getFragmentShader()!;
    expect(after.split(FLARE_EARLY_OUT).length - 1).toBe(1);
    const open = after.indexOf('mainImage(');
    const brace = after.indexOf('{', open);
    expect(after.slice(brace + 1).trimStart().startsWith(FLARE_EARLY_OUT)).toBe(true);
    expect(after.replace(`\n      ${FLARE_EARLY_OUT}`, '')).toBe(before);
    expect(e.blendMode.blendFunction).toBe(fn);
    e.dispose();
  });

  it('reports already on a second call and leaves the shader alone', () => {
    const e = make();
    patchLensFlareEarlyOut(asPatchable(e));
    const once = e.getFragmentShader();
    expect(patchLensFlareEarlyOut(asPatchable(e))).toBe('already');
    expect(e.getFragmentShader()).toBe(once);
    e.dispose();
  });

  it('logs once and leaves a shader it does not recognise', () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    let shader = 'void other() {}';
    const fake = { getFragmentShader: () => shader, setFragmentShader: (s: string) => (shader = s) };
    expect(patchLensFlareEarlyOut(fake)).toBe('failed');
    expect(err).toHaveBeenCalledTimes(1);
    expect(shader).toBe('void other() {}');
  });
});
