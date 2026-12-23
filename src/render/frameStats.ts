export interface FrameStats {
  frames: number;
  medianMs: number;
  meanMs: number;
  p95Ms: number;
  maxMs: number;
  over50: number;
  over250: number;
}

const middleSample = (sorted: readonly number[]) => sorted[sorted.length >> 1] ?? 0;

/** The upper middle sample of a sorted copy. */
export function medianOf(values: ArrayLike<number>): number {
  return middleSample(Array.from(values).sort((a, b) => a - b));
}

/** Summarises frame-to-frame times in ms (used by the perf probe). The median is at `n >> 1` of the sorted list, p95 at `floor(n * 0.95)`. */
export function frameStats(times: readonly number[]): FrameStats {
  const n = times.length;
  if (n === 0) return { frames: 0, medianMs: 0, meanMs: 0, p95Ms: 0, maxMs: 0, over50: 0, over250: 0 };
  const sorted = [...times].sort((a, b) => a - b);
  return {
    frames: n,
    medianMs: middleSample(sorted),
    meanMs: sorted.reduce((a, b) => a + b, 0) / n,
    p95Ms: sorted[Math.floor(n * 0.95)]!,
    maxMs: sorted[n - 1]!,
    over50: sorted.filter((t) => t > 50).length,
    over250: sorted.filter((t) => t > 250).length,
  };
}
