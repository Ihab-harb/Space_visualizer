import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fetchCached } from '../lib/fetchCached';
import { withOutputLock } from '../lib/outputLock';
import { publishEphemerisPair, recoverEphemerisPair } from '../lib/publishEphemeris';
import { fitSmallBody } from '../lib/smallBodyFit';
import { gridSamples, type PositionSample } from '../lib/tableCheck';
import { acceptHorizons, HORIZONS_GAP_MS, HORIZONS_RETRY_DELAYS_MS, horizonsChunkUrl, parseHorizonsVectorTable } from '../sources/horizons';
import { checkVectorHeader, fetchSmallBody, SMALL_BODIES } from '../sources/smallBodies';

const args = process.argv.slice(2);
if (args.some(a => a !== '--offline')) throw new Error('Usage: npm run small-bodies -- [--offline]');
const offline = args.includes('--offline');
const rawDir = path.resolve('pipeline/raw');
const dir = 'public/data/solar-system/ephemeris';
const start = 2444239.5; // 1980-01-01 TDB
const end = start + 470 * 64;

await withOutputLock(dir, 'ephemerides', async () => {
  for (const spec of SMALL_BODIES) {
    const tableFile = path.join(dir, spec.id + '.json');
    const checkFile = 'pipeline/reference/small-bodies/' + spec.id + '.json';
    await recoverEphemerisPair(tableFile, checkFile);
    const { body, retrievedAt } = await fetchSmallBody(spec, { offline, rawDir });
    const queries: Array<{ url: string; retrievedAt: string }> = [];
    async function loadGrid(first: number, last: number) {
      const rows: PositionSample[] = [];
      for (let from = first; from <= last; from += 16000) {
        const to = Math.min(last, from + 15999);
        const count = to - from + 1;
        const url = horizonsChunkUrl({ command: body.command, centre: 'sun', startJdTdb: from,
          stopJdTdb: to, stepMinutes: 1440, vectors: 'position' });
        const key = body.solution.solutionId.replace('/', '-');
        const filename = 'small-' + spec.id + '-' + key + '-' + from + '-' + to + '.json';
        const validate = acceptHorizons(count);
        let samples: PositionSample[] = [];
        if (!offline) await sleep(HORIZONS_GAP_MS);
        const response = await fetchCached(url, filename, {
          offline, rawDir, cacheFirst: true, timeoutMs: 120000, retry: { delaysMs: HORIZONS_RETRY_DELAYS_MS },
          accept(text) {
            const reason = validate(text);
            if (reason) return reason;
            try {
              const { result } = JSON.parse(text);
              checkVectorHeader(result, body);
              samples = gridSamples(parseHorizonsVectorTable(result), from, 1, count, filename);
              return null;
            } catch (error) { return String(error); }
          },
        });
        rows.push(...samples);
        queries.push({ url, retrievedAt: response.retrievedAt });
      }
      return rows;
    }
    const rows = await loadGrid(start, end);
    const halfDays = (body.group === 'comet' || body.id === 'itokawa') ? await loadGrid(start + 0.5, end - 0.5) : undefined;
    const { table, check } = fitSmallBody(body, rows, halfDays);
    await publishEphemerisPair(tableFile, table, checkFile, { ...check, retrievedAt, queries });
    console.log(body.id, table.segmentDays, table.degree, check.heldOut.maxDistanceErrorKm, check.maxJoinKm);
  }
});
