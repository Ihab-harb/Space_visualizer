import { expect, test, type Page } from '@playwright/test';
import sharp from 'sharp';

/**
 * The Fields tab end to end (M2b.4b spec §4, §6 and §8): view=fields opens it with the cited card and the illustrative labels;
 * key 4 opens it from Surface and key 1 goes back; a body with no global field shows its note and no labels; Esc closes the
 * card, then leaves; a leave in the middle of opening returns the scene as it was. Quality is Low throughout (SwiftShader);
 * `window.__svExplore()` (dev only) reads the scene's Explore frame.
 */

let pageErrors: string[] = [];
let shaderErrors: string[] = [];

test.beforeEach(({ page }) => {
  pageErrors = [];
  shaderErrors = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error' && /Shader Error|THREE\.WebGLProgram/.test(msg.text())) shaderErrors.push(msg.text().slice(0, 500));
  });
});

test.afterEach(() => {
  expect(pageErrors).toEqual([]);
  expect(shaderErrors).toEqual([]);
});

const JD = 2461317.5;
const LINES_LABEL = 'Field lines · illustrative shape';
const AURORA_LABEL = 'Aurora · illustrative';
const header = (page: Page) => page.getByRole('banner', { name: 'Selected body' });
const sectionSwitch = (page: Page) => page.getByRole('radiogroup', { name: 'Explore section' });
const tab = (page: Page, name: 'Surface' | 'Interior' | 'Fields') => sectionSwitch(page).getByRole('radio', { name, exact: true });
const fieldCard = (page: Page) => page.getByRole('region', { name: 'Magnetic field', exact: true });
const label = (page: Page, text: string) => page.locator('.explore-notes .tag--illustrative', { hasText: text });

async function open(page: Page, query: string) {
  await page.goto(`/?jd=${JD}&quality=low&${query}`);
  await expect(page.locator('canvas')).toBeVisible();
  await page.waitForFunction(() => typeof window.__svExplore === 'function');
}

/** Waits until the scene shows a body's view fully opened (progress and focus at 1; Surface has nothing to open). */
async function settled(page: Page, bodyId: string, view: 'whole' | 'fields') {
  await page.waitForFunction(
    ({ bodyId, view }) => {
      const e = window.__svExplore?.();
      return !!e && e.bodyId === bodyId && e.view === view && (view === 'whole' || e.progress >= 1) && e.focus >= 1;
    },
    { bodyId, view },
    { timeout: 30_000 },
  );
}

/** Waits until the body has fully closed and the normal interface is back. */
async function closed(page: Page) {
  await page.waitForFunction(() => window.__svExplore?.() === null, null, { timeout: 30_000 });
  await expect(header(page)).toBeVisible();
}

/** Mean absolute difference (0-255) between two PNG screenshots of the same size. */
async function meanDiff(a: Buffer, b: Buffer): Promise<number> {
  const [ra, rb] = await Promise.all([a, b].map((png) => sharp(png).removeAlpha().raw().toBuffer()));
  let total = 0;
  for (let i = 0; i < ra!.length; i++) total += Math.abs(ra![i]! - rb![i]!);
  return total / ra!.length;
}

/** The 3D scene alone: the interface on top (checked through the DOM) is hidden while the screenshot is taken. */
const SCENE_ONLY = '.header, .control-panel, .bottom-bar, .drawer, .label-layer { visibility: hidden !important; }';
const sceneShot = (page: Page) => page.locator('canvas').screenshot({ style: SCENE_ONLY });

/** Screenshots of the scene until two in a row agree (the camera has stopped moving); returns the last one. */
async function stillCanvas(page: Page, timeoutMs = 20_000): Promise<Buffer> {
  const end = Date.now() + timeoutMs;
  let prev = await sceneShot(page);
  for (;;) {
    await page.waitForTimeout(400);
    const next = await sceneShot(page);
    const change = await meanDiff(prev, next);
    if (change < 0.05) return next;
    if (Date.now() > end) throw new Error(`the scene did not settle within ${timeoutMs} ms (last change ${change.toFixed(3)})`);
    prev = next;
  }
}

