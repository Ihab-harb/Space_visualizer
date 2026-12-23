import type { Body, BodiesFile, ChebyshevFile, EllipseSegmentsFile, RegionsFile, SatelliteOrbit, Source, SourcesFile, TableOrbit, TrajectoryOrbit } from '../core/catalog/schema';
import { positionAtEccentricAnomaly } from '../core/ephemeris/conic';
import { solveKeplerElliptic } from '../core/ephemeris/kepler';
import type { Vec3 } from '../core/math/vec3';
import { decodePath, encodePath, type PathPoint } from '../core/spacecraft/path';
import { APPROX_ORBITS } from './approxOrbits';

// Real values from the NSSDCA fact sheets, NAIF PCK00011 and NASA Science.
// Jupiter's tiny periodic rotation terms are omitted to keep the fixture short.

export const TEST_SOURCES: Source[] = [
  { id: 'jpl-approx-pos', title: 'Approximate Positions of the Planets', publisher: 'NASA/JPL Solar System Dynamics', url: 'https://ssd.jpl.nasa.gov/planets/approx_pos.html', retrievedAt: '2026-10-04', license: 'NASA/JPL public web content (JPL Image Use Policy)' },
  { id: 'jpl-horizons', title: 'Horizons System reference vectors', publisher: 'NASA/JPL Solar System Dynamics', url: 'https://ssd.jpl.nasa.gov/horizons/', retrievedAt: '2026-10-04', license: 'NASA/JPL public web content (JPL Image Use Policy)' },
  { id: 'nssdca-planetary-fact-sheet', title: 'Planetary Fact Sheet - Metric', publisher: 'NASA Goddard Space Flight Center, NSSDCA', url: 'https://nssdc.gsfc.nasa.gov/planetary/factsheet/', retrievedAt: '2026-10-04', license: 'NASA public domain' },
  { id: 'nssdca-sun-fact-sheet', title: 'Sun Fact Sheet', publisher: 'NASA Goddard Space Flight Center, NSSDCA', url: 'https://nssdc.gsfc.nasa.gov/planetary/factsheet/sunfact.html', retrievedAt: '2026-10-04', license: 'NASA public domain' },
  { id: 'naif-pck00011', title: 'PCK00011 planetary constants kernel (IAU WGCCRE 2015 report values)', publisher: 'NASA/JPL Navigation and Ancillary Information Facility (NAIF)', url: 'https://naif.jpl.nasa.gov/pub/naif/generic_kernels/pck/pck00011.tpc', retrievedAt: '2026-10-04', license: 'NASA public domain' },
  { id: 'nasa-science-sun', title: 'The Sun - NASA Science', publisher: 'NASA', url: 'https://science.nasa.gov/sun/', retrievedAt: '2026-10-04', license: 'NASA public domain (NASA media usage guidelines)' },
  { id: 'nasa-science-earth', title: 'Earth Facts - NASA Science', publisher: 'NASA', url: 'https://science.nasa.gov/earth/facts/', retrievedAt: '2026-10-04', license: 'NASA public domain (NASA media usage guidelines)' },
  { id: 'nasa-science-jupiter', title: 'Jupiter - NASA Science', publisher: 'NASA', url: 'https://science.nasa.gov/jupiter/', retrievedAt: '2026-10-04', license: 'NASA public domain (NASA media usage guidelines)' },
  { id: 'naif-gm-de440', title: 'gm_de440.tpc planetary constants kernel', publisher: 'NASA/JPL Navigation and Ancillary Information Facility (NAIF)', url: 'https://naif.jpl.nasa.gov/pub/naif/generic_kernels/pck/gm_de440.tpc', retrievedAt: '2026-10-29', license: 'NASA public domain' },
  { id: 'nasa-svs-deep-star-maps', title: 'Deep Star Maps 2020', publisher: 'NASA Goddard Scientific Visualization Studio', url: 'https://svs.gsfc.nasa.gov/4851', retrievedAt: '2026-10-04', license: 'NASA public domain (credit NASA/Goddard SVS; Gaia DR2: ESA/Gaia/DPAC)' },
];

