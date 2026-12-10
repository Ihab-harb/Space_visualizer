import { useFrame, useThree } from '@react-three/fiber';
import { Bloom, ChromaticAberration, DepthOfField, EffectComposer, EffectGroup, GodRays, LensFlareEffect, Noise, ToneMapping, Vignette } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import { EffectPass } from 'postprocessing';
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type JSX } from 'react';
import type { BloomEffect, DepthOfFieldEffect, EffectComposer as EffectComposerImpl, GodRaysEffect } from 'postprocessing';
import { Color, Mesh, MeshBasicMaterial, SphereGeometry, Vector2, Vector3 } from 'three';
import type { Body } from '../core/catalog/schema';
import { useFrameState } from '../scene/FrameStateContext';
import { useStage } from '../state/exhibitStage';
import { useRenderStore } from '../state/renderStore';
import { useSelectionStore } from '../state/selectionStore';
import { DOF_BOKEH, dofFocusOn, dofSettings, ensureCocPatched } from './dof';
import { useViewStore } from '../state/viewStore';
import { AnamorphicStreakEffect } from './effects/AnamorphicStreakEffect';
import { ExposureEffect } from './effects/ExposureEffect';
import { patchLensFlareEarlyOut } from './effects/lensFlarePatch';
import { LowResFlareEffect } from './effects/lowResFlare';
import { createFramePacer, installPacing, PACING, pacingWanted } from './framePacing';
import { composerGroups } from './passSegments';
import { getTimerAvailability, subscribeTimerAvailability } from './timerAvailability';
import { activePasses, EXHIBIT_MEDIUM_STEP, exhibitPresetFor, PRESETS, type PassId } from './quality';
import { skipWhenInvisible, sunExploreWeight, useSunFx } from './sunFx';

/** Filmic operator, chosen over ACES on the golden views (Decision 0007). */
export const FILMIC_TONE_MAPPING = ToneMappingMode.AGX;

// Look constants tuned in M2a.2 Task 9 (illustrative; Decision 0007 records start and final values).
/**
 * Anamorphic streaks. threshold and maxExcess are HDR units before exposure and tone mapping; the threshold sits above the
 * Earth limb so only the Sun streaks. Gap-free taps every 2 px (bilinear pairs) reach reachPx: 30 taps a side at High
 * (61 fetches per pixel, one row, so cache-friendly). Medium and Low have no streaks; the light kernel (18 taps a side) is
 * kept for a preset that turns streaks on at the light detail level.
 */
export const STREAKS = {
  threshold: 3,
  maxExcess: 2,
  full: { strength: 3, reachPx: 60, falloffPx: 20 },
  light: { strength: 1.8, reachPx: 36, falloffPx: 12 },
} as const;
/** Lens flare. colorGain also scales the library's broad ghost terms, which veil the whole frame (magenta) when high. */
export const FLARE = { glareSize: 0.08, colorGain: [3, 2.7, 2.1] as const } as const;
export const GOD_RAYS = { weight: 0.3, exposure: 0.35 } as const;
export const BLOOM_INTENSITY = { effects: 1.1, plain: 0.6 } as const;
/** Bloom is scaled by this while the Sun is explored, so its zones read (spec §6; illustrative). */
export const SUN_EXPLORE_BLOOM = 0.35;

