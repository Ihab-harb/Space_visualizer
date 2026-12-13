import { expect, test, type Browser } from '@playwright/test';
import { preview } from 'vite';
import type { BodiesFile } from '../src/core/catalog/schema';

async function coldLoad(browser: Browser, url: string, includeMoons: boolean): Promise<number> {
  const context = await browser.newContext({ viewport: { width: 1600, height: 900 } });
  try {
    const page = await context.newPage();
    let count = 0;
    // Intercept both arms so routing and HTTP cache behaviour are identical.
    await page.route('**/data/solar-system/bodies.json', async route => {
      const response = await route.fetch();
      const file: BodiesFile = await response.json();
      if (!includeMoons) file.bodies = file.bodies.filter(body => body.category !== 'moon' || body.id === 'moon');
      count = file.bodies.length;
      await route.fulfill({ response, json: file });
    });
    await page.goto(url);
    await page.waitForFunction(() => performance.getEntriesByName('first-frame').length > 0);
    expect(count).toBe(includeMoons ? 21 : 10);
    const marks = await page.evaluate(() => performance.getEntriesByName('first-frame').map(entry => entry.startTime));
    expect(marks).toHaveLength(1);
    return marks[0]!;
  } finally {
    await context.close();
  }
}

test('eleven additional moons cost at most one second to first frame', async ({ browser }) => {
  // The other performance tests need the development server. This test measures dist/ separately.
  const server = await preview({ preview: { host: '127.0.0.1', port: 0 }, logLevel: 'error' });
  try {
    const url = server.resolvedUrls!.local[0]!;
    const baseline: number[] = [], full: number[] = [];
    for (let i = 0; i < 5; i++) {
      for (const includeMoons of i % 2 === 0 ? [false, true] : [true, false]) {
        const ms = await coldLoad(browser, url, includeMoons);
        (includeMoons ? full : baseline).push(ms);
      }
    }
    const median = (times: number[]) => [...times].sort((a, b) => a - b)[2]!;
    const a = median(baseline), b = median(full);
    console.log('First frame (ms)', { baseline, full, medianA: a, medianB: b, difference: b - a });
    expect(b - a).toBeLessThanOrEqual(1000);
  } finally {
    await server.close();
  }
});
