import { expect, test, type Page } from '@playwright/test';
import type { DirectionalLight, Mesh, MeshPhysicalMaterial, Scene } from 'three';
import { exhibitPresetFor, PRESETS, type QualityLevel } from '../src/render/quality';

let pageErrors: string[] = [];
let shaderErrors: string[] = [];
let badHdResponses: string[] = [];

test.beforeEach(({ page }) => {
  pageErrors = [];
  shaderErrors = [];
  badHdResponses = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error' && /Shader Error|THREE\.WebGLProgram/.test(msg.text())) shaderErrors.push(msg.text().slice(0, 500));
  });
  page.on('response', (r) => {
    if (!/_(4k|8k)\.webp(\?|$)/.test(r.url())) return;
    const type = r.headers()['content-type'] ?? '';
    if (!r.ok() || !type.startsWith('image/')) badHdResponses.push(`${r.status()} ${type} ${r.url()}`);
  });
});

test.afterEach(() => {
  expect(pageErrors).toEqual([]);
  expect(shaderErrors).toEqual([]);
  expect(badHdResponses).toEqual([]);
});

for (const q of ['high', 'medium', 'low'] as const) {
  test(`quality ${q} can be forced`, async ({ page }) => {
    await page.goto(`/?pause=1&quality=${q}`);
    await expect(page.locator(`.scene[data-quality="${q}"][data-quality-mode="${q}"]`)).toBeAttached();
    await page.waitForTimeout(1500);
  });
}