test('view=fields opens Earth on Fields: the card with its magnetopause, both labels, and the field drawn', async ({ page }) => {
  await open(page, 'target=earth&pause=1&explore=1&view=fields');
  await expect(tab(page, 'Fields')).toHaveAttribute('aria-checked', 'true');
  await expect(tab(page, 'Fields')).toBeFocused();
  await expect(page.getByText('Explore · Fields')).toBeVisible();
  await expect(header(page)).toHaveCount(0);
  const card = fieldCard(page);
  await expect(card.getByRole('heading', { name: 'Magnetic field' })).toBeVisible({ timeout: 30_000 });
  // The quoted range, cited; the dipole pole; the fixed line; the Sources list.
  const magnetopause = card.locator('.explore-card__rows > div', { hasText: 'Magnetopause' });
  await expect(magnetopause).toContainText('6–10 Earth radii');
  await expect(magnetopause).toContainText('[');
  await expect(card).toContainText('Dipole pole 80.65° N, 72.68° W');
  await expect(card).toContainText("The field's shape, the particles and the aurora are drawn for illustration. Only the numbers above are data.");
  await expect(card.getByRole('list', { name: 'Sources' })).toBeVisible();
  await expect(label(page, LINES_LABEL)).toBeVisible();
  await expect(label(page, AURORA_LABEL)).toBeVisible();
  // The scene opens Fields: the camera steps back to frame the magnetosphere (a nose of 10 radii, so well past the body).
  await settled(page, 'earth', 'fields');
  await expect(page.locator('canvas')).toBeVisible();
});

test('key 4 opens Fields from Surface; key 1 goes back and the labels and card go', async ({ page }) => {
  await open(page, 'target=earth&pause=1&explore=1');
  await settled(page, 'earth', 'whole');
  await expect(label(page, LINES_LABEL)).toHaveCount(0);
  await page.keyboard.press('4');
  await expect(tab(page, 'Fields')).toHaveAttribute('aria-checked', 'true');
  await expect(fieldCard(page)).toBeVisible();
  await expect(label(page, LINES_LABEL)).toBeVisible();
  await expect(label(page, AURORA_LABEL)).toBeVisible();
  await settled(page, 'earth', 'fields');

  await page.keyboard.press('1');
  await expect(tab(page, 'Surface')).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByText('Explore · Surface')).toBeVisible();
  await expect(label(page, LINES_LABEL)).toHaveCount(0);
  await expect(label(page, AURORA_LABEL)).toHaveCount(0);
  await expect(fieldCard(page)).toHaveCount(0);
  await settled(page, 'earth', 'whole');
  // Surface's pins come back.
  await expect.poll(() => page.locator('.xpin:visible').count(), { timeout: 30_000 }).toBeGreaterThanOrEqual(1);
});

test('Venus on Fields shows its no-field note, no rows and no labels', async ({ page }) => {
  await open(page, 'target=venus&pause=1&explore=1&view=fields');
  await expect(tab(page, 'Fields')).toHaveAttribute('aria-checked', 'true');
  const card = fieldCard(page);
  await expect(card.locator('.explore-card__lead')).toContainText('No global magnetic field', { timeout: 30_000 });
  await expect(card.locator('.explore-card__lead')).toContainText('[');
  await expect(card.locator('.explore-card__rows')).toHaveCount(0);
  await expect(card).not.toContainText('Magnetopause');
  // The lead's [n] has its entry in the Sources list.
  const sources = card.getByRole('list', { name: 'Sources' });
  await expect(sources).toBeVisible();
  const href = await card.locator('.explore-card__lead a').getAttribute('href');
  await expect(sources.locator(`li[id="${href!.slice(1)}"]`)).toHaveCount(1);
  await settled(page, 'venus', 'fields');
  await expect(label(page, LINES_LABEL)).toHaveCount(0);
  await expect(label(page, AURORA_LABEL)).toHaveCount(0);
});

test('Esc closes the field card first, then leaves Explore', async ({ page }) => {
  await open(page, 'target=earth&pause=1&explore=1&view=fields');
  await settled(page, 'earth', 'fields');
  await expect(fieldCard(page)).toBeVisible();
  await page.keyboard.press('Escape'); // first Esc: the card
  await expect(fieldCard(page)).toHaveCount(0);
  await expect(sectionSwitch(page)).toBeVisible();
  await expect(label(page, LINES_LABEL)).toBeVisible(); // the field still shows, so it is still labelled
  expect((await page.evaluate(() => window.__svExplore?.()?.view))).toBe('fields');
  await page.keyboard.press('Escape'); // second Esc: Explore
  await expect(sectionSwitch(page)).toHaveCount(0);
  await closed(page);
  await expect(header(page).getByRole('heading', { name: 'Earth' })).toBeVisible();
});

