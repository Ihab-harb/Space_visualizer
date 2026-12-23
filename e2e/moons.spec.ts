import { expect, test } from '@playwright/test';
import type { Camera, Line, Scene } from 'three';
import { holdLongTimers } from './holdTimers';

const options = 'pause=1&quality=low&jd=2461317.5';
type Composer = { passes: { scene: Scene; camera: Camera }[] };

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

test('searching Ganymede and pressing Enter identifies Jupiter as its parent', async ({ page }) => {
  await page.goto(`/?${options}`);
  const search = page.getByRole('combobox', { name: 'Search bodies and places' });
  await search.fill('Ganymede');
  await search.press('Enter');
  await expect(page.getByRole('heading', { name: 'Ganymede', exact: true })).toBeVisible();
  await expect(page.locator('.header__subtitle')).toHaveText(/^Moon of Jupiter · [\d,]+ km$/);
});

test('Io beyond its table range has a position notice and no visible label', async ({ page }) => {
  await page.goto('/?date=2053-01-01T12:00:00&pause=1&quality=low&target=io');
  await expect(page.getByRole('heading', { name: 'Io', exact: true })).toBeVisible();
  await expect(page.locator('.header__subtitle')).toHaveText('Position known from 4 Jan 1800 to 9 Feb 2051 only.');
  await page.waitForFunction(() => performance.getEntriesByName('first-frame').length > 0);
  await expect(page.locator('[data-label-id="io"]:not(.is-hidden)')).toBeHidden();
});

test('Deimos disables Interior and Escape returns to the selected moon', async ({ page }) => {
  await page.goto(`/?${options}&target=deimos`);
  await page.getByRole('button', { name: /^Explore\b/ }).click();
  const section = page.getByRole('radiogroup', { name: 'Explore section' });
  await expect(section.getByRole('radio', { name: 'Interior' })).toBeDisabled();
  await expect(section.getByRole('radio', { name: 'Surface' })).toHaveAttribute('aria-checked', 'true');
  await page.keyboard.press('Escape');
  await expect(section).toBeHidden();
  await expect(page.locator('.header h1')).toHaveText('Deimos');
});

test('Top-down Fit frames all four Galilean orbits', async ({ page }) => {
  await page.goto(`/?${options}&target=jupiter&cam=top&dist=400000`);
  const inFrame = () => page.evaluate(() => {
    const pass = (window.__svComposer?.() as Composer | undefined)?.passes[0];
    if (!pass) return [];
    const { scene, camera } = pass;
    const point = camera.position.clone();
    return ['io', 'europa', 'ganymede', 'callisto'].filter(id => {
      const line = scene.getObjectByName('moon-orbit-' + id) as Line | undefined;
      if (!line?.visible) return false;
      const positions = line.geometry.getAttribute('position');
      for (let i = 0; i < positions.count; i++) {
        point.fromBufferAttribute(positions, i).applyMatrix4(line.matrixWorld).project(camera);
        if (!(Math.abs(point.x) <= 1 && Math.abs(point.y) <= 1 && point.z <= 1)) return false;
      }
      return true;
    });
  });
  await page.waitForFunction(() => performance.getEntriesByName('first-frame').length > 0);
  expect(await inFrame()).not.toContain('callisto');
  await page.getByRole('button', { name: 'Fit', exact: true }).click();
  await expect.poll(inFrame, { timeout: 15_000 }).toEqual(['io', 'europa', 'ganymede', 'callisto']);
});

test('reduced motion holds the camera still while Europa’s overview plays', async ({ page }) => {
  await page.goto(`/?${options}&target=europa&chapter=overview`);
  await page.waitForFunction(() => window.__svExplore?.()?.focus === 1);
  const play = page.locator('.chapter-bar__play');
  await expect(play).toHaveText('Play');
  await holdLongTimers(page);
  await play.click();
  await expect(play).toHaveText('Pause');
  const rotations = await page.evaluate(async () => {
    const camera = (window.__svComposer!() as Composer).passes[0]!.camera;
    const start = camera.quaternion.toArray();
    for (let i = 0; i < 6; i++) await new Promise(requestAnimationFrame);
    return [start, camera.quaternion.toArray()];
  });
  // Positions are recomputed every frame, so allow for rounding in the last digits.
  rotations[1]!.forEach((v, i) => expect(v).toBeCloseTo(rotations[0]![i]!, 9));
  await expect(play).toHaveText('Pause');
});
