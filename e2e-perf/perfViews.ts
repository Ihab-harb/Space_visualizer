import type { Page } from '@playwright/test';

type RealisticViewId =
  | 'earth'
  | 'overview'
  | 'sun'
  | 'explore-surface'
  | 'explore-exploded'
  | 'explore-section'
  | 'explore-fields'
  | 'chapters'
  | 'jupiter-system'
  | 'saturn-system'
  | 'top-down'
  | 'from-body'
  | 'from-body-sun'
  | 'fly'
  | 'populations'
  | 'spacecraft' | 'close-up';
const EXHIBIT_BASES = ['earth', 'overview', 'explore-surface', 'chapters'] as const;
export type PerfViewId = RealisticViewId | `exhibit-${typeof EXHIBIT_BASES[number]}` | 'exhibit-lab' | 'exhibit-exploded' | 'exhibit-studio';

export function t4Applies(id: PerfViewId): boolean {
  return /^(exhibit-)?(explore-|chapters$)|^exhibit-(lab|exploded|studio)$/.test(id);
}

// H2 added strict Auto acceptance to Realistic Sun and overview. Keep those checks.
export function autoRecordedOnly(id: PerfViewId): boolean {
  return id === 'exhibit-overview' || id === 'from-body-sun' || id === 'jupiter-system' || id === 'saturn-system';
}

const J = 'jd=2461317.5&pause=1&fx=1';

const realistic: ReadonlyArray<{ id: RealisticViewId; url: string; play: boolean }> = [
  { id: 'earth', url: `/?${J}&target=earth&dist=36000&azSun=90&el=12`, play: false },
  { id: 'overview', url: `/?${J}`, play: false },
  { id: 'sun', url: `/?${J}&target=sun&dist=4500000&az=0&el=8`, play: false },
  { id: 'explore-surface', url: `/?${J}&target=earth&explore=1&view=surface`, play: false },
  { id: 'explore-exploded', url: `/?${J}&target=earth&explore=1&view=exploded`, play: false },
  { id: 'explore-section', url: `/?${J}&target=earth&explore=1&view=section`, play: false },
  { id: 'explore-fields', url: `/?${J}&target=earth&explore=1&view=fields`, play: false },
  { id: 'chapters', url: `/?${J}&target=earth&chapter=overview`, play: true },
  { id: 'jupiter-system', url: `/?${J}&target=jupiter&dist=4000000&azSun=60&el=10`, play: false },
  { id: 'saturn-system', url: `/?${J}&target=saturn&dist=3000000&azSun=55&el=16`, play: false },
  // M3.1 cameras. From-body uses the equinox sky check's place. At longitude 180 the Sun is behind the observer (the spec's
  // 14 ms target applies with the Sun off screen); at longitude 0 it sits on the horizon ahead, and that view is recorded only.
  { id: 'top-down', url: `/?${J}&cam=top&target=earth`, play: false },
  { id: 'from-body', url: `/?date=2026-03-20T12:00:00&pause=1&fx=1&cam=ground&target=earth&lat=-89&lon=180`, play: false },
  { id: 'from-body-sun', url: `/?date=2026-03-20T12:00:00&pause=1&fx=1&cam=ground&target=earth&lat=-89&lon=0`, play: false },
  { id: 'fly', url: `/?${J}&cam=fly&target=mars&dist=16000&azSun=0`, play: false },
  // Every population dot, with the Sun in frame as in the overview.
  { id: 'populations', url: `/?${J}&cam=top&target=sun&dist=2600000000&pop=all`, play: false },
  // All seven flight paths, each with its marker and label.
  { id: 'close-up', url: '/?date=2023-12-30T08:36:00&pause=1&fx=1&target=juno&dist=0.036&az=200&el=10', play: false },
  { id: 'spacecraft', url: `/?${J}&cam=top&target=sun&dist=2600000000&craft=all`, play: false },
];

