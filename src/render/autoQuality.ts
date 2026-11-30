import { LEVELS_LOW_TO_HIGH, stepDown, stepUp, type QualityLevel } from './quality';

/** Spec §5 Auto mode. */
export const AUTO_QUALITY = {
  warmupMs: 3000,
  windowMs: 2000,
  /** Spec §12: a 60 Hz display's frame deltas jitter around 16.7 ms, so 20 ms leaves margin without waiting for a real stall. */
  downAboveMs: 20,
  upBelowMs: 12,
  upHoldMs: 10000,
  cooldownMs: 5000,
  /** Frames longer than this (tab switch, debugger pause, one-off hitch) never enter the median. */
  ignoreAboveMs: 250,
  /**
   * Long frames are evidence when they persist (final-review ruling C1): this many consecutive ones, or at least two
   * consecutive ones totalling more than longWithinWindowMs, drop straight to Low. Any normal frame resets the run, so
   * start-up compile hitches separated by normal frames never add up. A frame longer than the whole window is a
   * pause, not rendering, and never counts.
   */
  longRunFrames: 3,
  longWithinWindowMs: 1000,
} as const;

/** Each synchronous Auto sample fills and sorts this shared buffer. No caller retains a view of it. */
let scratch = new Float64Array(256);

function ensureScratch(count: number): Float64Array {
  if (scratch.length < count) scratch = new Float64Array(Math.max(count, scratch.length * 2));
  return scratch;
}

/** The median of the first `count` scratch values (sorts them in place; typed-array sort is numeric). */
function medianOfScratch(count: number): number {
  const s = scratch.subarray(0, count).sort();
  const mid = count >> 1;
  return count % 2 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2;
}

export function median(values: readonly number[]): number {
  const s = ensureScratch(values.length);
  for (let i = 0; i < values.length; i++) s[i] = values[i]!;
  return medianOfScratch(values.length);
}

/** A transition counts as moving while its progress changed within this long. */
export const TRANSITION_MOVING_MS = 500;
/** A continuous run of transition frames is trusted for this long at most (a close then an open takes about 2.4 s). */
export const TRANSITION_MAX_MS = 4000;

/**
 * Whether the current frame belongs to a moving Explore transition (so Auto ignores it). `eligible` is false when no view
 * is open; progress at 1 is settled. A progress that stopped changing (details never ready, so it stays at 0) is not a
 * transition, and a run is capped at TRANSITION_MAX_MS, after which frames count again until the run ends.
 */
export function createTransitionGate() {
  let lastProgress = Number.NaN;
  let lastChangeAt = Number.NEGATIVE_INFINITY;
  let runStart: number | null = null;
  return (eligible: boolean, progress: number, nowMs: number): boolean => {
    if (progress !== lastProgress) {
      lastProgress = progress;
      lastChangeAt = nowMs;
    }
    if (!eligible || progress >= 1 || nowMs - lastChangeAt > TRANSITION_MOVING_MS) {
      runStart = null;
      return false;
    }
    runStart ??= nowMs;
    return nowMs - runStart <= TRANSITION_MAX_MS;
  };
}

export type AutoQuality = ReturnType<typeof createAutoQuality>;

interface Sample {
  t: number;
  /** What a step-down judges: the slower of the CPU frame and the GPU time. */
  cost: number;
  /** What a step-up judges: the GPU time when known (it hides behind vsync), else the frame. */
  headroom: number;
}

