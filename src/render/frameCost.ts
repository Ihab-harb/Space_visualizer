import { frameStats, medianOf, type FrameStats } from './frameStats';

export interface FrameCost {
  /** Null until the timer's result for this frame arrives (a few frames late), or always without the timer. */
  gpuMs: number | null;
  cpuMs: number;
  programsAdded: number;
  texturesAdded: number;
}

export interface FrameCostSummary {
  source: 'gpu-timer' | 'cpu';
  gpu: FrameStats | null;
  cpu: FrameStats;
  /** Median GPU ms per composer pass label (only filled while per-pass timing is on). */
  perPassMs: Record<string, number>;
  /** Frames whose CPU time or GPU time was over 250 ms. */
  longFrames: Array<{ frame: number; cpuMs: number; gpuMs: number | null; programsAdded: number; texturesAdded: number }>;
}

export interface FrameCostLog {
  push(frame: number, cost: FrameCost): void;
  /** Sets a frame's GPU time. A frame that already left the ring is ignored. */
  setGpu(frame: number, ms: number): void;
  /** Adds one per-pass sample. */
  addPass(label: string, ms: number): void;
  summary(): FrameCostSummary;
  /** The GPU time of the newest frame that has one (Auto reads it); null when none, or when it is stale. */
  latestGpuMs(): number | null;
  clear(): void;
}

const LONG_MS = 250;
/** A GPU time above this is a timer glitch, not a frame: it never reaches the log. */
export const MAX_GPU_MS = 10_000;
/** `latestGpuMs` is null when the newest GPU time is this many frames behind the newest frame (the timer stalled). */
export const STALE_GPU_FRAMES = 30;
const PASS_SAMPLES = 2000;

export function createFrameCostLog(capacity = 300): FrameCostLog {
  const frames = new Float64Array(capacity).fill(NaN);
  const gpu = new Float64Array(capacity);
  const cpu = new Float64Array(capacity);
  const programs = new Uint32Array(capacity);
  const textures = new Uint32Array(capacity);
  const passes = new Map<string, number[]>();
  let head = 0; // next slot to write
  let count = 0;
  let skippedFrame = false;

  return {
    push(frame, cost) {
      if (capacity === 0) return;
      if (!count) head = frame % capacity;
      if (head !== frame % capacity) skippedFrame = true;
      frames[head] = frame;
      gpu[head] = cost.gpuMs ?? NaN;
      cpu[head] = cost.cpuMs;
      programs[head] = cost.programsAdded;
      textures[head] = cost.texturesAdded;
      head = (head + 1) % capacity;
      count = Math.min(count + 1, capacity);
    },
    setGpu(frame, ms) {
      if (!(ms >= 0 && ms <= MAX_GPU_MS)) return;
      const slot = frame % capacity;
      if (frames[slot] === frame) gpu[slot] = ms;
      else if (skippedFrame) {
        const found = frames.indexOf(frame);
        if (found >= 0) gpu[found] = ms;
      }
    },
    addPass(label, ms) {
      if (!(ms >= 0 && ms <= MAX_GPU_MS)) return;
      const list = passes.get(label) ?? [];
      list.push(ms);
      if (list.length > PASS_SAMPLES) list.shift();
      passes.set(label, list);
    },
    summary() {
      const cpuTimes: number[] = [];
      const gpuTimes: number[] = [];
      const longFrames: FrameCostSummary['longFrames'] = [];
      for (let i = 0; i < count; i++) {
        const slot = (head + capacity - count + i) % capacity;
        const gpuMs = Number.isNaN(gpu[slot]) ? null : gpu[slot]!;
        const cpuMs = cpu[slot]!;
        cpuTimes.push(cpuMs);
        if (gpuMs !== null) gpuTimes.push(gpuMs);
        if (cpuMs > LONG_MS || (gpuMs ?? 0) > LONG_MS) {
          longFrames.push({ frame: frames[slot]!, cpuMs, gpuMs, programsAdded: programs[slot]!, texturesAdded: textures[slot]! });
        }
      }
      const perPassMs: Record<string, number> = {};
      for (const [label, list] of passes) perPassMs[label] = Math.round(medianOf(list) * 100) / 100;
      return {
        source: gpuTimes.length > 0 ? 'gpu-timer' : 'cpu',
        gpu: gpuTimes.length > 0 ? frameStats(gpuTimes) : null,
        cpu: frameStats(cpuTimes),
        perPassMs,
        longFrames,
      };
    },
    latestGpuMs() {
      const newestSlot = (head + capacity - 1) % capacity;
      for (let i = 0; i < count; i++) {
        const slot = (newestSlot + capacity - i) % capacity;
        if (frames[newestSlot]! - frames[slot]! > STALE_GPU_FRAMES) return null;
        if (!Number.isNaN(gpu[slot])) return gpu[slot]!;
      }
      return null;
    },
    clear() {
      count = 0;
      skippedFrame = false;
      frames.fill(NaN);
      passes.clear();
    },
  };
}

/** The app's one log, read by the dev read-out and by Auto. About 20 s at 60 fps. */
export const frameCostLog = createFrameCostLog(1200);
