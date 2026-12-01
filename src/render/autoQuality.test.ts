import { describe, expect, it } from 'vitest';
import { createAutoQuality, createTransitionGate, median, resyncAuto } from './autoQuality';

/** Feed a constant frame time from t0 for durationMs; return the levels it changed to. */
function run(
  ctrl: ReturnType<typeof createAutoQuality>,
  frameMs: number,
  t0: number,
  durationMs: number,
  gpuMs: number | null = null,
): { changes: string[]; end: number } {
  const changes: string[] = [];
  let t = t0;
  while (t < t0 + durationMs) {
    t += frameMs;
    const next = ctrl.sample(frameMs, t, true, gpuMs);
    if (next) changes.push(next);
  }
  return { changes, end: t };
}

describe('median', () => {
  it('handles odd and even counts', () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 3, 2])).toBe(2.5);
  });
});

describe('Auto quality (spec §5)', () => {
  it('steps down when 40 ms frames from 3.5 s overtake the fast samples in the 2 s window', () => {
    const c = createAutoQuality('high');
    const fast = run(c, 16.7, 0, 3500);
    expect(fast.changes).toEqual([]);
    let t = fast.end;
    while (c.level === 'high' && t < 5500) {
      t += 40;
      c.sample(40, t);
    }
    expect(c.level).toBe('medium');
    expect(t).toBeGreaterThan(4500);
    expect(t).toBeLessThanOrEqual(5500);
  });

  it('counts a run that started before the startup cooldown ended', () => {
    const c = createAutoQuality('high');
    for (let t = 16.7; t <= 4600; t += 16.7) c.sample(16.7, t);
    expect(c.sample(300, 4900)).toBeNull();
    expect(c.sample(300, 5200)).toBeNull();
    expect(c.sample(300, 5500)).toBe('low');
    expect(run(c, 16.7, 5500, 3000).changes).toEqual([]);
  });

  it('ignores everything during the 3 s warm-up', () => {
    const c = createAutoQuality('high');
    expect(run(c, 40, 0, 2900).changes).toEqual([]);
  });
  it('steps down once the 2 s median exceeds 20 ms, then waits out the cooldown', () => {
    const c = createAutoQuality('high');
    const a = run(c, 25, 0, 5200); // first decision at ~3.0 s (warm-up over, window full)
    expect(a.changes).toEqual(['medium']);
    // Still slow, but inside the 5 s cooldown that started at ~3.0 s.
    const b = run(c, 25, a.end, 2700); // until ~7.9 s
    expect(b.changes).toEqual([]);
    const d = run(c, 25, b.end, 1000); // cooldown ends at ~8.0 s; the window refilled during it
    expect(d.changes).toEqual(['low']);
    expect(run(c, 25, d.end, 20000).changes).toEqual([]); // never below Low
  });
  it('steps up only after 10 s continuously under 12 ms', () => {
    const c = createAutoQuality('low');
    // Decisions start at ~3.0 s (warm-up); the 10 s "fast" hold therefore completes at ~13.0 s.
    const a = run(c, 8, 0, 12900);
    expect(a.changes).toEqual([]);
    const b = run(c, 8, a.end, 500);
    expect(b.changes).toEqual(['medium']);
  });
  it('holds steady between the thresholds (no oscillation)', () => {
    const c = createAutoQuality('medium');
    expect(run(c, 15, 0, 60000).changes).toEqual([]);
  });
  it('rejects single spikes and ignores tab-switch gaps', () => {
    const c = createAutoQuality('high');
    let t = 0;
    const changes: string[] = [];
    for (let i = 0; i < 2000; i++) {
      const ms = i % 50 === 0 ? 120 : 10; // one 120 ms hitch every 50 frames
      t += ms;
      const next = c.sample(ms, t);
      if (next) changes.push(next);
    }
    const afterGap = c.sample(5000, t + 5000); // tab was hidden for 5 s
    expect(changes).toEqual([]);
    expect(afterGap).toBeNull();
    expect(c.level).toBe('high');
  });
});

/** Feed frames whose time depends on the controller's current level; return the changes with their times. */
function simulate(ctrl: ReturnType<typeof createAutoQuality>, frameMsAt: (level: string) => number, durationMs: number) {
  const changes: Array<{ to: string; t: number }> = [];
  let t = 0;
  while (t < durationMs) {
    const ms = frameMsAt(ctrl.level);
    t += ms;
    const next = ctrl.sample(ms, t);
    if (next) changes.push({ to: next, t });
  }
  return changes;
}