const PS = 'nssdca-planetary-fact-sheet';

export function makeSun(): Body {
  return {
    id: 'sun', name: 'Sun', category: 'star', parentId: null, regionId: 'solar-system', naifId: 10,
    facts: {
      massKg: { value: 1.9884e30, sourceId: 'nssdca-sun-fact-sheet' },
      meanRadiusKm: { value: 695700, sourceId: 'nssdca-sun-fact-sheet' },
      densityKgM3: { value: 1408, sourceId: 'nssdca-sun-fact-sheet' },
      surfaceGravityMS2: { value: 274, sourceId: 'nssdca-sun-fact-sheet' },
      siderealRotationHours: { value: 609.12, note: 'Adopted period at 16° latitude; the Sun rotates faster at its equator than near its poles.', sourceId: 'nssdca-sun-fact-sheet' },
      spectralType: { value: 'G2 V', sourceId: 'nssdca-sun-fact-sheet' },
    },
    orbit: { type: 'fixed', positionKm: [0, 0, 0], note: 'The Sun is the origin of the heliocentric frame used for all positions.' },
    rotation: { sourceId: 'naif-pck00011', poleRa: [286.13, 0, 0], poleDec: [63.87, 0, 0], pm: [84.176, 14.1844, 0], nutPrecRa: [], nutPrecDec: [], nutPrecPm: [], nutPrecAngles: [] },
    shape: { equatorialRadiusKm: 695700, polarRadiusKm: 695700, sourceId: 'naif-pck00011' },
    description: { text: 'The Sun is the star at the heart of our solar system. Its gravity holds the solar system together, keeping everything – from the biggest planets to the smallest bits of debris – in its orbit.', sourceId: 'nasa-science-sun' },
    imagery: null,
    render: { shader: 'sun', atmosphere: null, lommelSeeliger: 0, normalStrength: 0, bandFlow: false },
    display: { color: '#ffd27a', note: 'illustrative' },
  };
}

export function makeEarth(): Body {
  return {
    id: 'earth', name: 'Earth', category: 'planet', parentId: 'sun', regionId: 'solar-system', naifId: 399,
    facts: {
      massKg: { value: 5.97e24, sourceId: PS },
      equatorialDiameterKm: { value: 12756, sourceId: PS },
      obliquityDeg: { value: 23.4, sourceId: PS },
      surfacePressureBar: { value: 1, sourceId: PS },
      semiMajorAxisAu: { value: 1.00000261, sourceId: 'jpl-approx-pos' },
    },
    orbit: structuredClone(APPROX_ORBITS.earth),
    rotation: { sourceId: 'naif-pck00011', poleRa: [0, -0.641, 0], poleDec: [90, -0.557, 0], pm: [190.147, 360.9856235, 0], nutPrecRa: [], nutPrecDec: [], nutPrecPm: [], nutPrecAngles: [] },
    shape: { equatorialRadiusKm: 6378.1366, polarRadiusKm: 6356.7519, sourceId: 'naif-pck00011' },
    description: { text: "Earth is the third planet from the Sun, and the fifth largest planet. It's the only place we know of inhabited by living things.", sourceId: 'nasa-science-earth' },
    imagery: null,
    render: { shader: 'earth', atmosphere: 'earth', lommelSeeliger: 0, normalStrength: 1, bandFlow: false },
    display: { color: '#4c7bd0', note: 'illustrative' },
  };
}

