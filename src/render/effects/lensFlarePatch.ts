/**
 * The library's lens flare computes every ghost, halo and glare term for every pixel, then multiplies them by (1 - opacity).
 * `useSunFx` drives opacity to 1 whenever the flare is hidden (Sun off screen, behind the camera, or Explore), and the result
 * is then exactly the input colour. This line returns it before the work. It keys on the `opacity` uniform only: no uniform,
 * blend function or pass layout changes, so the flare shows on the same frame its opacity drops below 1 with no recompile.
 */
export const FLARE_EARLY_OUT = 'if (opacity >= 0.999) { outputColor = inputColor; return; }';

const MAIN_IMAGE = /void\s+mainImage\s*\(\s*vec4\s+inputColor\s*,\s*vec2\s+uv\s*,\s*out\s+vec4\s+outputColor\s*\)\s*\{/;

export type FlarePatchResult = 'patched' | 'already' | 'failed';

/** Inserts `FLARE_EARLY_OUT` as the first statement of `mainImage`. Call once, before the effect joins a pass. */
export function patchLensFlareEarlyOut(effect: { getFragmentShader(): string | null; setFragmentShader(shader: string): void }): FlarePatchResult {
  const shader = effect.getFragmentShader();
  if (shader?.includes(FLARE_EARLY_OUT)) return 'already';
  const match = shader ? MAIN_IMAGE.exec(shader) : null;
  if (!shader || !match) {
    console.error('Lens flare early-out not applied: the fragment shader has no mainImage(vec4 inputColor, vec2 uv, out vec4 outputColor).');
    return 'failed';
  }
  const at = match.index + match[0].length;
  effect.setFragmentShader(`${shader.slice(0, at)}\n      ${FLARE_EARLY_OUT}${shader.slice(at)}`);
  return 'patched';
}
