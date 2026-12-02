import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { analyseAutoLevels } from '../src/render/analyseAutoLevels';
import type { FrameCostSummary } from '../src/render/frameCost';
import { frameStats, type FrameStats } from '../src/render/frameStats';
import { disableGpuTimer, openView, PERF_VIEWS, recordFrameTimes, removeEffects, type PerfViewId } from './perfViews';

const VIEW = PERF_VIEWS[0]!.url;
interface PerfResults {
  gpu?: string;
  software: boolean;
  hitch?: unknown;
  views: Partial<Record<PerfViewId, Record<string, FrameStats & { cost?: FrameCostSummary }>>>;
  perPass: Partial<Record<PerfViewId, Record<string, Record<string, number>>>>;
  auto: Partial<Record<PerfViewId, unknown>>;
  breakdown: Record<string, Record<string, FrameStats>>;
  timerOff: Partial<Record<PerfViewId, Partial<Record<'high' | 'medium', FrameStats & { rendered: number; submissions: FrameStats; maxSubmissionGapMs: number }>>>>;
}

let results: PerfResults;
let resultFile: string;
test.beforeAll(({}, info) => {
  // Playwright clears this project's output directory at launch and restarts its single GPU worker after a failure.
  resultFile = path.join(info.project.outputDir, 'perf', 'perf.json');
  results = existsSync(resultFile)
    ? JSON.parse(readFileSync(resultFile, 'utf8')) as PerfResults
    : { software: false, views: {}, perPass: {}, auto: {}, breakdown: {}, timerOff: {} };
});
const SOFTWARE = /swiftshader|llvmpipe|software|unknown/i;

function requireRealGpu(gpu: string): void {
  results.software = results.software === true || SOFTWARE.test(gpu);
  expect(SOFTWARE.test(gpu), `Renderer "${gpu}" is a software renderer or unknown. Run the perf probe on a real GPU (see docs/SETUP.md).`).toBe(false);
}