export function makeJupiter(): Body {
  const orbit = structuredClone(APPROX_ORBITS.jupiter);
  // Test-only values (shape matches what the pipeline emits; not shown to users).
  orbit.tables[0]!.horizonsCheck = { sampleCount: 6, maxAngularErrorArcsec: 310, maxDistanceErrorKm: 552000, sourceId: 'jpl-horizons' };
  return {
    id: 'jupiter', name: 'Jupiter', category: 'planet', parentId: 'sun', regionId: 'solar-system', naifId: 599,
    facts: {
      massKg: { value: 1.898e27, sourceId: PS },
      equatorialDiameterKm: { value: 142984, sourceId: PS },
      densityKgM3: { value: 1326, sourceId: PS },
      surfaceGravityMS2: { value: 23.1, sourceId: PS },
      escapeVelocityKmS: { value: 59.5, sourceId: PS },
      siderealRotationHours: { value: 9.9, sourceId: PS },
      obliquityDeg: { value: 3.1, sourceId: PS },
      meanTemperatureC: { value: -110, sourceId: PS },
      moonCount: { value: 95, sourceId: PS },
      hasRingSystem: { value: true, sourceId: PS },
      semiMajorAxisAu: { value: 5.202887, sourceId: 'jpl-approx-pos' },
      orbitalPeriodDays: { value: 4331, sourceId: PS },
      orbitalEccentricity: { value: 0.049, sourceId: PS },
    },
    orbit,
    rotation: { sourceId: 'naif-pck00011', poleRa: [268.056595, -0.006499, 0], poleDec: [64.495303, 0.002413, 0], pm: [284.95, 870.536, 0], nutPrecRa: [], nutPrecDec: [], nutPrecPm: [], nutPrecAngles: [] },
    shape: { equatorialRadiusKm: 71492, polarRadiusKm: 66854, sourceId: 'naif-pck00011' },
    description: { text: 'Jupiter is the fifth planet from the Sun, and the largest in the solar system – more than twice as massive as the other planets combined.', sourceId: 'nasa-science-jupiter' },
    imagery: null,
    render: { shader: 'giant', atmosphere: null, lommelSeeliger: 0, normalStrength: 0, bandFlow: true },
    display: { color: '#d6b48a', note: 'illustrative' },
  };
}

export function makeCatalogFiles(): { regions: RegionsFile; sources: SourcesFile; bodies: BodiesFile } {
  return {
    regions: {
      schemaVersion: 1,
      regions: [{ id: 'solar-system', name: 'Solar System', parentId: null, frame: 'heliocentric-ecliptic-j2000', unit: 'km', originInParentKm: [0, 0, 0], activeRangeKm: [0, 1e13], dataManifest: 'solar-system/bodies.json' }],
    },
    sources: { schemaVersion: 1, sources: structuredClone(TEST_SOURCES) },
    bodies: { schemaVersion: 1, regionId: 'solar-system', generatedAt: '2026-10-04T12:00:00.000Z', bodies: [makeSun(), makeEarth(), makeJupiter()] },
  };
}

// ---- Moon fixture (not part of makeCatalogFiles, so unrelated catalogue tests keep their body counts) ----

/** A Moon-like ellipse round Earth, for the synthetic table only. */
function moonLikePosition(jd: number) {
  const conic = { aKm: 384400, e: 0.0554, iRad: 0.09, nodeRad: 2.18, argPeriRad: 5.55 };
  const meanAnomaly = ((2.36 + (2 * Math.PI * (jd - 2451545)) / 27.322 + Math.PI) % (2 * Math.PI)) - Math.PI;
  return positionAtEccentricAnomaly(conic, solveKeplerElliptic(meanAnomaly, conic.e));
}

/** Tiny synthetic table: 4 segments of 4 days from J2000, fitted to that ellipse (degree 10). */
export const MOON_TABLE_RANGE = { from: 2451545, to: 2451545 + 16 } as const;

