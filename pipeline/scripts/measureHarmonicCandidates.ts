import { buildHarmonicEphemeris } from '../lib/harmonicEphemeris';
import { EPHEMERIS_BODIES } from '../sources/ephemerisBodies';

const args = process.argv.slice(2);
const ids = args.filter(arg => arg !== '--offline');
if (!ids.length || ids.some(id => !EPHEMERIS_BODIES.some(body => body.id === id && body.harmonicPeriods))) {
  throw Error('Usage: node --import tsx pipeline/scripts/measureHarmonicCandidates.ts [--offline] deimos|europa|ganymede [...]');
}
for (const id of ids) {
  const body = EPHEMERIS_BODIES.find(entry => entry.id === id)!;
  const { report } = await buildHarmonicEphemeris(body, args.includes('--offline'));
  console.log(JSON.stringify(report));
}
