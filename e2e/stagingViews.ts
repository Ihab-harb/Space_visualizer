import { expect, type Page } from '@playwright/test';
import sharp from 'sharp';
import { holdLongTimers } from './holdTimers';

interface StagingView {
  name: string;
  body: string;
  view: 'surface' | 'exploded' | 'section' | 'studio' | 'fields';
  phone?: boolean;
  chapter?: boolean;
  labels?: number;
  pins?: number;
}

export const STAGING_VIEWS: readonly StagingView[] = [
  { name: '12-lab-earth', body: 'earth', view: 'surface' },
  { name: '12b-lab-mars-pins', body: 'mars', view: 'surface', pins: 5 },
  { name: '12c-exploded-earth', body: 'earth', view: 'exploded', labels: 4 },
  { name: '12d-section-jupiter', body: 'jupiter', view: 'section', labels: 3 },
  { name: '12e-studio-saturn', body: 'saturn', view: 'studio' },
  { name: '12f-studio-sun', body: 'sun', view: 'studio' },
  { name: '12g-fields-earth', body: 'earth', view: 'fields' },
  { name: '12h-chapter-earth-overview', body: 'earth', view: 'studio', chapter: true },
  { name: '12i-phone-lab-mars', body: 'mars', view: 'surface', phone: true },
];

export function stagingUrl(view: StagingView) {
  const jd = view.body === 'mars' ? '2461317.9' : '2461317.5';
  const route = view.chapter ? 'chapter=overview' : 'explore=1&view=' + view.view;
  return `/?jd=${jd}&quality=high&fx=1&pause=1&style=exhibit&target=${view.body}&${route}`;
}

/** The UI can be ready before the GPU presents its first frame. Check the pixels that will be saved. */
export async function captureStagingView(page: Page, path: string) {
  await expect.poll(async () => {
    const png = await page.screenshot({ path });
    const { width, height } = await sharp(png).metadata();
    const region = { left: Math.floor(width * 0.36), top: Math.floor(height * 0.31),
      width: Math.floor(width * 0.28), height: Math.floor(height * 0.26) };
    const pixels = await sharp(png).extract(region).resize(64, 48).removeAlpha().raw().toBuffer();
    let lit = 0;
    for (let i = 0; i < pixels.length; i += 3) {
      if (Math.max(pixels[i]!, pixels[i + 1]!, pixels[i + 2]!) > 48) lit++;
    }
    return lit / (64 * 48);
  }, { timeout: 30_000, message: 'the staged object is visible in the captured frame' }).toBeGreaterThan(0.01);
}

export async function waitForStagingView(page: Page, view: StagingView) {
  await expect(page.locator('.scene[data-textures-ready="true"][data-exhibit-ready="true"]')).toBeVisible({ timeout: 60_000 });
  if (view.chapter) {
    await expect(page.locator('.chapter-bar__play')).toHaveText('Play');
    await holdLongTimers(page);
    await page.keyboard.press('c');
    await expect(page.locator('.chapter-bar__play')).toHaveText('Pause');
  }
  const closed = view.view === 'studio' || view.view === 'surface';
  await page.waitForFunction(({ body, geometry }) => {
    const e = window.__svExplore?.();
    return e?.bodyId === body && e.view === geometry && e.focus >= 1 && (e.view === 'whole' || e.progress >= 1);
  }, { body: view.body, geometry: closed ? 'whole' : view.view }, { timeout: 60_000 });
  const title = page.locator('.explore-title .explore-kicker');
  const heading = { studio: 'Studio', surface: 'Lab', exploded: 'Interior', section: 'Interior', fields: 'Fields' }[view.view];
  await expect(title).toHaveText('Exhibit · ' + heading);
  if (closed) await expect(page.getByRole('region', { name: 'Exhibit plaque' })).toBeVisible();
  if (view.labels) await expect(page.locator('.xlabel:not([data-mode="hidden"])')).toHaveCount(view.labels);
  if (view.pins) await expect.poll(() => page.locator('.xpin:visible').count(), { timeout: 30_000 }).toBeGreaterThanOrEqual(view.pins);
  if (view.view === 'fields') await expect(page.getByRole('region', { name: 'Magnetic field', exact: true })).toBeVisible();
  await page.waitForFunction(() => document.getAnimations().every(a => a.playState !== 'running'));
  await page.waitForTimeout(1500);
}