export function makeMoonTable(): ChebyshevFile {
  const degree = 10;
  const segmentDays = 4;
  const n = degree + 1;
  const segments: number[][] = [];
  for (let k = 0; k < 4; k++) {
    const start = MOON_TABLE_RANGE.from + k * segmentDays;
    const coeffs: number[][] = [[], [], []];
    const samples = Array.from({ length: n }, (_, j) => {
      const tau = Math.cos((Math.PI * (j + 0.5)) / n);
      return moonLikePosition(start + ((tau + 1) / 2) * segmentDays);
    });
    for (let axis = 0; axis < 3; axis++) {
      for (let i = 0; i < n; i++) {
        let sum = 0;
        for (let j = 0; j < n; j++) sum += samples[j]![axis]! * Math.cos((Math.PI * i * (j + 0.5)) / n);
        coeffs[axis]!.push(((i === 0 ? 1 : 2) * sum) / n);
      }
    }
    segments.push(coeffs.flat());
  }
  return {
    schemaVersion: 1, bodyId: 'moon', centreId: 'earth', frame: 'ecliptic-j2000', unit: 'km',
    sourceId: 'jpl-horizons', startJdTdb: MOON_TABLE_RANGE.from, segmentDays, degree, segments,
  };
}

/** Synthetic Io-like segments. A different radius per segment exposes boundary selection in tests. */
export function makeEllipseTable(count = 1): EllipseSegmentsFile {
  return {
    schemaVersion: 1, kind: 'ellipse-segments', bodyId: 'io', centreId: 'jupiter',
    frame: 'ecliptic-j2000', unit: 'km', sourceId: 'jpl-horizons', startJdTdb: 0, segmentDays: 32,
    segments: Array.from({ length: count }, (_, k) => [421700 + 100 * k, 0, 0, 0, 0, 0, 0, 0, 203.4889538, 0]),
  };
}

export function makeMoon(): Body & { orbit: SatelliteOrbit } {
  return {
    id: 'moon', name: 'Moon', category: 'moon', parentId: 'earth', regionId: 'solar-system', naifId: 301,
    facts: {
      orbitalPeriodDays: { value: 27.321661, sourceId: 'jpl-horizons' },
      meanDistanceFromParentKm: { value: 384400, sourceId: 'jpl-horizons' },
      lengthOfDayHours: { value: 708.7, sourceId: 'jpl-horizons' },
    },
    orbit: {
      type: 'satellite',
      table: {
        kind: 'chebyshev',
        file: 'solar-system/ephemeris/moon.json', sourceId: 'jpl-horizons',
        validFromJdTdb: MOON_TABLE_RANGE.from, validToJdTdb: MOON_TABLE_RANGE.to,
        horizonsCheck: { sampleCount: 6, maxAngularErrorArcsec: 0.1, maxDistanceErrorKm: 0.5, sourceId: 'jpl-horizons' },
      },
      // Test-only value, close to GM_Moon / (GM_Earth + GM_Moon).
      barycentre: { massRatio: { value: 0.01215, sourceId: 'naif-gm-de440' } },
    },
    rotation: null,
    shape: { equatorialRadiusKm: 1737.4, polarRadiusKm: 1737.4, sourceId: 'naif-pck00011' },
    description: null,
    imagery: null,
    render: { shader: 'rocky', atmosphere: null, lommelSeeliger: 1, normalStrength: 1, bandFlow: false },
    display: { color: '#b5b5b5', note: 'illustrative' },
  };
}

/** Synthetic M3 satellite with a table centred on the specified parent. */
export function makeEllipseMoon(id = 'io', parentId = 'jupiter', massRatio = 4.7e-5): Body & { orbit: SatelliteOrbit } {
  const moon = makeMoon();
  return {
    ...moon, id, name: id, parentId,
    orbit: {
      type: 'satellite',
      table: { ...moon.orbit.table, kind: 'ellipse-segments', file: `solar-system/ephemeris/${id}.json`,
        validFromJdTdb: MOON_TABLE_RANGE.from, validToJdTdb: MOON_TABLE_RANGE.from + 32 },
      barycentre: { massRatio: { value: massRatio, sourceId: 'naif-gm-de440' } },
    },
  };
}