export const PERF_VIEWS: ReadonlyArray<{ id: PerfViewId; url: string; play: boolean }> = [
  ...realistic,
  ...([['lab', 'surface'], ['exploded', 'exploded'], ['studio', 'studio']] as const).map(([stage, view]) => ({
    id: `exhibit-${stage}` as const,
    url: `/?${J}&target=earth&explore=1&style=exhibit&view=${view}`,
    play: false,
  })),
  ...EXHIBIT_BASES.map(id => {
    const base = realistic.find(view => view.id === id)!;
    return { ...base, id: `exhibit-${id}` as const, url: base.url + '&style=exhibit' };
  }),
];

/** Run the normal renderer with the same extension support as a browser without GPU timing. */
export async function disableGpuTimer(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const patched = new WeakSet<WebGL2RenderingContext>();
    HTMLCanvasElement.prototype.getContext = new Proxy(HTMLCanvasElement.prototype.getContext, {
      apply(getContext, canvas, args) {
        const context = Reflect.apply(getContext, canvas, args);
        if (args[0] === 'webgl2' && context instanceof WebGL2RenderingContext && !patched.has(context)) {
          patched.add(context);
          context.getExtension = new Proxy(context.getExtension, {
            apply(getExtension, gl, extensionArgs) {
              if (String(extensionArgs[0]).toLowerCase() === 'ext_disjoint_timer_query_webgl2') return null;
              return Reflect.apply(getExtension, gl, extensionArgs);
            },
          });
        }
        return context;
      },
    });
  });
}

/** Opens a view at a quality (`high`, `medium`, `low`, `auto`), presses C when it plays, then waits `settleMs`. */
export async function openView(
  page: Page,
  view: { url: string; play: boolean },
  quality: string,
  settleMs = 6000,
): Promise<void> {
  await page.goto(`${view.url}&quality=${quality}`);
  await page.waitForSelector('.scene[data-textures-ready="true"]', { timeout: 60_000 });
  if (view.url.includes('style=exhibit')) {
    await page.waitForSelector('.scene[data-exhibit-ready="true"]', { timeout: 60_000 });
  }
  if (view.play) {
    await page.waitForTimeout(1500);
    await page.keyboard.press('c');
  }
  await page.waitForTimeout(settleMs);
}

/** Measure animation callbacks and submitted scene frames over the same interval, including its edges. */
export function recordSceneFrames(page: Page, ms: number) {
  return page.evaluate(async duration => {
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
          if (now - start < duration) requestAnimationFrame(tick);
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
  }, ms);
}

/** Raw `requestAnimationFrame` deltas over `ms`, in ms, in time order. */
export async function recordFrameTimes(page: Page, ms: number): Promise<number[]> {
  return page.evaluate(async (duration) => {
    const times: number[] = [];
    let last = performance.now();
    const end = last + duration;
    await new Promise<void>((resolve) => {
      const tick = (t: number) => {
        times.push(t - last);
        last = t;
        if (t < end) requestAnimationFrame(tick);
        else resolve();
      };
      requestAnimationFrame(tick);
    });
    return times;
  }, ms);
}

/**
 * Removes effects' cost at run time (spec 4.1): each named effect gets no `update()` and blend function 9 (SKIP),
 * which drops it from the merged shader. Needs a dev build (`window.__svComposer`).
 */
export async function removeEffects(
  page: Page,
  names: string[],
  opts: { msaa0?: boolean; allPassesOff?: boolean },
): Promise<void> {
  const found = await page.evaluate(
    ({ names, opts }) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const composer = (window as unknown as { __svComposer: () => any }).__svComposer();
      if (opts.msaa0) composer.multisampling = 0;
      const matched = new Set<string>();
      let effectPasses = 0;
      for (const pass of composer.passes) {
        if (!pass.effects) continue;
        effectPasses++;
        if (opts.allPassesOff) pass.enabled = false;
        for (const e of pass.effects) {
          if (names.includes(e.name)) {
            e.update = () => undefined;
            e.blendMode.blendFunction = 9;
            matched.add(e.name as string);
          }
        }
      }
      return { matched: [...matched], effectPasses };
    },
    { names, opts },
  );
  const missing = names.filter((n) => !found.matched.includes(n));
  if (missing.length > 0) throw new Error(`removeEffects: no effect named ${missing.join(', ')} in the composer`);
  if (opts.allPassesOff && found.effectPasses === 0) throw new Error('removeEffects: allPassesOff found no pass with effects');
  await page.waitForTimeout(2500);
}