test('the ✕ on the card closes it; choosing Fields again opens it', async ({ page }) => {
  await open(page, 'target=jupiter&pause=1&explore=1&view=fields');
  await settled(page, 'jupiter', 'fields');
  await fieldCard(page).getByRole('button', { name: 'Close field card' }).click();
  await expect(fieldCard(page)).toHaveCount(0);
  await tab(page, 'Surface').click();
  await settled(page, 'jupiter', 'whole');
  await tab(page, 'Fields').click();
  await expect(fieldCard(page).locator('.explore-card__rows > div', { hasText: 'Magnetopause' })).toContainText('3–7 million km');
});

test('a leave while Fields opens returns the camera, rotation and interface exactly as before', async ({ page }) => {
  // Jupiter: the Fields framing (a nose of about 98 radii) moves the camera far, so a camera not returned would show at once.
  await open(page, 'target=jupiter&pause=1&dist=600000&azSun=70&el=10');
  await page.waitForSelector('.scene[data-textures-ready="true"]', { timeout: 30_000 });
  const before = await stillCanvas(page);
  const noise = await meanDiff(before, await sceneShot(page));

  await page.keyboard.press('x');
  await settled(page, 'jupiter', 'whole');
  // Key 4, then Esc twice on the first frame where Fields has started to open (the first Esc closes the field card, the
  // second leaves); then watch every frame until the interface is back: it must stay hidden while the view is still
  // closing, then return. The keys are sent from the page so the Esc lands early even when SwiftShader frames are slow.
  const samples = await page.evaluate(
    () =>
      new Promise<Array<{ open: boolean; progress: number; header: boolean; at: number }>>((resolve) => {
        const out: Array<{ open: boolean; progress: number; header: boolean; at: number }> = [];
        let sent = false;
        const t0 = performance.now();
        window.dispatchEvent(new KeyboardEvent('keydown', { key: '4', bubbles: true }));
        const tick = () => {
          const e = window.__svExplore?.() ?? null;
          const headerShown = !!document.querySelector('[aria-label="Selected body"]');
          if (sent) out.push({ open: !!e, progress: e?.progress ?? 0, header: headerShown, at: performance.now() });
          if (!sent && e && e.view === 'fields' && e.progress > 0) {
            if (e.progress >= 1) return resolve([]); // already open: too late to be "while opening"; the test fails below
            const card = !!document.querySelector('[aria-label="Close field card"]');
            window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
            if (card) window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
            sent = true;
            out.push({ open: true, progress: e.progress, header: headerShown, at: performance.now() });
          }
          if ((sent && !e && headerShown) || performance.now() - t0 > 25_000) resolve(out);
          else requestAnimationFrame(tick);
        };
        tick();
      }),
  );
  expect(samples.length, 'Esc was sent while Fields was opening').toBeGreaterThanOrEqual(2);
  expect(samples[0]!.progress).toBeLessThan(1);
  // The view reverses from where it was (no jump to closed): a frame shows it part-way closed, or, when frames are slow
  // (SwiftShader under load: one frame can be longer than the whole close), the close took at least the dimming's fade-out
  // (FOCUS_SECONDS, 0.6 s; 0.54 s allows for timer rounding). A jump to closed would end within one ordinary frame.
  const closedAt = samples.find((s) => !s.open)?.at ?? Infinity;
  expect(Number.isFinite(closedAt), 'the view closed').toBe(true);
  const reversed = samples.some((s) => s.open && s.progress < samples[0]!.progress);
  expect(reversed || closedAt - samples[0]!.at >= 540, `reversed=${reversed} closed after ${(closedAt - samples[0]!.at).toFixed(0)} ms`).toBe(true);
  // The header never shows while the body is still open.
  expect(samples.filter((s) => s.open && s.header)).toEqual([]);
  expect(samples.at(-1)!.header).toBe(true);
  await expect(header(page).getByRole('heading', { name: 'Jupiter' })).toBeVisible();
  await expect(page.locator('.control-panel')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeVisible();

  const after = await stillCanvas(page);
  const diff = await meanDiff(before, after);
  console.log(`fields leave mid-transition: restore diff=${diff.toFixed(3)} noise=${noise.toFixed(3)}`);
  expect(diff).toBeLessThan(noise + 0.05);
});