export function makeTableBody(): Body & { orbit: TableOrbit } {
  const { kind: _kind, ...table } = makeMoon().orbit.table;
  return {
    ...makeEarth(), id: 'pluto', name: 'Pluto', naifId: 999, category: 'dwarf-planet',
    orbit: {
      type: 'table', represents: 'system-barycentre',
      table: { ...table, file: 'solar-system/ephemeris/pluto.json' },
      osculatingGm: { value: 1.32712440041e11, unit: 'km³/s²', sourceId: 'naif-gm-de440' },
    },
  };
}

// ---- Spacecraft fixture: 200 days on a circle about the Sun, with a 40-day pass of Jupiter in the middle ----

export const PROBE_RANGE = { from: 2451545, to: 2451745 } as const;

function circle(radiusKm: number, periodDays: number, fromJd: number, days: number, points: number): PathPoint[] {
  const n = 2 * Math.PI / periodDays, v = radiusKm * n / 86400;
  return Array.from({ length: points }, (_, i) => {
    const jdTdb = fromJd + days * i / (points - 1), a = n * (jdTdb - fromJd);
    return { jdTdb, positionKm: [radiusKm * Math.cos(a), radiusKm * Math.sin(a), 0] as Vec3, velocityKmS: [-v * Math.sin(a), v * Math.cos(a), 0] as Vec3 };
  });
}

/** The bytes of the probe's path file: 101 points from the Sun, then 201 from Jupiter. */
export const makeProbeFile = (): ArrayBuffer => encodePath([
  ...circle(1.5e8, 365.25, PROBE_RANGE.from, 200, 101), ...circle(4e5, 20, PROBE_RANGE.from + 80, 40, 201),
]);

/** `loaded` false gives the body as the catalogue file has it, before its path arrives. */
export function makeProbe(loaded = true): Body & { orbit: TrajectoryOrbit } {
  const { from, to } = PROBE_RANGE;
  return {
    id: 'probe', name: 'Probe', category: 'spacecraft', parentId: 'sun', regionId: 'solar-system', naifId: -999,
    facts: {},
    orbit: {
      type: 'trajectory',
      table: { file: 'solar-system/spacecraft/probe.bin', sha256: '0'.repeat(64), sourceId: 'jpl-horizons', validFromJdTdb: from, validToJdTdb: to, check: { sampleCount: 10, maxDistanceErrorKm: 100, maxPlanetErrorKm: 1 } },
      arcs: [
        { centreId: 'sun', first: 0, count: 101, fromJdTdb: from, toJdTdb: to, fadeInDays: 0, fadeOutDays: 0 },
        { centreId: 'jupiter', first: 101, count: 201, fromJdTdb: from + 80, toJdTdb: from + 120, fadeInDays: 10, fadeOutDays: 10 },
      ],
      predictedFromJdTdb: from + 150,
      ...(loaded ? { path: decodePath(makeProbeFile(), 302) } : {}),
    },
    rotation: null,
    shape: { equatorialRadiusKm: 0.01, polarRadiusKm: 0.01, nominal: true, sourceId: 'jpl-horizons' },
    description: { text: 'A made-up spacecraft for the tests.', sourceId: 'jpl-horizons' },
    imagery: null,
    mission: {
      launchDate: '2000-01-01', endDate: null, notes: [],
      moments: [
        { id: 'launch', label: 'Launch', jdTdb: from, bodyId: 'earth', sourceId: 'jpl-horizons' },
        { id: 'jupiter', label: 'Closest to Jupiter', jdTdb: from + 100, bodyId: 'jupiter', sourceId: 'jpl-horizons' },
      ],
    },
    render: { shader: 'rocky', atmosphere: null, lommelSeeliger: 0, normalStrength: 0, bandFlow: false },
    display: { color: '#ffb454', note: 'illustrative' },
  };
}
