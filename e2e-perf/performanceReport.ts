import { readFileSync } from 'node:fs';
import { z } from 'zod';
import { analyseAutoLevels } from '../src/render/analyseAutoLevels';
import { autoRecordedOnly, PERF_VIEWS, t4Applies, type PerfViewId } from './perfViews';

// A partial run may lack entire views, qualities or a GPU timer. Never treat those as fast frames.
const measurements = z.record(z.string(), z.record(z.string(), z.unknown())).default({});
const file = z.object({
  gpu: z.string().trim().min(1),
  software: z.literal(false),
  views: measurements, auto: measurements, timerOff: measurements,
});
const ms = z.number().nonnegative();
const timed = z.object({
  cost: z.object({ source: z.literal('gpu-timer'), gpu: z.object({ frames: z.int().positive(), medianMs: ms }) }),
});
const gap = z.object({ maxSubmissionGapMs: ms });
const trace = z.array(z.enum(['low', 'medium', 'high'])).length(90);
const fmt = (n: number | undefined) => n?.toFixed(2) ?? '—';

// H2 S2 supersedes H1 for the two Realistic glare views. The M3 horizon
// camera and Exhibit overview record the Sun in frame without a GPU budget.
function mediumBudget(id: PerfViewId) {
  if (id === 'from-body-sun' || id === 'exhibit-overview') return undefined;
  return id === 'overview' || id === 'sun' ? 16 : 14;
}

function maxGap(samples: Record<string, unknown> | undefined) {
  const high = gap.safeParse(samples?.high).data?.maxSubmissionGapMs;
  const medium = gap.safeParse(samples?.medium).data?.maxSubmissionGapMs;
  const max = high === undefined ? medium : medium === undefined ? high : Math.max(high, medium);
  return { max, complete: high !== undefined && medium !== undefined };
}

/** Summarise a single perf.json. Keep repeat runs separate from the first observations. */
export function performanceReport(input: unknown) {
  const data = file.parse(input);
  const overBudget: string[] = [], incomplete: string[] = [], gaps: string[] = [], autoIssues: string[] = [];
  const lines = [
    data.gpu, '',
    'GPU medians and maximum scene submission gaps in milliseconds. Gaps cover High and Medium.',
    '',
    '| View | High | Medium | Low | Medium limit | Auto | Gap | Gap without timer |',
    '|---|---:|---:|---:|---:|---|---:|---:|',
  ];
  for (const { id } of PERF_VIEWS) {
    const view = data.views[id];
    const medians = ['high', 'medium', 'low'].map(q => timed.safeParse(view?.[q]).data?.cost.gpu.medianMs);
    const limit = mediumBudget(id);
    const medium = medians[1];
    if (medium !== undefined && limit !== undefined && medium > limit) overBudget.push(id);

    const levels = trace.safeParse(data.auto[id]?.levels).data;
    const auto = levels && analyseAutoLevels(levels);
    if (auto && (!auto.settled || auto.reversed || auto.probes > 1 ||
        (!autoRecordedOnly(id) && auto.final === 'low'))) autoIssues.push(id);

    const check = t4Applies(id);
    const on = check ? maxGap(view) : undefined;
    const off = check ? maxGap(data.timerOff[id]) : undefined;
    if ((on?.max ?? 0) > 250 || (off?.max ?? 0) > 250) gaps.push(id);
    if (medians.includes(undefined) || !auto || (check && (!on?.complete || !off?.complete))) incomplete.push(id);

    lines.push('| ' + [id, ...medians.map(fmt), limit ?? '—', auto?.final ?? '—', fmt(on?.max), fmt(off?.max)].join(' | ') + ' |');
  }
  lines.push('', 'A dash indicates unavailable or inapplicable data. Check the full Playwright results separately.', '');
  for (const [label, ids] of [
    ['Over Medium GPU limit', overBudget], ['Auto issues', autoIssues],
    ['Gaps over 250 ms', gaps], ['Incomplete rows', incomplete],
  ] as const) lines.push('- **' + label + '** ' + (ids.join(', ') || 'None'));
  return { markdown: lines.join('\n'), overBudget, autoIssues, gaps, incomplete };
}

if (import.meta.main) {
  const path = process.argv[2] ?? 'test-results/perf/perf.json';
  console.log(performanceReport(JSON.parse(readFileSync(path, 'utf8'))).markdown);
}
