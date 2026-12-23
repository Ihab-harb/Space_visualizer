import { expect, it } from 'vitest';
import { autoRecordedOnly, PERF_VIEWS, t4Applies } from './perfViews';

it('compares Exhibit with the same camera, epoch and chapter playback as Realistic', () => {
  const exhibits = PERF_VIEWS.filter(view => ['exhibit-earth', 'exhibit-overview', 'exhibit-explore-surface', 'exhibit-chapters'].includes(view.id));
  expect(exhibits.map(v => v.id)).toEqual(['exhibit-earth', 'exhibit-overview', 'exhibit-explore-surface', 'exhibit-chapters']);
  for (const view of exhibits) {
    const base = PERF_VIEWS.find(v => v.id === view.id.slice(8))!;
    expect(view.url).toBe(base.url + '&style=exhibit');
    expect(view.play).toBe(base.play);
  }
});

it('measures slow frames in Explore and Chapters in both styles and retains the H2 Auto checks', () => {
  for (const view of PERF_VIEWS) {
    expect(t4Applies(view.id)).toBe(view.id.includes('explore-') || view.id.endsWith('chapters') || ['exhibit-lab', 'exhibit-exploded', 'exhibit-studio'].includes(view.id));
    expect(autoRecordedOnly(view.id)).toBe(['exhibit-overview', 'from-body-sun', 'jupiter-system', 'saturn-system'].includes(view.id));
  }
});

it('measures all three showroom stages with the same fixed Earth and epoch', () => {
  for (const [stage, query] of [['lab', 'surface'], ['exploded', 'exploded'], ['studio', 'studio']]) {
    const view = PERF_VIEWS.find(v => v.id === 'exhibit-' + stage);
    expect(view?.url).toContain('target=earth&explore=1&style=exhibit&view=' + query);
    expect(view?.play).toBe(false);
    expect(t4Applies(view!.id)).toBe(true);
  }
});

it('records both giant systems at the paused reference cameras', () => {
  for (const [target, camera] of [['jupiter', '4000000&azSun=60&el=10'], ['saturn', '3000000&azSun=55&el=16']]) {
    const view = PERF_VIEWS.find(v => v.id === target + '-system');
    expect(view?.url).toBe(`/?jd=2461317.5&pause=1&fx=1&target=${target}&dist=${camera}`);
    expect(view?.play).toBe(false);
  }
});
