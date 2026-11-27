const ORDER = ['low', 'medium', 'high'];

export interface AutoAnalysis {
  changes: number;
  /** A step down followed later by a step up, or the reverse, other than a probe. */
  reversed: boolean;
  /** Probes: an up step followed directly by a down step back to the level before it (Auto's one designed try). */
  probes: number;
  /** The level did not change over the last `settleSamples` samples. */
  settled: boolean;
  /** The last sampled level, or '' for none. */
  final: string;
}

/** Analyses sampled `data-quality` values from an Auto run (used by the perf probe). */
export function analyseAutoLevels(levels: readonly string[], settleSamples = 10): AutoAnalysis {
  const steps: Array<{ from: number; to: number }> = [];
  for (let i = 1; i < levels.length; i++) {
    if (levels[i] !== levels[i - 1]) steps.push({ from: ORDER.indexOf(levels[i - 1]!), to: ORDER.indexOf(levels[i]!) });
  }
  const changes = steps.length;
  let lastDir = 0;
  let reversed = false;
  let probes = 0;
  for (let i = 0; i < steps.length; i++) {
    const step = steps[i]!;
    const next = steps[i + 1];
    if (step.to > step.from && next && next.to < next.from && next.to === step.from) {
      probes++;
      lastDir = -1; // the probe ends with a step down
      i++;
      continue;
    }
    const dir = Math.sign(step.to - step.from);
    if (lastDir !== 0 && dir !== lastDir) reversed = true;
    lastDir = dir;
  }
  const tail = levels.slice(-settleSamples);
  const settled = tail.length >= settleSamples && tail.every((l) => l === tail[0]);
  return { changes, reversed, probes, settled, final: levels[levels.length - 1] ?? '' };
}