test('leaves hidden moon maps unloaded until a moon is selected', async ({ page }) => {
  const moonMaps: string[] = [];
  page.on('request', request => {
    const path = new URL(request.url()).pathname;
    if (/^\/textures\/(phobos|io|europa|ganymede|callisto|mimas|enceladus|titan|iapetus|triton)\//.test(path)) moonMaps.push(path);
  });
  await page.goto('/?jd=2461317.5&pause=1&quality=low');
  await page.waitForSelector('.scene[data-textures-ready="true"]');
  expect(moonMaps).toEqual([]);

  const search = page.getByRole('combobox', { name: 'Search bodies and places' });
  await search.fill('Io');
  await search.press('Enter');
  await expect(page.getByRole('heading', { name: 'Io', exact: true })).toBeVisible();
  await expect.poll(() => moonMaps.filter(path => path === '/textures/io/color_1k.webp')).toHaveLength(1);
  expect(await page.evaluate(() => performance.getEntriesByName('first-frame').length)).toBe(1);
});

test('High only requests HD tiers that exist in the build', async ({ page }) => {
  await page.goto('/?pause=1&quality=high&target=earth&dist=36000&azSun=90&el=12');
  await page.waitForSelector('.scene[data-textures-ready="true"]', { timeout: 30_000 });
  await page.waitForTimeout(1000);
});

test('camera effects off leaves only bloom and a neutral tone map', async ({ page }) => {
  await page.goto('/?pause=1&quality=high&fx=0');
  await expect(page.locator('.scene')).toHaveAttribute('data-fx', 'bloom,tonemap', { timeout: 30_000 });
});

test('Low runs the reduced stack', async ({ page }) => {
  await page.goto('/?pause=1&quality=low&fx=1');
  await expect(page.locator('.scene')).toHaveAttribute('data-fx', 'bloom,exposure,tonemap,vignette', { timeout: 30_000 });
});

async function composerPasses(page: import('@playwright/test').Page): Promise<string[][]> {
  await page.waitForFunction(() => (window.__svPasses?.().length ?? 0) > 0);
  return page.evaluate(() => window.__svPasses!());
}

async function stageResources(page: Page) {
  return page.evaluate(() => {
    const composer = window.__svComposer?.() as { passes: Array<{ scene?: Scene }> } | undefined;
    const scene = composer?.passes[0]?.scene;
    const level = document.querySelector<HTMLElement>('.scene')?.dataset.quality as QualityLevel | undefined;
    if (!scene || !level) return null;
    const key = scene.getObjectByName('Exhibit key light') as DirectionalLight | undefined;
    const glass = scene.getObjectByName('Exhibit glass globe') as Mesh | undefined;
    return {
      level, passes: window.__svPasses?.().flat() ?? [],
      fx: document.querySelector<HTMLElement>('.scene')?.dataset.fx,
      stand: scene.getObjectByName('Exhibit stand')?.visible ?? false,
      backdrop: !!scene.getObjectByName('Exhibit backdrop'),
      environment: !!scene.environment, key: !!key,
      sky: scene.getObjectByName('Star sky')?.visible ?? null,
      transmission: glass ? (glass.material as MeshPhysicalMaterial).transmission : null,
      shadowSize: key?.castShadow ? key.shadow.map?.width ?? -1 : 0,
    };
  });
}

async function expectLabAtCurrentQuality(page: Page) {
  await expect.poll(async () => {
    const state = await stageResources(page);
    if (!state?.stand || !state.backdrop || !state.environment || !state.key || state.sky !== false) return false;
    const preset = exhibitPresetFor(state.level);
    const transmission = preset.glass === 'off' ? null : preset.glass === 'refract' ? 1 : 0;
    const passes = state.passes.map(name => FX_NAME[name] ?? name).join(',');
    return state.shadowSize === preset.shadowMapSize && state.transmission === transmission && !!passes && passes === state.fx;
  }, { timeout: 60_000, message: 'mounted Lab parts and composer must match the effective quality' }).toBe(true);
}

test('the Lab updates shadow, glass and composer passes when Q cycles from High', async ({ page }) => {
  test.setTimeout(240_000);
  await page.goto('/?target=earth&explore=1&style=exhibit&pause=1&quality=high');
  const scene = page.locator('.scene');
  await expect(scene).toHaveAttribute('data-quality-mode', 'high');
  await expectLabAtCurrentQuality(page);
  for (const mode of ['medium', 'low', 'auto']) {
    await page.keyboard.press('q');
    await expect(scene).toHaveAttribute('data-quality-mode', mode);
    await expectLabAtCurrentQuality(page);
  }
});

test('leaving five High Exhibit Labs releases their geometry and textures', async ({ page }) => {
  test.setTimeout(300_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/?target=earth&explore=1&style=exhibit&pause=1&quality=high');
  await expect(page.locator('.scene[data-exhibit-ready="true"][data-textures-ready="true"]')).toBeAttached({ timeout: 60_000 });
  async function leaveLab() {
    await expectLabAtCurrentQuality(page);
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => window.__svExplore?.() === null);
    await expect.poll(() => stageResources(page), { timeout: 30_000 }).toMatchObject({
      stand: false, backdrop: false, environment: false, key: false, transmission: null, sky: true,
    });
  }
  const memory = () => page.evaluate(() => {
    const { textures, geometries } = window.__svRenderInfo!();
    return { textures, geometries };
  });
  // Three keeps its first transmission target for the renderer and camera. Measure after that first visit.
  await leaveLab();
  await page.evaluate(async () => {
    for (let i = 0; i < 6; i++) await new Promise(requestAnimationFrame);
  });
  const baseline = await memory();
  for (let visit = 1; visit <= 5; visit++) {
    await page.keyboard.press('x');
    await leaveLab();
    await expect.poll(memory, { timeout: 30_000, message: `GPU resources after Lab visit ${visit}` }).toEqual(baseline);
  }
});
const FX_NAME: Record<string, string> = {
  BloomEffect: 'bloom',
  GodRaysEffect: 'rays',
  LensFlareEffect: 'flare',
  LowResFlareEffect: 'flare',
  AnamorphicStreakEffect: 'streaks',
  DepthOfFieldEffect: 'dof',
  ExposureEffect: 'exposure',
  ToneMappingEffect: 'tonemap',
  ChromaticAberrationEffect: 'chromatic',
  VignetteEffect: 'vignette',
  NoiseEffect: 'grain',
};

test('the composer assembles exactly the passes data-fx reports (Low)', async ({ page }) => {
  await page.goto('/?pause=1&quality=low&fx=1');
  const passes = await composerPasses(page);
  const names = passes.flat().map((n) => FX_NAME[n] ?? n);
  const fx = await page.locator('.scene').getAttribute('data-fx');
  expect(names.join(',')).toBe(fx);
  expect(fx).toBe('bloom,exposure,tonemap,vignette');
  expect(passes, 'Low has no chromatic aberration, so vignette merges into the HDR pass').toHaveLength(1);
});

test('Medium assembles exactly the passes data-fx reports', async ({ page }) => {
  await page.goto('/?pause=1&quality=medium&fx=1&target=earth');
  const passes = await composerPasses(page);
  const names = passes.flat().map((n) => FX_NAME[n] ?? n);
  const fx = await page.locator('.scene').getAttribute('data-fx');
  expect(names.join(',')).toBe(fx);
  expect(passes.flat()).toContain('LowResFlareEffect');
  const multisampling = await page.evaluate(() => (window.__svComposer!() as unknown as { multisampling: number }).multisampling);
  expect(multisampling).toBe(PRESETS.medium.multisampling);
  expect(await page.evaluate(() => window.__svStreaks?.())).toBe(false);
});

test('chromatic aberration runs in a later pass than tone mapping (High)', async ({ page }) => {
  await page.goto('/?pause=1&quality=high&fx=1');
  const passes = await composerPasses(page);
  const at = (name: string) => passes.findIndex((p) => p.includes(name));
  expect(at('ToneMappingEffect')).toBeGreaterThanOrEqual(0);
  expect(at('ChromaticAberrationEffect')).toBeGreaterThan(at('ToneMappingEffect'));
  expect(at('VignetteEffect')).toBeGreaterThanOrEqual(at('ChromaticAberrationEffect'));
});

test('camera effects off assembles only bloom and tone mapping', async ({ page }) => {
  await page.goto('/?pause=1&quality=high&fx=0');
  const names = (await composerPasses(page)).flat().map((n) => FX_NAME[n] ?? n);
  expect(names).toEqual(['bloom', 'tonemap']);
});

test('High with a focused body runs the full stack', async ({ page }) => {
  await page.goto('/?pause=1&quality=high&fx=1&target=earth');
  await expect(page.locator('.scene')).toHaveAttribute('data-fx', 'bloom,rays,flare,streaks,dof,exposure,tonemap,chromatic,vignette,grain');
  const passes = await composerPasses(page);
  const names = passes.flat().map((n) => FX_NAME[n] ?? n);
  expect(names.join(',')).toBe((await page.locator('.scene').getAttribute('data-fx'))!);
  console.log('composer passes: ' + JSON.stringify(passes));
  expect(passes.flat()).toContain('LensFlareEffect');
  expect(await page.evaluate(() => window.__svStreaks?.())).toBe(true);
  await page.waitForTimeout(1500);
});

test('selecting and deselecting keeps the composer: depth of field stays mounted and goes neutral (High)', async ({ page }) => {
  await page.goto('/?pause=1&quality=high&fx=1&target=earth');
  const fx = 'bloom,rays,flare,streaks,dof,exposure,tonemap,chromatic,vignette,grain';
  await expect(page.locator('.scene')).toHaveAttribute('data-fx', fx);
  await composerPasses(page);
  await page.evaluate(() => {
    (window as unknown as { __svComposerBefore: unknown }).__svComposerBefore = window.__svComposer!();
  });
  await page.getByRole('button', { name: 'Deselect' }).click();
  await expect(page.locator('.body-label.is-selected')).toHaveCount(0);
  await page.waitForTimeout(800);
  await expect(page.locator('.scene')).toHaveAttribute('data-fx', fx);
  await page.locator('.body-label', { hasText: 'Earth' }).dispatchEvent('click');
  await expect(page.locator('.body-label.is-selected')).toHaveCount(1);
  await page.waitForTimeout(800);
  const same = await page.evaluate(() => window.__svComposer!() === (window as unknown as { __svComposerBefore: unknown }).__svComposerBefore);
  expect(same, 'the EffectComposer was rebuilt on select or deselect').toBe(true);
});

test('Q cycles quality and E toggles camera effects', async ({ page }) => {
  await page.goto('/?pause=1&quality=low');
  await expect(page.locator('.scene[data-quality-mode="low"]')).toBeAttached();
  await page.keyboard.press('q');
  await expect(page.locator('.scene[data-quality-mode="auto"]')).toBeAttached();
  await page.keyboard.press('e');
  await expect(page.locator('.scene')).toHaveAttribute('data-fx', 'bloom,tonemap');
});

test('toggling quality and effects repeatedly does not leak GPU resources', async ({ page }) => {
  test.setTimeout(240_000);
  await page.goto('/?pause=1&quality=low&fx=1&target=earth');
  await page.waitForSelector('.scene[data-textures-ready="true"]', { timeout: 30_000 });
  await page.waitForTimeout(1500);
  const info = () => page.evaluate(() => window.__svRenderInfo!());
  const frames = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  const baseline = await info();
  // A different effects cycle exercises both High and Medium with their full stacks twice.
  const modes = ['auto', 'high', 'medium', 'low'] as const;
  const peaks: { mode: string; textures: number; geometries: number; programs: number }[] = [];
  let peak = baseline;
  let highWithEffectsVisits = 0;
  let mediumWithEffectsVisits = 0;
  const programsAfterCycle: number[] = [];
  const scene = page.locator('.scene');
  for (let i = 0; i < 12; i++) {
    const mode = modes[i % 4];
    // Compare each cycle with the starting Low stack, including its enabled effects.
    const effectsOn = mode === 'low' || i % 3 !== 0;
    await page.keyboard.press('q');
    await expect(scene).toHaveAttribute('data-quality-mode', mode);
    const effectsWereOn = await scene.getAttribute('data-fx') !== 'bloom,tonemap';
    if (effectsOn !== effectsWereOn) await page.keyboard.press('e');
    if (effectsOn) {
      await expect(scene).toHaveAttribute('data-fx', /exposure/);
      if (mode === 'high') highWithEffectsVisits++;
      if (mode === 'medium') mediumWithEffectsVisits++;
    } else {
      await expect(scene).toHaveAttribute('data-fx', 'bloom,tonemap');
    }
    await frames();
    await page.waitForTimeout(600);
    await frames();
    const now = await info();
    if ((mode === 'high' || mode === 'medium') && effectsOn) peaks.push({ mode, ...now });
    peak = { textures: Math.max(peak.textures, now.textures), geometries: Math.max(peak.geometries, now.geometries), programs: Math.max(peak.programs, now.programs) };
    if (mode === 'low') programsAfterCycle.push(now.programs);
  }
  expect(highWithEffectsVisits).toBe(2);
  expect(mediumWithEffectsVisits).toBe(2);
  await expect(page.locator('.scene[data-quality-mode="low"]')).toBeAttached();
  await page.waitForTimeout(2000);
  const after = await info();
  console.log(`render info baseline=${JSON.stringify(baseline)} peaks=${JSON.stringify(peaks)} peak=${JSON.stringify(peak)} programsAfterCycles=${JSON.stringify(programsAfterCycle)} after=${JSON.stringify(after)}`);
  // High with effects built its passes (render targets) on top of the Low baseline.
  expect(peaks[0].textures).toBeGreaterThan(baseline.textures);
  expect(after.textures).toBeLessThanOrEqual(baseline.textures + 4);
  expect(after.geometries).toBeLessThanOrEqual(baseline.geometries + 4);
  expect(after.programs).toBeLessThanOrEqual(peak.programs);
  for (const programs of programsAfterCycle.slice(1)) expect(programs).toBeLessThanOrEqual(programsAfterCycle[0]);
});
