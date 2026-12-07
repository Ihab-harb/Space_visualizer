import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import { composerFrameSubmitted } from './framePacing';
import { frameCostLog } from './frameCost';
import { manageGpuTimer, type GpuTimer } from './gpuTimer';
import { setTimerAvailability } from './timerAvailability';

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
 * Times the frame callbacks on the CPU and the composer render on the GPU. Also counts new programs and textures.
 * Runs in every build (Auto reads the GPU time); only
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
  const frameQueryOpen = useRef(false);
  const firstMeasuredFrame = useRef(0);
  /** Per-pass mode: the sum of a frame's pass times, committed once a later frame's sample shows it is complete. */
  const passSums = useRef(new Map<number, number>());

  useEffect(() => {
    const resetCounters = () => {
      frame.current = 0;
      frameQueryOpen.current = false;
      firstMeasuredFrame.current = 0;
      passSums.current.clear();
      frameCostLog.clear();
    };
    // Dispose on context loss, make again on restore (the queries die with the context).
    const publishTimer = () => {
      resetCounters();
      timer.current = managed.current;
      setTimerAvailability(timer.current ? 'present' : 'missing');
    };
    const managed = manageGpuTimer(gl.domElement, gl.getContext() as WebGL2RenderingContext, 64, publishTimer);
    publishTimer();
    const onLost = () => {
      timer.current = null;
      setTimerAvailability('unknown');
    };
    gl.domElement.addEventListener('webglcontextlost', onLost);
    if (import.meta.env.DEV) {
      window.__svFrameCost = (opts) => {
        if (opts?.perPass !== undefined) perPass.current = opts.perPass;
        const summary = { ...frameCostLog.summary(), latestGpuMs: frameCostLog.latestGpuMs() };
        if (opts?.reset) {
          firstMeasuredFrame.current = frame.current;
          passSums.current.clear();
          frameCostLog.clear();
        }
        return summary;
      };
    }
    return () => {
      gl.domElement.removeEventListener('webglcontextlost', onLost);
      managed.dispose();
      timer.current = null;
      setTimerAvailability('unknown');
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
    frameQueryOpen.current = false;
    for (const s of t.collect()) {
      if (s.frame < firstMeasuredFrame.current) continue;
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
    }
  }, -3);

  // The composer renders at priority 1. Keep uploads and other frame callbacks outside the GPU query.
  useFrame(() => {
    if (!perPass.current) frameQueryOpen.current = timer.current?.begin('frame') ?? false;
  }, 0.9);

  useFrame(() => {
    if (frameQueryOpen.current) {
      if (composerFrameSubmitted(gl.domElement)) timer.current?.end();
      else timer.current?.abandon();
    }
    frameQueryOpen.current = false;
  }, 1.1);

  useFrame(() => {
    const f = frame.current++;
    frameCostLog.push(f, {
      gpuMs: null,
      cpuMs: performance.now() - cpuStart.current,
      programsAdded: Math.max(0, (gl.info.programs?.length ?? 0) - programs.current),
      texturesAdded: Math.max(0, gl.info.memory.textures - textures.current),
    });
    timer.current?.nextFrame();
  }, 2);
  return null;
}
