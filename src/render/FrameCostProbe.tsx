import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import { frameCostLog } from './frameCost';
import { manageGpuTimer, type GpuTimer } from './gpuTimer';

interface ComposerPass {
  name: string;
  render: (...args: unknown[]) => void;
  effects?: Array<{ name: string }>;
}

/** A pass's query label (spec 3.2): `<index>:<pass name>[<effect names>]`. */
function passLabel(pass: ComposerPass, index: number): string {
  const effects = pass.effects ? `[${pass.effects.map((e) => e.name.replace('Effect', '')).join('+')}]` : '';
  return `${index}:${pass.name}${effects}`;
}

/**
 * Times each frame: CPU from the first useFrame to the end of the composer's render, GPU from a timer query round the
 * same span, and the programs and textures that appeared in it. Runs in every build (Auto reads the GPU time); only
 * `window.__svFrameCost` and the per-pass timing are dev only.
 */
export function FrameCostProbe() {
  const gl = useThree((s) => s.gl);
  const timer = useRef<GpuTimer | null>(null);
  const perPass = useRef(false);
  const wrapped = useRef(new WeakSet<object>());
  const frame = useRef(0);
  const cpuStart = useRef(0);
  const programs = useRef(0);
  const textures = useRef(0);
  const framesQueried = useRef(new Set<number>());
  /** Per-pass mode: the sum of a frame's pass times, committed once a later frame's sample shows it is complete. */
  const passSums = useRef(new Map<number, number>());

  useEffect(() => {
    const resetCounters = () => {
      frame.current = 0;
      framesQueried.current.clear();
      passSums.current.clear();
    };
    // Dispose on context loss, make again on restore (the queries die with the context).
    const managed = manageGpuTimer(gl.domElement, gl.getContext() as WebGL2RenderingContext, 64, () => {
      resetCounters();
      timer.current = managed.current;
    });
    timer.current = managed.current;
    const onLost = () => {
      timer.current = null;
    };
    gl.domElement.addEventListener('webglcontextlost', onLost);
    if (import.meta.env.DEV) {
      window.__svFrameCost = (opts) => {
        if (opts?.perPass !== undefined) perPass.current = opts.perPass;
        const summary = { ...frameCostLog.summary(), latestGpuMs: frameCostLog.latestGpuMs() };
        if (opts?.reset) frameCostLog.clear();
        return summary;
      };
    }
    return () => {
      gl.domElement.removeEventListener('webglcontextlost', onLost);
      managed.dispose();
      timer.current = null;
      if (import.meta.env.DEV) delete window.__svFrameCost;
    };
  }, [gl]);

  useFrame(() => {
    const t = timer.current;
    cpuStart.current = performance.now();
    programs.current = gl.info.programs?.length ?? 0;
    textures.current = gl.info.memory.textures;
    if (!t) return;
    // A query still open here belongs to a frame that threw before its end: close it and drop its result.
    t.abandon();
    framesQueried.current.clear();
    for (const s of t.collect()) {
      if (s.label === 'frame') frameCostLog.setGpu(s.frame, s.ms);
      else {
        frameCostLog.addPass(s.label, s.ms);
        for (const [f, sum] of passSums.current) {
          if (f < s.frame) {
            frameCostLog.setGpu(f, sum);
            passSums.current.delete(f);
          }
        }
        passSums.current.set(s.frame, (passSums.current.get(s.frame) ?? 0) + s.ms);
      }
    }
    if (import.meta.env.DEV && perPass.current) {
      const composer = window.__svComposer?.() as { passes?: ComposerPass[] } | null | undefined;
      composer?.passes?.forEach((pass, i) => {
        if (wrapped.current.has(pass)) return;
        wrapped.current.add(pass);
        const original = pass.render;
        const label = passLabel(pass, i);
        pass.render = function (this: unknown, ...args: unknown[]) {
          // Read the timer now, not at wrap time: a context restore replaces it.
          const live = timer.current;
          const timed = perPass.current && live !== null && live.begin(label);
          original.apply(this, args);
          if (timed) live!.end();
        };
      });
    } else if (t.begin('frame')) framesQueried.current.add(frame.current);
  }, -3);

  useFrame(() => {
    const t = timer.current;
    const f = frame.current++;
    if (t && framesQueried.current.delete(f)) t.end();
    frameCostLog.push(f, {
      gpuMs: null,
      cpuMs: performance.now() - cpuStart.current,
      programsAdded: Math.max(0, (gl.info.programs?.length ?? 0) - programs.current),
      texturesAdded: Math.max(0, gl.info.memory.textures - textures.current),
    });
    t?.nextFrame();
  }, 2);
  return null;
}
