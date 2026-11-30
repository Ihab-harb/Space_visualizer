import type { TimerAvailability } from './timerAvailability';

export const PACING = { maxInFlight: 1 } as const;

export interface FramePacer {
  shouldRender(): boolean;
  afterRender(): void;
  dispose(): void;
}

export function pacingWanted(availability: TimerAvailability): boolean {
  return availability === 'missing';
}

interface RenderCadence {
  lastSubmissionMs: number | null;
  pendingIntervalMs: number | null;
}

const pacedCanvases = new WeakMap<EventTarget, RenderCadence>();

/** Auto consumes each measured interval once. A skipped composer frame supplies no timing evidence. */
export function takeAutoFrameMs(canvas: EventTarget, rafMs: number): number | null {
  const cadence = pacedCanvases.get(canvas);
  if (!cadence) return rafMs;
  const interval = cadence.pendingIntervalMs;
  cadence.pendingIntervalMs = null;
  return interval;
}

/** A fence marks the end of each submitted frame. Poll only the oldest: commands complete in order. */
export function createFramePacer(gl: WebGL2RenderingContext, opts: { maxInFlight: 1 | 2 }): FramePacer {
  const fences: WebGLSync[] = [];
  return {
    shouldRender() {
      while (fences.length && gl.getSyncParameter(fences[0]!, gl.SYNC_STATUS) === gl.SIGNALED) {
        gl.deleteSync(fences.shift()!);
      }
      return fences.length <= opts.maxInFlight;
    },
    afterRender() {
      const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      if (fence) {
        fences.push(fence);
        gl.flush();
      }
    },
    dispose() {
      for (const fence of fences) gl.deleteSync(fence);
      fences.length = 0;
    },
  };
}

/** Leave the latest image on screen while the GPU catches up. */
export function installPacing(composer: { render(dt?: number): void }, pacer: FramePacer, canvas: EventTarget & { ownerDocument?: Document | null }): () => void {
  const original = composer.render;
  const cadence: RenderCadence = { lastSubmissionMs: null, pendingIntervalMs: null };
  const resetCadence = () => {
    cadence.lastSubmissionMs = null;
    cadence.pendingIntervalMs = null;
  };
  pacedCanvases.set(canvas, cadence);
  canvas.addEventListener('webglcontextlost', resetCadence);
  canvas.ownerDocument?.addEventListener('visibilitychange', resetCadence);
  composer.render = function (dt) {
    if (!pacer.shouldRender()) return;
    original.call(this, dt);
    pacer.afterRender();
    const submittedAt = performance.now();
    cadence.pendingIntervalMs = cadence.lastSubmissionMs === null ? null : submittedAt - cadence.lastSubmissionMs;
    cadence.lastSubmissionMs = submittedAt;
  };
  return () => {
    composer.render = original;
    canvas.removeEventListener('webglcontextlost', resetCadence);
    canvas.ownerDocument?.removeEventListener('visibilitychange', resetCadence);
    if (pacedCanvases.get(canvas) === cadence) pacedCanvases.delete(canvas);
  };
}
