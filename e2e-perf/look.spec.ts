import { expect, test, type Page } from '@playwright/test';
import { holdLongTimers } from '../e2e/holdTimers';
import { captureStagingView, STAGING_VIEWS, stagingUrl, waitForStagingView } from '../e2e/stagingViews';
import { PERF_VIEWS } from './perfViews';

/**
 * The real-GPU look (H1 spec §7.7): the views checked on SwiftShader only, shot on this machine's GPU at High with effects,
 * 1600x900, for review by eye against the visual bar. Images go to test-results/h1-look/. Waits follow e2e/golden.spec.ts:
 * reduced motion makes each entry a cut, then the scene's own signal (`__svExplore`) and the overlay's settle are awaited.
 */
const J = 'jd=2461317.5&pause=1&quality=high&fx=1';
const SOFTWARE = /swiftshader|llvmpipe|software|unknown/i;

test.use({ reducedMotion: 'reduce' });
test.describe.configure({ timeout: 120_000 });

let errors: string[] = [];

test.beforeEach(({ page }) => {
  errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error' && /Shader Error|THREE\.WebGLProgram/.test(msg.text())) errors.push(msg.text().slice(0, 500));
  });
});

test.afterEach(() => {
  expect(errors).toEqual([]);
});

async function openOnGpu(page: Page, url: string): Promise<void> {
  await page.goto(url);
  await expect(page.locator('canvas')).toBeVisible();
  const gpu = await page.evaluate(() => {
    const gl = document.createElement('canvas').getContext('webgl2');
    const ext = gl?.getExtension('WEBGL_debug_renderer_info');
    return ext ? String(gl!.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : 'unknown';
  });
  console.log(`look renderer: ${gpu}`);
  expect(SOFTWARE.test(gpu), `Renderer "${gpu}" is a software renderer or unknown; run on a real GPU`).toBe(false);
  await page.waitForSelector('.scene[data-textures-ready="true"]', { timeout: 60_000 });
}

async function waitExplore(page: Page, body: string, view: string, needProgress: boolean): Promise<void> {
  await page.waitForFunction(
    ({ body, view, needProgress }) => {
      const e = window.__svExplore?.();
      return !!e && e.bodyId === body && e.view === view && (!needProgress || e.progress >= 1) && e.focus >= 1;
    },
    { body, view, needProgress },
    { timeout: 60_000 },
  );
}

async function settled(page: Page, root?: string): Promise<void> {
  await page.waitForFunction(
    (sel) => {
      const el = sel ? document.querySelector<HTMLElement>(sel) : null;
      const shown = !sel || (!!el && el.style.visibility === 'visible' && Number(el.style.opacity || 1) >= 1);
      return shown && document.getAnimations().every((a) => a.playState !== 'running');
    },
    root,
    { timeout: 30_000 },
  );
}

async function shoot(page: Page, name: string): Promise<void> {
  await page.waitForTimeout(1500); // bloom and the flare settle over a few frames
  await page.screenshot({ path: `test-results/h1-look/${name}.png` });
}

for (const view of PERF_VIEWS.filter((v) => v.id === 'sun' || v.id === 'overview')) {
  test(`look ${view.id}-medium`, async ({ page }) => {
    await openOnGpu(page, `${view.url}&quality=medium`);
    await settled(page);
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `test-results/h2-look/${view.id}-medium.png` });
  });
}

for (const [name, body, labels] of [
  ['earth-section', 'earth', 4],
  ['jupiter-section', 'jupiter', 3],
] as const) {
  test(`look ${name}`, async ({ page }) => {
    await openOnGpu(page, `/?${J}&target=${body}&explore=1&view=section`);
    await waitExplore(page, body, 'section', true);
    await expect(page.locator('.xlabel:not([data-mode="hidden"])')).toHaveCount(labels, { timeout: 30_000 });
    await settled(page, '.xlabels');
    await shoot(page, name);
  });
}

test('look mars-surface', async ({ page }) => {
  await openOnGpu(page, `/?${J.replace('2461317.5', '2461317.9')}&target=mars&explore=1`);
  await waitExplore(page, 'mars', 'whole', false);
  await expect.poll(() => page.locator('.xpin:visible').count(), { timeout: 30_000 }).toBeGreaterThanOrEqual(5);
  await settled(page, '.xpins');
  await shoot(page, 'mars-surface');
});

for (const body of ['earth', 'jupiter'] as const) {
  test(`look ${body}-fields`, async ({ page }) => {
    await openOnGpu(page, `/?${J}&target=${body}&explore=1&view=fields`);
    await waitExplore(page, body, 'fields', true);
    await expect(page.getByRole('region', { name: 'Magnetic field', exact: true })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText('Field lines · illustrative shape')).toBeVisible();
    await expect(page.getByText('Aurora · illustrative')).toBeVisible();
    await settled(page);
    await shoot(page, `${body}-fields`);
  });
}

test('look venus-chapter-missions', async ({ page }) => {
  await openOnGpu(page, `/?${J}&target=venus&chapter=missions`);
  await waitExplore(page, 'venus', 'whole', false);
  const bar = page.getByRole('region', { name: 'Chapters', exact: true });
  const play = bar.locator('.chapter-bar__play');
  await expect(play).toHaveText('Play', { timeout: 30_000 });
  await settled(page);
  await page.waitForTimeout(1500);
  await holdLongTimers(page); // the beat's timer must not move on before the screenshot
  await page.keyboard.press('c');
  await expect(play).toHaveText('Pause');
  await expect(bar.locator('.chapter-bar__caption')).toContainText('Mariner 2');
  await expect(page.locator('.explore-card')).toHaveCount(0);
  await settled(page);
  await shoot(page, 'venus-chapter-missions');
});

for (const view of STAGING_VIEWS.filter(v => ['12-lab-earth', '12e-studio-saturn', '12h-chapter-earth-overview'].includes(v.name))) {
  test(`look ${view.name} on the real GPU`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openOnGpu(page, stagingUrl(view));
    await waitForStagingView(page, view);
    await captureStagingView(page, `test-results/m2c3-look/${view.name}-gpu.png`);
  });
}