describe('Auto quality: sustained long frames (C1)', () => {
  it('drops straight to Low within 7 s when every frame takes 400 ms, once the start-up cooldown is over (ignores the warm-up)', () => {
    const c = createAutoQuality('high');
    const changes = simulate(c, () => 400, 10000);
    expect(changes.map((x) => x.to)).toEqual(['low']);
    expect(changes[0]!.t).toBeLessThanOrEqual(7000);
  });
  it('drops to Low on a 1 fps renderer (SwiftShader-like) too', () => {
    const c = createAutoQuality('high');
    const changes = simulate(c, () => 1000, 10000);
    expect(changes.map((x) => x.to)).toEqual(['low']);
    expect(changes[0]!.t).toBeLessThanOrEqual(7000);
  });
  it('ignores one isolated 5 s gap', () => {
    const c = createAutoQuality('high');
    const a = run(c, 10, 0, 4000);
    expect(c.sample(5000, a.end + 5000)).toBeNull();
    expect(run(c, 10, a.end + 5000, 3000).changes).toEqual([]);
    expect(c.level).toBe('high');
  });
  it('ignores a long pause followed by a single hitch', () => {
    const c = createAutoQuality('high');
    const a = run(c, 10, 0, 4000);
    expect(c.sample(5000, a.end + 5000)).toBeNull();
    expect(c.sample(300, a.end + 5300)).toBeNull();
    expect(run(c, 10, a.end + 5300, 3000).changes).toEqual([]);
    expect(c.level).toBe('high');
  });
  it('never counts frames while the page is not visible', () => {
    const c = createAutoQuality('high');
    let t = 0;
    for (let i = 0; i < 50; i++) {
      t += 400;
      expect(c.sample(400, t, false)).toBeNull();
    }
    expect(c.level).toBe('high');
  });
  it('waits out the cooldown after a change before acting on long frames (compile hitches after a rebuild)', () => {
    const c = createAutoQuality('high');
    const a = run(c, 25, 0, 3100);
    expect(a.changes).toEqual(['medium']);
    // Three 400 ms frames straight after the change (shader compilation) do not drop it further.
    let t = a.end;
    for (let i = 0; i < 3; i++) expect(c.sample(400, (t += 400))).toBeNull();
    expect(run(c, 15, t, 10000).changes).toEqual([]);
    expect(c.level).toBe('medium');
  });
});

describe('Auto quality: back-off and gaps (I2)', () => {
  it('settles after at most one up/down when the next level up is over 20 ms', () => {
    const c = createAutoQuality('medium');
    // 120 Hz display: Medium at 8.3 ms, High at 25 ms.
    const changes = simulate(c, (level) => (level === 'high' ? 25 : 8.3), 120000);
    expect(changes.map((x) => x.to)).toEqual(['high', 'medium']);
    expect(c.level).toBe('medium');
  });
  it('still steps up again after a reversal that came long after the step-up', () => {
    const c = createAutoQuality('medium');
    let slowFrom = Number.POSITIVE_INFINITY;
    let t = 0;
    const changes: string[] = [];
    while (t < 90000) {
      const ms = c.level === 'high' && t >= slowFrom && t < slowFrom + 8000 ? 25 : 8.3;
      t += ms;
      const next = c.sample(ms, t);
      if (next) {
        changes.push(next);
        if (next === 'high' && slowFrom === Number.POSITIVE_INFINITY) slowFrom = t + 20000; // a heavy view 20 s later
      }
    }
    expect(changes).toEqual(['high', 'medium', 'high']);
  });
  it('resets the 10 s fast hold across a hidden-tab gap, so no stale step-up follows it', () => {
    const c = createAutoQuality('low');
    const a = run(c, 8, 0, 11000); // fast since ~3 s: 8 s of the 10 s hold done
    expect(a.changes).toEqual([]);
    expect(c.sample(5000, a.end + 5000)).toBeNull(); // the tab was hidden for 5 s
    expect(run(c, 8, a.end + 5000, 5000).changes).toEqual([]);
  });
  it('resets the fast hold on hidden frames too', () => {
    const c = createAutoQuality('low');
    const a = run(c, 8, 0, 11000);
    expect(c.sample(8, a.end + 8, false)).toBeNull();
    expect(run(c, 8, a.end + 8, 5000).changes).toEqual([]);
  });
});

describe('resyncAuto (QualityGovernor)', () => {
  it('keeps the controller that made the change, with its state', () => {
    const c = createAutoQuality('high');
    run(c, 25, 0, 3100); // stepped down to Medium
    expect(c.level).toBe('medium');
    expect(resyncAuto(c, 'medium')).toBe(c);
  });
  it('restarts from a level set by anything else while in Auto', () => {
    const c = createAutoQuality('high');
    const next = resyncAuto(c, 'low');
    expect(next).not.toBe(c);
    expect(next.level).toBe('low');
    expect(resyncAuto(null, 'medium').level).toBe('medium');
  });
});