async function gpuName(page: Page): Promise<string> {
  return page.evaluate(() => {
    const gl = document.createElement('canvas').getContext('webgl2');
    const ext = gl?.getExtension('WEBGL_debug_renderer_info');
    return ext ? String(gl!.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : 'unknown';
  });
}

const QUALITIES = ['high', 'medium', 'low'] as const;
for (const view of PERF_VIEWS) {
  for (const q of QUALITIES) {
    test(`frame time ${view.id} at ${q}`, async ({ page }) => {
      await openView(page, view, q);
      const gpu = await gpuName(page);
      requireRealGpu(gpu);
      results.gpu = gpu;
      await page.evaluate(() => window.__svFrameCost!({ reset: true }));
      const stats = frameStats(await recordFrameTimes(page, 6000));
      const cost = await page.evaluate(() => window.__svFrameCost?.());
      (results.views[view.id] ??= {})[q] = { ...stats, cost };
      console.log(`perf ${view.id} ${q}: ${JSON.stringify(stats)}`);
      console.log(`perf cost ${view.id} ${q}: ${JSON.stringify(cost)}`);
      test.info().annotations.push({ type: 'gpu', description: gpu });
      expect(cost, 'window.__svFrameCost needs a dev build').toBeDefined();
      expect(cost!.source, 'the real GPU must report through the GPU timer').toBe('gpu-timer');
      // T4: no frame over 250 ms in the 6 s window (Explore views and chapters, at the two presets Auto settles on).
      if ((view.id.startsWith('explore') || view.id === 'chapters') && q !== 'low') {
        expect(stats.over250, `T4: ${stats.over250} frames over 250 ms in ${view.id} at ${q}`).toBe(0);
      }
    });
  }
}

for (const view of PERF_VIEWS.filter(({ id }) => id.startsWith('explore-') || id === 'chapters')) {
  for (const quality of ['high', 'medium'] as const) {
    test(`frame time ${view.id} at ${quality}, timer off`, async ({ page }) => {
      await disableGpuTimer(page);
      await openView(page, view, quality);
      const gpu = await gpuName(page);
      requireRealGpu(gpu);
      results.gpu = gpu;
      const sample = await page.evaluate(async () => {
        window.__svFrameCost!({ reset: true });
        const composer = window.__svComposer!() as { passes: { render(...args: unknown[]): void }[] };
        const scenePass = composer.passes[0]!;
        const original = scenePass.render;
        const start = performance.now();
        let lastCallback = start;
        let lastSubmission = start;
        const callbacks: number[] = [];
        const submissionGaps: number[] = [];
        scenePass.render = function (...args) {
          original.apply(this, args);
          const now = performance.now();
          submissionGaps.push(now - lastSubmission);
          lastSubmission = now;
        };
        try {
          await new Promise<void>((resolve) => {
            const tick = () => {
              const now = performance.now();
              callbacks.push(now - lastCallback);
              lastCallback = now;
              if (now - start < 6000) requestAnimationFrame(tick);
              else resolve();
            };
            requestAnimationFrame(tick);
          });
          const rendered = submissionGaps.length;
          // Include time from the final submission to the end, even if the GPU stopped making progress.
          submissionGaps.push(performance.now() - lastSubmission);
          return { rendered, callbacks, submissionGaps };
        } finally {
          scenePass.render = original;
        }
      });
      const stats = frameStats(sample.callbacks);
      const submissions = frameStats(sample.submissionGaps);
      const maxSubmissionGapMs = Math.max(...sample.submissionGaps);
      const rendered = sample.rendered;
      const cost = await page.evaluate(() => window.__svFrameCost!());
      const result = { ...stats, rendered, submissions, maxSubmissionGapMs };
      (results.timerOff[view.id] ??= {})[quality] = result;
      console.log(`perf timer off ${view.id} ${quality}: ${JSON.stringify(result)}`);
      expect(cost.source).toBe('cpu');
      expect(rendered, 'scene frames submitted during the sample').toBeGreaterThan(1);
      expect(stats.over250, 'animation callbacks over 250 ms without the timer').toBe(0);
      expect(maxSubmissionGapMs, 'S1: longest gap between scene submissions, including window boundaries').toBeLessThanOrEqual(250);
    });
  }
}

/** GPU time per composer pass (spec 3.2): each pass wrapped in its own timer query for 8 s, at High and Medium. */
for (const view of PERF_VIEWS) {
  for (const q of ['high', 'medium'] as const) {
    test(`gpu per pass at ${q} in ${view.id}`, async ({ page }) => {
      await openView(page, view, q);
      requireRealGpu(await gpuName(page));
      await page.evaluate(() => window.__svFrameCost?.({ perPass: true, reset: true }));
      await page.waitForTimeout(8000);
      const cost = await page.evaluate(() => window.__svFrameCost?.({ perPass: false }));
      expect(cost, 'window.__svFrameCost needs a dev build').toBeDefined();
      expect(cost!.source, 'the browser has no GPU timer').toBe('gpu-timer');
      ((results.perPass[view.id] ??= {})[q] = cost!.perPassMs);
      console.log(`perf gpu per pass ${view.id} ${q}: total ${cost!.gpu?.medianMs}; ${JSON.stringify(cost!.perPassMs)}`);
    });
  }
}

/**
 * Select/deselect hitch (final-review item I6): the longest frame within 1 s after selecting or deselecting Earth, next to
 * the longest frame in the 1 s before (the steady-state baseline at that preset). Three of each, at High.
 */
test('select and deselect hitch', async ({ page }) => {
  await page.goto(`${VIEW}&quality=high`);
  await page.waitForSelector('.scene[data-textures-ready="true"]', { timeout: 60_000 });
  await page.waitForTimeout(3000);
  requireRealGpu(await gpuName(page));
  const selected = page.locator('.body-label.is-selected');
  const measure = (action: 'select' | 'deselect') =>
    page.evaluate(async (a) => {
      const longestFrame = (ms: number) =>
        new Promise<number>((resolve) => {
          let last = performance.now();
          const end = last + ms;
          let longest = 0;
          const tick = (t: number) => {
            longest = Math.max(longest, t - last);
            last = t;
            if (t < end) requestAnimationFrame(tick);
            else resolve(longest);
          };
          requestAnimationFrame(tick);
        });
      const target =
        a === 'select'
          ? document.querySelector<HTMLButtonElement>('.body-label[data-label-id="earth"]')
          : document.querySelector<HTMLButtonElement>('button[aria-label="Deselect"]');
      if (!target) throw new Error(`no control to ${a}`);
      const beforeMs = await longestFrame(1000);
      target.click();
      const afterMs = await longestFrame(1000);
      return { beforeMs, afterMs };
    }, action);
  const runs: Record<'select' | 'deselect', Array<{ beforeMs: number; afterMs: number }>> = { select: [], deselect: [] };
  for (let i = 0; i < 3; i++) {
    runs.deselect.push(await measure('deselect')); // the view starts with Earth selected
    await expect(selected).toHaveCount(0);
    await page.waitForTimeout(1500);
    runs.select.push(await measure('select'));
    await expect(selected).toHaveCount(1);
    await page.waitForTimeout(1500);
  }
  const med = (xs: number[]) => [...xs].sort((a, b) => a - b)[xs.length >> 1]!;
  const all = [...runs.select, ...runs.deselect];
  results.hitch = {
    preset: 'high',
    ...runs,
    medianAfterMs: med(all.map((r) => r.afterMs)),
    medianBeforeMs: med(all.map((r) => r.beforeMs)),
  };
  console.log(`perf hitch: ${JSON.stringify(results.hitch)}`);
});

/** Auto must not stay blocked after the overview probe: a new target is a new scene (final-review I1). */
test('Auto recovers after the overview', async ({ page }) => {
  test.setTimeout(180_000);
  const overview = PERF_VIEWS.find((v) => v.id === 'overview')!;
  await page.goto(`${overview.url}&quality=auto`);
  await page.waitForSelector('.scene[data-textures-ready="true"]', { timeout: 60_000 });
  const level = async () => (await page.locator('.scene').getAttribute('data-quality')) ?? '?';
  // Give the overview time to settle and probe before changing scene. Its level depends on the GPU.
  await page.waitForTimeout(30_000);
  console.log(`Auto before selecting Earth: ${await level()}`);
  // Earth's label is hidden at this distance and the canvas covers it, so click it in the page. No reload.
  await page.locator('.body-label[data-label-id="earth"]').evaluate((el) => (el as HTMLButtonElement).click());
  await expect.poll(level, { timeout: 30_000, intervals: [500] }).toMatch(/^(medium|high)$/);
  await page.waitForTimeout(6000);
  expect(await level(), 'Earth still holds Medium or High after a full cooldown').toMatch(/^(medium|high)$/);
});

for (const view of PERF_VIEWS) {
  test(`Auto settles in ${view.id}`, async ({ page }) => {
    await openView(page, view, 'auto', 0);
    const levels: string[] = [];
    for (let i = 0; i < 90; i++) {
      levels.push((await page.locator('.scene').getAttribute('data-quality')) ?? '?');
      await page.waitForTimeout(500);
    }
    const analysis = analyseAutoLevels(levels);
    // What Auto was reading at the end of the trace (Task 8: explore-fields once stayed High for 45 s with no probe).
    const reading = await page.evaluate(() => {
      const c = window.__svFrameCost?.();
      const e = window.__svExplore?.();
      return { source: c?.source, gpuMedianMs: c?.gpu?.medianMs ?? null, latestGpuMs: c?.latestGpuMs ?? null, explore: e ? { view: e.view, progress: e.progress, focus: e.focus } : null };
    });
    results.auto[view.id] = { levels, ...analysis, reading };
    console.log(`perf auto ${view.id}: final ${analysis.final}, probes ${analysis.probes}; ${levels.map((l) => l[0]).join('')}`);
    console.log(`perf auto reading ${view.id}: ${JSON.stringify(reading)}`);
    expect(analysis.reversed, 'Auto reversed direction within the window').toBe(false);
    expect(['medium', 'high'], `Auto ended at ${analysis.final} in ${view.id}`).toContain(analysis.final);
    expect(analysis.probes, 'Auto probed more than once').toBeLessThanOrEqual(1);
    expect(analysis.settled, 'Auto level still changing in the last 5 s').toBe(true);
  });
}

/** The twelve configurations of spec 4.1, in the Earth view. */
const CONFIGS: Array<[string, string[], { msaa0?: boolean; allPassesOff?: boolean }]> = [
  ['all', [], {}],
  ['no-msaa', [], { msaa0: true }],
  ['no-flare', ['LensFlareEffect', 'LowResFlareEffect'], {}],
  ['no-rays', ['GodRaysEffect'], {}],
  ['no-rays-flare', ['GodRaysEffect', 'LensFlareEffect', 'LowResFlareEffect'], {}],
  ['no-dof', ['DepthOfFieldEffect'], {}],
  ['no-streaks', ['AnamorphicStreakEffect'], {}],
  ['no-bloom', ['BloomEffect'], {}],
  ['no-rays-flare-dof-msaa', ['GodRaysEffect', 'LensFlareEffect', 'LowResFlareEffect', 'DepthOfFieldEffect'], { msaa0: true }],
  ['scene-only', [], { allPassesOff: true }],
  ['scene-only-no-msaa', [], { allPassesOff: true, msaa0: true }],
];

for (const q of ['high', 'medium'] as const) {
  test(`effect breakdown at ${q}`, async ({ page }) => {
    test.setTimeout(600_000);
    const earth = PERF_VIEWS[0]!;
    const out = (results.breakdown[q] ??= {});
    for (const [label, names, opts] of CONFIGS) {
      await openView(page, earth, q);
      if (label === 'all') requireRealGpu(await gpuName(page));
      // Medium builds no depth of field and no streaks (H1 Task 4): a config that removes only those is the same as 'all'
      // there and is skipped; one that also removes other effects removes the ones the preset builds.
      const built = new Set((await page.evaluate(() => window.__svPasses?.() ?? [])).flat());
      expect(built.size, 'window.__svPasses needs a dev build').toBeGreaterThan(0);
      const present = names.filter((n) => built.has(n));
      if (names.length > 0 && present.length === 0) {
        console.log(`perf breakdown ${q} ${label}: skipped, ${names.join(', ')} not built at ${q}`);
        continue;
      }
      await removeEffects(page, present, opts);
      out[label] = frameStats(await recordFrameTimes(page, 5000));
      console.log(`perf breakdown ${q} ${label}: ${JSON.stringify(out[label])}`);
    }
    await openView(page, { url: earth.url.replace('fx=1', 'fx=0'), play: false }, q);
    out['fx=0'] = frameStats(await recordFrameTimes(page, 5000));
    console.log(`perf breakdown ${q} fx=0: ${JSON.stringify(out['fx=0'])}`);
  });
}

test.afterAll(() => {
  mkdirSync(path.dirname(resultFile), { recursive: true });
  writeFileSync(resultFile, JSON.stringify(results, null, 2));
});
