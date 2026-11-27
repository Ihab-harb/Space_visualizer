import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import { frameCostLog } from './frameCost';
import { createGpuTimer, type GpuTimer } from './gpuTimer';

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
    const t = createGpuTimer(gl.getContext() as WebGL2RenderingContext, 64);
    timer.current = t;
    if (import.meta.env.DEV) {
      window.__svFrameCost = (opts) => {
        if (opts?.perPass !== undefined) perPass.current = opts.perPass;
        const summary = { ...frameCostLog.summary(), latestGpuMs: frameCostLog.latestGpuMs() };
        if (opts?.reset) frameCostLog.clear();
        return summary;
      };
    }
    return () => {
      t?.dispose();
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
          const timed = perPass.current && t.begin(label);
          original.apply(this, args);
          if (timed) t.end();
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