export function createAutoQuality(start: QualityLevel, config: typeof AUTO_QUALITY = AUTO_QUALITY) {
  let level = start;
  let startedAt: number | null = null;
  let lastChangeAt = Number.NEGATIVE_INFINITY;
  let fastSince: number | null = null;
  let window: Sample[] = [];
  /** The current run of consecutive long frames (over ignoreAboveMs, up to windowMs); any normal frame resets it. */
  let longRun = 0;
  let longRunMs = 0;
  /** The last step up, so a quick reversal can block that level (back-off, ruling I2). */
  let lastUp: { to: QualityLevel; at: number } | null = null;
  /** Levels a step-up may no longer reach until `reset` (a new scene) or a new controller (Auto entry). */
  const blocked = new Set<QualityLevel>();

  const rank = (l: QualityLevel) => LEVELS_LOW_TO_HIGH.indexOf(l);
  const change = (next: QualityLevel, now: number): QualityLevel | null => {
    if (next === level) return null;
    if (rank(next) < rank(level)) {
      // A step up reversed within cooldown + window: that level cannot hold, so never try it again.
      if (lastUp && lastUp.to === level && now - lastUp.at <= config.cooldownMs + config.windowMs) blocked.add(level);
      lastUp = null;
    } else {
      lastUp = { to: next, at: now };
    }
    level = next;
    lastChangeAt = now;
    window = [];
    longRun = 0;
    longRunMs = 0;
    fastSince = null;
    return level;
  };

  return {
    get level() {
      return level;
    },
    /** A new scene (another target body, Explore entered or left): what was learned about one view does not hold for the
     * next. Clears the blocked levels and the step-up memory, and starts the warm-up and the windows again. The level stays. */
    reset() {
      blocked.clear();
      lastUp = null;
      startedAt = null;
      lastChangeAt = Number.NEGATIVE_INFINITY;
      fastSince = null;
      window = [];
      longRun = 0;
      longRunMs = 0;
    },
    /** One frame. visible is false while the page is hidden; such frames never count. gpuMs is the newest GPU time (null when
     * there is no timer or it is stale; the probe has already dropped bogus values). transitioning is true while an Explore view
     * transition runs: such normal frames go into neither median and restart the step-up hold, like hidden frames; the
     * long-frame rule still reads them. Returns the new level on a change. */
    sample(frameMs: number, nowMs: number, visible = true, gpuMs: number | null = null, transitioning = false): QualityLevel | null {
      if (startedAt === null) startedAt = nowMs;
      if (!(frameMs > 0)) return null;
      if (!visible || frameMs > config.windowMs) {
        // Hidden, or a pause longer than the window: no evidence either way, and the fast hold starts again.
        fastSince = null;
        longRun = 0;
        longRunMs = 0;
        return null;
      }
      if (frameMs > config.ignoreAboveMs) {
        fastSince = null;
        longRun++;
        longRunMs += frameMs;
        const sustained = longRun >= config.longRunFrames || (longRun >= 2 && longRunMs > config.longWithinWindowMs);
        // Ignores the warm-up, but not the cooldown: the rebuild after a change compiles shaders in long frames.
        // The cooldown also starts at the first sample (start-up, and Auto entry: resyncAuto makes a new controller),
        // because the first seconds compile shaders and upload textures. Only this rule is gated by it; the median
        // rule keeps its own 3 s warm-up (spec 5).
        if (sustained && nowMs - Math.max(lastChangeAt, startedAt) >= config.cooldownMs) return change('low', nowMs);
        return null;
      }
      longRun = 0;
      longRunMs = 0;
      if (transitioning) {
        fastSince = null;
        return null;
      }
      window.push({ t: nowMs, cost: gpuMs === null ? frameMs : Math.max(frameMs, gpuMs), headroom: gpuMs ?? frameMs });
      while (window.length > 0 && window[0]!.t < nowMs - config.windowMs) window.shift();
      if (nowMs - startedAt < config.warmupMs) return null;
      if (nowMs - lastChangeAt < config.cooldownMs) return null;
      const covered = window.length > 1 ? nowMs - window[0]!.t : 0;
      if (covered < config.windowMs * 0.9) return null;
      const s = ensureScratch(window.length);
      for (let i = 0; i < window.length; i++) s[i] = window[i]!.cost;
      if (medianOfScratch(window.length) > config.downAboveMs) return change(stepDown(level), nowMs);
      for (let i = 0; i < window.length; i++) s[i] = window[i]!.headroom;
      if (medianOfScratch(window.length) < config.upBelowMs) {
        fastSince ??= nowMs;
        const up = stepUp(level);
        if (!blocked.has(up) && nowMs - fastSince >= config.upHoldMs) return change(up, nowMs);
      } else {
        fastSince = null;
      }
      return null;
    },
  };
}

/** The controller to keep after the level changed: the same one if it made the change, else a fresh one at that level. */
export function resyncAuto(current: AutoQuality | null, level: QualityLevel): AutoQuality {
  return current !== null && current.level === level ? current : createAutoQuality(level);
}