export function EffectsStack({ bodies }: { bodies: readonly Body[] }) {
  const frame = useFrameState();
  const level = useRenderStore((s) => s.level);
  const effects = useRenderStore((s) => s.effects);
  const preset = PRESETS[level];
  const stage = useStage();
  const dofDetail = stage && exhibitPresetFor(level, EXHIBIT_MEDIUM_STEP).dof === 'strong' ? 'exhibit' : preset.detailFx;
  const passes = activePasses(level, effects);

  const sun = bodies.find((b) => b.category === 'star');
  // Proxy sphere for the god rays; deliberately not in the scene graph (useSunFx places it camera-relative each frame).
  const proxy = useMemo(
    () => new Mesh(new SphereGeometry(1, 32, 16), new MeshBasicMaterial({ color: new Color(sun?.display.color ?? '#ffd27a').multiplyScalar(1.5), transparent: true, depthWrite: false })),
    [sun?.display.color],
  );
  useEffect(
    () => () => {
      proxy.geometry.dispose();
      (proxy.material as MeshBasicMaterial).dispose();
    },
    [proxy],
  );
  const flare = useMemo(() => {
    const effect = new LensFlareEffect({
      glareSize: FLARE.glareSize,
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
      colorGain: new Color(...FLARE.colorGain),
      opacity: 1, // library semantics: 1 hides the flare; useSunFx drives it from the Sun's weight
    });
    // Return the input at once while the flare is hidden (opacity 1); setFragmentShader is protected in the typings only.
    patchLensFlareEarlyOut(effect as unknown as Parameters<typeof patchLensFlareEarlyOut>[0]);
    return effect;
  }, []);
  useEffect(() => () => flare.dispose(), [flare]);
  const lowResFlare = useMemo(
    // The fixed 0.004 hue cycles/s advance by at most 0.0004 of a turn between stationary updates.
    () => effects && preset.flareResolutionScale < 1 ? new LowResFlareEffect(flare, preset.flareResolutionScale, 0.1) : null,
    [effects, flare, preset.flareResolutionScale],
  );
  useEffect(() => () => lowResFlare?.dispose(), [lowResFlare]);
  const godRays = useRef<GodRaysEffect | null>(null);
  const setGodRays = useCallback((effect: GodRaysEffect | null) => {
    godRays.current = effect;
    if (effect) skipWhenInvisible(effect as unknown as Parameters<typeof skipWhenInvisible>[0]);
  }, []);
  useSunFx({ sun, bodies, proxy, flare, godRays });

  const hasStreaks = passes.includes('streaks');
  const streaks = useMemo(() => {
    if (!hasStreaks) return null;
    const settings = preset.detailFx === 'full' ? STREAKS.full : STREAKS.light;
    return new AnamorphicStreakEffect({ threshold: STREAKS.threshold, maxExcess: STREAKS.maxExcess, ...settings });
  }, [hasStreaks, preset.detailFx]);
  useEffect(() => {
    if (import.meta.env.DEV) window.__svStreaks = () => streaks !== null;
    return () => {
      if (import.meta.env.DEV) delete window.__svStreaks;
      streaks?.dispose();
    };
  }, [streaks]);
  const dof = useRef<DepthOfFieldEffect | null>(null);
  const dofTarget = useMemo(() => new Vector3(), []);
  const bloom = useRef<BloomEffect | null>(null);
  useFrame(() => {
    if (!bloom.current) return;
    const base = effects ? BLOOM_INTENSITY.effects : BLOOM_INTENSITY.plain;
    bloom.current.intensity = base * (1 - (1 - SUN_EXPLORE_BLOOM) * (sun ? sunExploreWeight(frame.explore, sun.id) : 0));
  });
  useFrame(() => {
    // Explore focuses the explored body even when the selection changes.
    const id = frame.explore?.bodyId ?? useSelectionStore.getState().selectedId;
    const effect = dof.current;
    if (!effect || dofDetail === 'off') return;
    ensureCocPatched(effect.cocMaterial);
    const pos = id ? frame.bodyPositionsKm.get(id) : undefined;
    const r = id ? frame.bodyRenderRadiusKm.get(id) : undefined;
    // No focus (or From-body, where it would be the ground underfoot): the pass stays mounted (no composer rebuild on select or deselect) but passes its input through exactly.
    // bokehScale 0 would not: the far-field term is added unscaled.
    const focus = dofFocusOn({ view: useViewStore.getState().view, exploring: frame.explore !== null, hasFocus: !!pos && !!r });
    effect.blendMode.opacity.value = focus ? 1 : 0;
    if (!focus || !pos || !r) return;
    const ex = frame.explore?.bodyId === id ? frame.explore : null;
    const cam = frame.cameraPositionKm;
    let x = pos[0] - cam[0];
    let y = pos[1] - cam[1];
    let z = pos[2] - cam[2];
    if (ex && !stage) {
      // Realistic Explore focuses the body's centre, lifted along the view's up by the section shift.
      const lift = ex.shiftRadii * r;
      x += ex.upWorld[0] * lift;
      y += ex.upWorld[1] * lift;
      z += ex.upWorld[2] * lift;
    } else {
      // The near surface along the line of sight (as focusPoint), without allocating.
      const d = Math.hypot(x, y, z);
      if (d > r) {
        const k = (d - r) / d;
        x *= k;
        y *= k;
        z *= k;
      }
    }
    dofTarget.set(x, y, z);
    effect.target = dofTarget;
    const s = dofSettings(Math.hypot(x, y, z), dofDetail, r);
    effect.cocMaterial.focusRange = s.focusRange;
    effect.bokehScale = s.bokehScale;
  });

  const exposure = useMemo(() => new ExposureEffect(1), []);
  useEffect(() => () => exposure.dispose(), [exposure]);
  useFrame(() => {
    exposure.exposure = effects ? frame.fx.exposure : 1;
  });
  const caOffset = useMemo(() => (preset.detailFx === 'full' ? new Vector2(0.0012, 0.0012) : new Vector2(0.0007, 0.0007)), [preset.detailFx]);

  const gl = useThree((s) => s.gl);
  const [composer, setComposer] = useState<EffectComposerImpl | null>(null);
  const timerAvailability = useSyncExternalStore(subscribeTimerAvailability, getTimerAvailability);
  const paceComposer = pacingWanted(timerAvailability, stage !== null && level === 'high');
  useEffect(() => {
    if (!composer || !paceComposer) return;
    const pacer = createFramePacer(gl.getContext() as WebGL2RenderingContext, PACING);
    const restore = installPacing(composer, pacer, gl.domElement);
    // Discard every fence synchronously on loss, even if React batches loss and restoration.
    gl.domElement.addEventListener('webglcontextlost', pacer.dispose);
    return () => {
      gl.domElement.removeEventListener('webglcontextlost', pacer.dispose);
      restore();
      pacer.dispose();
    };
  }, [composer, gl, paceComposer]);
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    // EffectPass.effects is private in the typings only; read it for e2e assembly checks.
    window.__svPasses = () => (composer?.passes ?? []).filter((p): p is EffectPass => p instanceof EffectPass).map((p) => (p as unknown as { effects: Array<{ name: string }> }).effects.map((e) => e.name));
    window.__svComposer = () => composer;
    return () => {
      delete window.__svPasses;
      delete window.__svComposer;
    };
  }, [composer]);

  // HDR stage ends with tone mapping. With chromatic aberration the display stage is its own EffectPass (CA samples the raw
  // input buffer for R and B, so it must not share a pass with exposure or tone mapping); without it, vignette merges in.
  const element = (pass: PassId): JSX.Element | null => {
    switch (pass) {
      case 'bloom':
        return <Bloom key="bloom" ref={bloom} mipmapBlur levels={preset.bloomLevels} luminanceThreshold={1} intensity={effects ? BLOOM_INTENSITY.effects : BLOOM_INTENSITY.plain} />;
      case 'rays':
        return <GodRays key="rays" ref={setGodRays} resolutionScale={preset.raysResolutionScale} sun={proxy} samples={preset.detailFx === 'full' ? 60 : 40} density={0.96} decay={0.93} weight={GOD_RAYS.weight} exposure={GOD_RAYS.exposure} clampMax={1} blur />;
      case 'flare':
        return <primitive key="flare" object={lowResFlare ?? flare} />;
      case 'streaks':
        return streaks && <primitive key="streaks" object={streaks} />;
      case 'dof':
        return <DepthOfField key="dof" ref={dof} resolutionScale={preset.dofResolutionScale} bokehScale={DOF_BOKEH[dofDetail === 'off' ? 'light' : dofDetail]} />;
      case 'exposure':
        return <primitive key="exposure" object={exposure} />;
      case 'tonemap':
        return <ToneMapping key={`tonemap-${effects}`} mode={effects ? FILMIC_TONE_MAPPING : ToneMappingMode.NEUTRAL} />;
      case 'chromatic':
        return <ChromaticAberration key="chromatic" offset={caOffset} radialModulation modulationOffset={0.35} />;
      case 'vignette':
        return <Vignette key="vignette" offset={0.3} darkness={0.55} />;
      case 'grain':
        return <Noise key="grain" premultiply opacity={preset.detailFx === 'full' ? 0.035 : 0.02} />;
    }
  };
  // Each group is one EffectPass (merged effects are re-sorted by attributes; see passSegments.ts), so the composer's
  // assembly equals the spec order and no pass ever holds two convolution effects.
  const children: JSX.Element[] = composerGroups(passes).map((group) => <EffectGroup key={`pass-${group.join('+')}`}>{group.map(element)}</EffectGroup>);
  // autoClear is off so the depth GodRaysEffect copies into its light target survives into the ray pass: with the default, three
  // clears that depth (WebGLBackground clears whenever renderer.autoClear is true) before the proxy is drawn, and bodies never
  // mask the rays. R3F restores gl.autoClear after composer.render, and the RenderPass clears itself. The proxy sits at 1.02 R
  // (sunFx.PROXY_RADIUS_FACTOR) so the kept depth of the Sun's own mesh does not hide it. See Decision 0007.
  return <EffectComposer key={passes.join(',')} ref={setComposer} autoClear={false} multisampling={preset.multisampling}>{children}</EffectComposer>;
}
