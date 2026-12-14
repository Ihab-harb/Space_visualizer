import { writeFile } from 'node:fs/promises';
import { fetchCached } from '../lib/fetchCached';
import { EPHEMERIS_SPAN } from '../sources/ephemerisBodies';
import {
  acceptHorizons, HORIZONS_RETRY_DELAYS_MS, horizonsListUrl, parseHorizonsVectorTable,
  REFERENCE_JDS, REFERENCE_QUERY, type HorizonsReference,
} from '../sources/horizons';

// Keep this independent check separate from the barycentre fit and the older planet references.
const command = '999';
const dates = REFERENCE_JDS.filter(jd => jd >= EPHEMERIS_SPAN.startJdTdb && jd < EPHEMERIS_SPAN.endJdTdb);
const url = horizonsListUrl({ command, centre: 'sun', jdsTdb: dates, vectors: 'position' });
const validate = acceptHorizons(dates.length);
const fetched = await fetchCached(url, 'horizons-pluto-centre.json', {
  offline: process.argv.includes('--offline'), rawDir: 'pipeline/raw', retry: { delaysMs: HORIZONS_RETRY_DELAYS_MS },
  accept(text) {
    const error = validate(text);
    if (error) return error;
    const result = JSON.parse(text).result;
    if (!/Target body name:\s+Pluto \(999\)/.test(result) || !/Center body name:\s+Sun \(10\)/.test(result)) {
      return 'Expected Pluto centre relative to the Sun';
    }
    const rows = parseHorizonsVectorTable(result);
    return rows.length === dates.length && rows.every((r, i) => r.jdTdb === dates[i]) ? null : 'Unexpected Pluto dates';
  },
});
const reference: HorizonsReference = {
  retrievedAt: fetched.retrievedAt,
  query: REFERENCE_QUERY,
  samples: parseHorizonsVectorTable(JSON.parse(fetched.text).result).map(({ jdTdb, positionKm }) => ({
    body: 'pluto-centre', command, jdTdb, positionKm: [...positionKm],
  })),
};
await writeFile('pipeline/reference/horizons-pluto-centre.json', JSON.stringify(reference, null, 2) + '\n');
console.log(`Wrote ${reference.samples.length} Pluto centre samples (${fetched.fromCache ? 'cached' : 'fetched'})`);
