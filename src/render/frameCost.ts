import { frameStats, type FrameStats } from './frameStats';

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
  /** The GPU time of the newest frame that has one (Auto reads it). */
  latestGpuMs(): number | null;
  clear(): void;
}

const LONG_MS = 250;
const PASS_SAMPLES = 2000;

export function createFrameCostLog(capacity = 300): FrameCostLog {
  let entries: Array<{ frame: number; cost: FrameCost }> = [];
  let passes = new Map<string, number[]>();
  const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[xs.length >> 1]!;

  return {
    push(frame, cost) {
      entries.push({ frame, cost: { ...cost } });
      if (entries.length > capacity) entries.shift();
    },
    setGpu(frame, ms) {
      const e = entries.find((x) => x.frame === frame);
      if (e) e.cost.gpuMs = ms;
    },
    addPass(label, ms) {
      const list = passes.get(label) ?? [];
      list.push(ms);
      if (list.length > PASS_SAMPLES) list.shift();
      passes.set(label, list);
    },
    summary() {
      const gpuTimes = entries.flatMap((e) => (e.cost.gpuMs === null ? [] : [e.cost.gpuMs]));
      const perPassMs: Record<string, number> = {};
      for (const [label, list] of passes) perPassMs[label] = Math.round(median(list) * 100) / 100;
      return {
        source: gpuTimes.length > 0 ? 'gpu-timer' : 'cpu',
        gpu: gpuTimes.length > 0 ? frameStats(gpuTimes) : null,
        cpu: frameStats(entries.map((e) => e.cost.cpuMs)),
        perPassMs,
        longFrames: entries
          .filter((e) => e.cost.cpuMs > LONG_MS || (e.cost.gpuMs ?? 0) > LONG_MS)
          .map((e) => ({
            frame: e.frame,
            cpuMs: e.cost.cpuMs,
            gpuMs: e.cost.gpuMs,
            programsAdded: e.cost.programsAdded,
            texturesAdded: e.cost.texturesAdded,
          })),
      };
    },
    latestGpuMs() {
      for (let i = entries.length - 1; i >= 0; i--) {
        const g = entries[i]!.cost.gpuMs;
        if (g !== null) return g;
      }
      return null;
    },
    clear() {
      entries = [];
      passes = new Map();
    },
  };
}

/** The app's one log, read by the dev read-out and by Auto. About 20 s at 60 fps. */
export const frameCostLog = createFrameCostLog(1200);
