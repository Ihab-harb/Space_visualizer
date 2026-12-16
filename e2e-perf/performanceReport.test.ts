import { describe, expect, it } from 'vitest';
import { performanceReport } from './performanceReport';
import { PERF_VIEWS } from './perfViews';

function result(ms: number) {
  const gpu = { frames: 300, medianMs: ms };
  return { frames: 360, medianMs: 16.7, p95Ms: 33.4, cost: { source: 'gpu-timer', gpu }, maxSubmissionGapMs: 20 };
}

const trace = (level: string) => ({ levels: Array(90).fill(level) });

function fixture() {
  const entries = <T>(value: T) => Object.fromEntries(PERF_VIEWS.map(({ id }) => [id, value]));
  return {
    gpu: 'Example GPU', software: false,
    views: entries({ high: result(60), medium: result(14), low: result(10) }),
    auto: entries(trace('medium')),
    timerOff: entries({ high: { maxSubmissionGapMs: 20 }, medium: { maxSubmissionGapMs: 20 } }),
  };
}

describe('saved performance measurements', () => {
  it('checks raw GPU medians, keeping the Sun and recorded-only views separate', () => {
    const data = fixture();
    for (const id of ['earth', 'sun', 'overview', 'from-body-sun', 'exhibit-overview']) {
      data.views[id] = { ...data.views[id], medium: result(14.001) };
    }
    data.views.sun.medium = result(16.01);
    expect(performanceReport(data).overBudget).toEqual(['earth', 'sun']);
  });

  it('checks Medium frame cadence separately from GPU time in H1 and H2 views', () => {
    const data = fixture();
    const medium = (medianMs: number, p95Ms: number) => ({ ...result(13), medianMs, p95Ms });
    data.views.earth = { ...data.views.earth, medium: medium(16.700000000001, 33.400000000001) };
    data.views.chapters = { ...data.views.chapters, medium: medium(16.7, 33.5) };
    data.views.sun = { ...data.views.sun, medium: medium(33.3, 50) };
    data.views.overview = { ...data.views.overview, medium: medium(16.7, 50) };
    data.views.fly = { ...data.views.fly, medium: medium(33.3, 50) };
    const report = performanceReport(data);
    expect(report.frameIssues).toEqual(['sun', 'chapters']);
    expect(report.overBudget).toEqual([]);
  });

  it('reports missing callback statistics without losing a GPU overrun', () => {
    const data = fixture();
    const { cost } = result(15);
    const views = { ...data.views, earth: { ...data.views.earth, medium: { cost } } };
    const report = performanceReport({ ...data, views });
    expect(report.incomplete).toEqual(['earth']);
    expect(report.overBudget).toEqual(['earth']);
  });

  it('reports an absent GPU timer or empty sample set as missing, never as zero', () => {
    const data = fixture();
    data.views.earth = { ...data.views.earth, medium: result(0) };
    data.views.earth.medium.cost.gpu.frames = 0;
    data.views.sun = { ...data.views.sun, medium: result(2) };
    data.views.sun.medium.cost.source = 'cpu';
    const report = performanceReport(data);
    expect(report.incomplete).toEqual(['earth', 'sun']);
    expect(report.markdown).toContain('| earth | 60.00 | — |');
    expect(report.overBudget).toEqual([]);
  });

  it('checks both timer modes, and uses the same Auto exceptions as the probe', () => {
    const data = fixture();
    data.auto['exhibit-overview'] = trace('low');
    data.auto.earth = trace('low');
    data.views.chapters = { ...data.views.chapters, high: { ...result(70), maxSubmissionGapMs: 251 } };
    data.timerOff['explore-section'] = { high: { maxSubmissionGapMs: 250 }, medium: { maxSubmissionGapMs: 262 } };
    const report = performanceReport(data);
    expect(report.autoIssues).toEqual(['earth']);
    expect(report.gaps).toEqual(['explore-section', 'chapters']);
    expect(report.incomplete).toEqual([]);
  });

  it('retains a measured stall even when the other quality is missing', () => {
    const data = fixture();
    const report = performanceReport({ ...data, timerOff: {
      ...data.timerOff, chapters: { high: { maxSubmissionGapMs: 280 } },
    } });
    expect(report.incomplete).toEqual(['chapters']);
    expect(report.gaps).toEqual(['chapters']);
  });

  it('supports partial runs and rejects software measurements', () => {
    const partial = { software: false, gpu: 'Example GPU', views: { earth: { medium: result(13) } } };
    expect(performanceReport(partial).incomplete).toHaveLength(PERF_VIEWS.length);
    expect(() => performanceReport({ ...partial, software: true })).toThrow();
  });
});