describe('Auto start-up hitches (M2a.2 residual)', () => {
  /** Real traces measured on the dev machine: two compile/upload hitches about 1 s apart with normal frames between. */
  function feed(c: ReturnType<typeof createAutoQuality>, frames: Array<[number, number]>): string[] {
    let t = 0;
    const out: string[] = [];
    for (const [ms, count] of frames) {
      for (let i = 0; i < count; i++) {
        t += ms;
        const next = c.sample(ms, t);
        if (next) out.push(next);
      }
    }
    return out;
  }
  it('does not drop for start-up hitches separated by normal frames', () => {
    const c = createAutoQuality('high');
    expect(feed(c, [[16.7, 30], [880, 1], [16.7, 60], [440, 1], [16.7, 600]])).toEqual([]);
    expect(c.level).toBe('high');
  });
  it('does not drop within the cooldown that starts at the first sample', () => {
    const c = createAutoQuality('high');
    expect(feed(c, [[400, 5]])).toEqual([]); // 2 s of consecutive long frames, inside the first 5 s
  });
  it('still drops on sustained long frames once the start-up cooldown is over', () => {
    const c = createAutoQuality('high');
    expect(feed(c, [[16.7, 330], [400, 4]])).toEqual(['low']); // ~5.5 s of normal frames, then 4 x 400 ms in a row
  });
  it('drops on two consecutive long frames totalling more than a second', () => {
    const c = createAutoQuality('high');
    expect(feed(c, [[16.7, 330], [600, 2]])).toEqual(['low']);
  });
});

describe('Auto quality reads the GPU time (H1 Task 7)', () => {
  it('steps down on GPU time when frames are vsync-capped', () => {
    const c = createAutoQuality('high');
    const a = run(c, 16.7, 0, 3100, 40);
    expect(a.changes).toEqual(['medium']);
    const b = run(c, 16.7, a.end, 5200, 40);
    expect(b.changes).toEqual(['low']);
  });
  it('steps up on GPU headroom at 60 Hz', () => {
    const c = createAutoQuality('medium');
    expect(run(c, 16.7, 0, 3000 + 12000, 8).changes).toEqual(['high']);
  });
  it('backs off a GPU step-up that does not hold', () => {
    const c = createAutoQuality('medium');
    const a = run(c, 16.7, 0, 3000 + 12000, 8);
    expect(a.changes).toEqual(['high']);
    const b = run(c, 16.7, a.end, 7000, 30);
    expect(b.changes).toEqual(['medium']);
    expect(run(c, 16.7, b.end, 20000, 8).changes).toEqual([]);
    expect(c.level).toBe('medium');
  });
  it('does not step down on the 60 Hz frame jitter measured at Medium in Earth (frames alternate about 15 and 19.5 ms, GPU 14 ms)', () => {
    const c = createAutoQuality('medium');
    let t = 0;
    for (let i = 0; i < 1500; i++) {
      const ms = i % 2 ? 15 : 19.5;
      t += ms;
      expect(c.sample(ms, t, true, 14)).toBeNull();
    }
    expect(c.level).toBe('medium');
  });
  // Fixed expectations, worked out by hand from the thresholds (down above 20 ms, up below 12 ms held 10 s, 3 s warm-up,
  // 5 s cooldown), with no GPU time passed: Auto without a timer must behave as it always did.
  it('without a GPU time: 25 ms frames at High step down at 3025 ms, then again after the 5 s cooldown', () => {
    // The first sample is at 25 ms, so the warm-up ends at 3025; the cooldown ends at 8025.
    expect(simulate(createAutoQuality('high'), () => 25, 20000)).toEqual([
      { to: 'medium', t: 3025 },
      { to: 'low', t: 8025 },
    ]);
  });
  it('without a GPU time: 8 ms frames at Low step up at 13008 ms, then at 28008 ms', () => {
    // Warm-up ends at 3008, the 10 s hold at 13008. The cooldown ends at 18008, where the hold starts again: 28008.
    expect(simulate(createAutoQuality('low'), () => 8, 40000)).toEqual([
      { to: 'medium', t: 13008 },
      { to: 'high', t: 28008 },
    ]);
  });
  it('without a GPU time: a step up that cannot hold is reversed after the cooldown and never tried again', () => {
    // Medium 8 ms frames: up at 13008. High 25 ms frames: the cooldown ends at 18008, the window is full, so down.
    const changes = simulate(createAutoQuality('medium'), (level) => (level === 'high' ? 25 : 8), 120000);
    expect(changes).toEqual([
      { to: 'high', t: 13008 },
      { to: 'medium', t: 18008 },
    ]);
  });
});

