import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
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
const cadence = z.object({ frames: z.int().positive(), medianMs: ms, p95Ms: ms });
const gap = z.object({ maxSubmissionGapMs: ms });
const trace = z.array(z.enum(['low', 'medium', 'high'])).length(90);
const fmt = (n: number | undefined) => n?.toFixed(2) ?? '—';

// H2 S2 supersedes H1 for the two Realistic glare views. The M3 horizon
// camera and Exhibit overview record the Sun in frame without a GPU budget.
function mediumBudget(id: PerfViewId) {
  if (id === 'from-body-sun' || id === 'exhibit-overview') return undefined;
  return id === 'overview' || id === 'sun' || id === 'populations' ? 16 : 14;
}

// H1 T2 applies to the six original Sun-offscreen views. H2 S2 specifies
// only a median for the other two. Allow for floating-point timestamp subtraction.
const t2Views = new Set<PerfViewId>([
  'earth', 'explore-surface', 'explore-exploded', 'explore-section', 'explore-fields', 'chapters',
]);
function missesFrameTarget(id: PerfViewId, { medianMs, p95Ms }: z.infer<typeof cadence>) {
  const late = medianMs > 16.7 + 1e-6;
  if (id === 'sun' || id === 'overview') return late;
  return t2Views.has(id) && (late || p95Ms > 33.4 + 1e-6);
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
  const overBudget: string[] = [], frameIssues: string[] = [];
  const incomplete: string[] = [], gaps: string[] = [], autoIssues: string[] = [];
  const lines = [
    data.gpu, '',
    'All times are in milliseconds. Frame median and p95 use Medium. Maximum submission gaps cover High and Medium.',
    '',
    '| View | High GPU | Medium GPU | Low GPU | Medium limit | Frame | p95 | Auto | Gap | Gap without timer |',
    '|---|---:|---:|---:|---:|---:|---:|---|---:|---:|',
  ];
  for (const { id } of PERF_VIEWS) {
    const view = data.views[id];
    const medians = ['high', 'medium', 'low'].map(q => timed.safeParse(view?.[q]).data?.cost.gpu.medianMs);
    const limit = mediumBudget(id);
    const medium = medians[1];
    if (medium !== undefined && limit !== undefined && medium > limit) overBudget.push(id);

    const frames = cadence.safeParse(view?.medium).data;
    if (frames && missesFrameTarget(id, frames)) frameIssues.push(id);

    const levels = trace.safeParse(data.auto[id]?.levels).data;
    const auto = levels && analyseAutoLevels(levels);
    if (auto && (!auto.settled || auto.reversed || auto.probes > 1 ||
        (!autoRecordedOnly(id) && auto.final === 'low'))) autoIssues.push(id);

    const check = t4Applies(id);
    const on = check ? maxGap(view) : undefined;
    const off = check ? maxGap(data.timerOff[id]) : undefined;
    if ((on?.max ?? 0) > 250 || (off?.max ?? 0) > 250) gaps.push(id);
    if (medians.includes(undefined) || !frames || !auto || (check && (!on?.complete || !off?.complete))) incomplete.push(id);

    const row = [
      id, ...medians.map(fmt), limit ?? '—', fmt(frames?.medianMs), fmt(frames?.p95Ms),
      auto?.final ?? '—', fmt(on?.max), fmt(off?.max),
    ];
    lines.push('| ' + row.join(' | ') + ' |');
  }
  lines.push('', 'A dash indicates unavailable or inapplicable data. Check the full Playwright results separately.', '');
  for (const [label, ids] of [
    ['Over Medium GPU limit', overBudget], ['Missed frame targets', frameIssues],
    ['Auto issues', autoIssues],
    ['Gaps over 250 ms', gaps], ['Incomplete rows', incomplete],
  ] as const) lines.push('- **' + label + '** ' + (ids.join(', ') || 'None'));
  return { markdown: lines.join('\n'), overBudget, frameIssues, autoIssues, gaps, incomplete };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const path = process.argv[2] ?? 'test-results/perf/perf.json';
  console.log(performanceReport(JSON.parse(readFileSync(path, 'utf8'))).markdown);
}
