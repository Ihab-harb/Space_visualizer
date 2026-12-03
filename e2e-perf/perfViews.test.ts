import { expect, it } from 'vitest';
import { autoRecordedOnly, PERF_VIEWS, t4Applies } from './perfViews';

it('compares Exhibit with the same camera, epoch and chapter playback as Realistic', () => {
  const exhibits = PERF_VIEWS.filter(view => view.id.startsWith('exhibit-'));
  expect(exhibits.map(v => v.id)).toEqual(['exhibit-earth', 'exhibit-overview', 'exhibit-explore-surface', 'exhibit-chapters']);
  for (const view of exhibits) {
    const base = PERF_VIEWS.find(v => v.id === view.id.slice(8))!;
    expect(view.url).toBe(base.url + '&style=exhibit');
    expect(view.play).toBe(base.play);
  }
});

it('measures slow frames in Explore and Chapters in both styles and retains the H2 Auto checks', () => {
  for (const view of PERF_VIEWS) {
    expect(t4Applies(view.id)).toBe(view.id.includes('explore-') || view.id.endsWith('chapters'));
    expect(autoRecordedOnly(view.id)).toBe(view.id === 'exhibit-overview');
  }
});