describe('Auto skips frames during Explore transitions (H1 Task 7, Ruling 6)', () => {
  /** 14 ms frames for 20 s with a 3 s burst of 30 ms frames from 8 s, the burst marked transitioning. The same burst
   * unmarked steps down (next test), so this one fails without the marking. */
  function markedBurstTrace(): string[] {
    const c = createAutoQuality('medium');
    const changes: string[] = [];
    let t = 0;
    while (t < 20000) {
      const burst = t >= 8000 && t < 11000;
      const ms = burst ? 30 : 14;
      t += ms;
      const next = c.sample(ms, t, true, null, burst);
      if (next) changes.push(next);
    }
    return changes;
  }
  it('does not step down when every 25 ms sample is marked transitioning', () => {
    const c = createAutoQuality('high');
    let t = 0;
    for (let i = 0; i < 800; i++) {
      t += 25;
      expect(c.sample(25, t, true, null, true)).toBeNull();
    }
    expect(c.level).toBe('high');
  });
  it('stays at Medium through a marked 3 s burst of 30 ms frames', () => {
    expect(markedBurstTrace()).toEqual([]);
  });
  it('steps down for the same burst when it is not marked (the burst fills the 2 s median)', () => {
    // A 1 s burst alone is half the window: use a burst long enough to fill the median.
    const c = createAutoQuality('medium');
    let t = 0;
    const changes: string[] = [];
    while (t < 20000) {
      const ms = t >= 8000 && t < 11000 ? 30 : 14;
      t += ms;
      const next = c.sample(ms, t, true, null, false);
      if (next) changes.push(next);
    }
    expect(changes).toEqual(['low']);
  });
});

describe('transition gate (moving transitions, at most 4 s)', () => {
  it('is true while progress rises from 0 to 1 over 2 s, false at 1', () => {
    const gate = createTransitionGate();
    for (let t = 0; t < 2000; t += 16) expect(gate(true, t / 2000 * 0.999, t)).toBe(true);
    expect(gate(true, 1, 2000)).toBe(false);
  });
  it('is false after 500 ms of a progress stuck at 0', () => {
    const gate = createTransitionGate();
    expect(gate(true, 0, 0)).toBe(true);
    expect(gate(true, 0, 400)).toBe(true);
    for (let t = 520; t <= 10000; t += 16) expect(gate(true, 0, t)).toBe(false);
  });
  it('is true for 4 s of a slowly rising progress, then false', () => {
    const gate = createTransitionGate();
    for (let t = 0; t <= 4000; t += 16) expect(gate(true, t / 6000, t)).toBe(true);
    for (let t = 4016; t <= 6000; t += 16) expect(gate(true, t / 6000, t)).toBe(false);
  });
  it('is false when no view is open', () => {
    expect(createTransitionGate()(false, 0.5, 0)).toBe(false);
  });
  it('lets Auto step down through a stuck progress (30 ms frames for 10 s)', () => {
    const gate = createTransitionGate();
    const c = createAutoQuality('high');
    let t = 0;
    const changes: string[] = [];
    while (t < 10000) {
      t += 30;
      const next = c.sample(30, t, true, null, gate(true, 0, t));
      if (next) changes.push(next);
    }
    expect(changes[0]).toBe('medium');
  });
});

describe('Auto reset on a new scene (final-review I1)', () => {
  /** A controller that stepped up to High and fell back, so High is blocked. */
  function blockedHigh() {
    const c = createAutoQuality('medium');
    let t = 0;
    let slowFrom = Number.POSITIVE_INFINITY;
    while (t < 40000) {
      const ms = c.level === 'high' && t >= slowFrom ? 25 : 8.3;
      t += ms;
      if (c.sample(ms, t) === 'high') slowFrom = t;
    }
    expect(c.level).toBe('medium');
    return { c, t };
  }
  it('tries a blocked level again after reset', () => {
    const { c, t } = blockedHigh();
    expect(run(c, 8.3, t, 30000).changes).toEqual([]); // blocked: it never goes up again
    c.reset();
    expect(run(c, 8.3, t + 30000, 30000).changes).toEqual(['high']);
  });
  it('restarts the warm-up: no change in the first 3 s after reset', () => {
    const c = createAutoQuality('high');
    const a = run(c, 8, 0, 5000);
    c.reset();
    expect(run(c, 30, a.end, 2900).changes).toEqual([]);
  });
});

describe('Auto boundary: downAboveMs (final-review item 11)', () => {
  it('does not step down on a steady 19 ms trace', () => {
    expect(run(createAutoQuality('high'), 19, 0, 30000).changes).toEqual([]);
  });
  it('steps down on a steady 21 ms trace', () => {
    expect(run(createAutoQuality('high'), 21, 0, 30000).changes[0]).toBe('medium');
  });
});
