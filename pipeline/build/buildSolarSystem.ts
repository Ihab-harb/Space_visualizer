import { buildSmallBodies, type SmallBodyReport } from './smallBodies';
import type { FactKey } from '../../src/core/catalog/facts';
import type { ExhibitIndex } from '../../src/core/exhibit/schema';
import type { ApproxTable, Body, BodiesFile, ChebyshevFile, EphemerisTable, HorizonsCheck, ImageryFile, MeanElements, SatelliteOrbit, PlanetApproxOrbit, Region, Render, RegionsFile, SourcedValue, SourcesFile } from '../../src/core/catalog/schema';
import { chebyshevRange } from '../../src/core/ephemeris/chebyshev';
import { meanElementsGeocentricKm } from '../../src/core/ephemeris/meanElements';
import { planetApproxState, selectTable } from '../../src/core/ephemeris/planetApprox';
import { systemState } from '../../src/core/ephemeris/system';
import { tableRange } from '../../src/core/ephemeris/tables';
import { ARCSEC } from '../../src/core/math/angles';
import { angleBetween, length, sub as vsub, type Vec3 } from '../../src/core/math/vec3';
import { calendarToJd } from '../../src/core/time/julian';
import { horizonsCheckFrom, measureTable, type EphemerisCheck } from '../lib/tableCheck';
import type { FetchedText } from '../lib/fetchCached';
import type { HorizonsMoonCheck, HorizonsReference } from '../sources/horizons';
import { parseApproxPos, type ApproxPosData, type ApproxRow } from '../sources/jplApproxPos';
import { parseMoonMeanElements } from '../sources/jplSatElem';
import { parseGmKernel, systemMassRatio } from '../sources/naifGm';
import { parsePckAssignments, radiiFor, rotationModelFor } from '../sources/naifPck';
import { DESCRIPTION_PAGES, parseMetaDescription } from '../sources/nasaScience';
import { parsePlanetFactSheet, parseSunFactSheet, parseSunNumber, planetFact, sunFact, type PlanetFactSheet } from '../sources/nssdcFactSheet';
import { parseMoonFactSheet } from '../sources/nssdcMoonSheet';
import { parseMarsSatellites, parseSatelliteSheet, readSatelliteSyncNote, type SatelliteRow } from '../sources/nssdcSatelliteSheet';
import { parseSatellitePhysical, type SatellitePhysical } from '../sources/jplSatPhys';
import { nasaScienceSpec, planetSheetSpec, satelliteSheetSpec, SATELLITE_SHEETS, SOURCE_SPECS, toSource, type SatelliteSheetId } from '../sources/registry';
import { foldText } from '../../src/core/details/featureId';
import { buildDwarfBodies, type DwarfPages } from './dwarfSpecs';
import { MOON_SPECS, type MoonSpec } from './moonSpecs';

type DescribedBody = keyof typeof DESCRIPTION_PAGES;
type PlanetId = 'mercury' | 'venus' | 'earth' | 'mars' | 'jupiter' | 'saturn' | 'uranus' | 'neptune';

export interface PipelineInputs {
  approxPos: FetchedText;
  planetSheet: FetchedText;
  sunSheet: FetchedText;
  pck: FetchedText;
  gmKernel: FetchedText;
  moonSheet: FetchedText;
  satElemPage: FetchedText;
  /** public/data/solar-system/ephemeris/moon.json */
  moonTable: ChebyshevFile;
  moonCheck: HorizonsMoonCheck;
  /** NSSDCA pages with the satellite tables, and the JPL satellite physical parameters page. */
  satelliteSheets: Record<SatelliteSheetId, FetchedText>;
  satPhysPage: FetchedText;
  /** public/data/solar-system/ephemeris/<id>.json and pipeline/reference/ephemeris-checks/<id>.json for the major moons and small bodies. */
  ephemerisTables: ReadonlyMap<string, EphemerisTable>;
  ephemerisChecks: ReadonlyMap<string, EphemerisCheck>;
  smallBodyReports: ReadonlyMap<string, SmallBodyReport>;
  descriptions: Record<DescribedBody, FetchedText>;
  horizons: HorizonsReference;
  dwarfs: { pages: DwarfPages; plutoCentre: HorizonsReference };
  imagery: ImageryFile;
  exhibit?: ExhibitIndex;
}

export interface PipelineOutput {
  regions: RegionsFile;
  sources: SourcesFile;
  bodies: BodiesFile;
}

interface PlanetSpec {
  id: PlanetId;
  name: string;
  naifId: number;
  column: string;
  approxRow: ApproxRow;
  color: string;
  represents: PlanetApproxOrbit['represents'];
  render: Render;
}

/** Fallback display colours, illustrative only; official imagery (imagery.json) replaces them where a body has a map. */
export const PLANET_SPECS: PlanetSpec[] = [
  { id: 'mercury', name: 'Mercury', naifId: 199, column: 'MERCURY', approxRow: 'Mercury', color: '#9a9894', represents: 'planet', render: { shader: 'rocky', atmosphere: null, lommelSeeliger: 0.85, normalStrength: 1, bandFlow: false } },
  { id: 'venus', name: 'Venus', naifId: 299, column: 'VENUS', approxRow: 'Venus', color: '#e2c48e', represents: 'planet', render: { shader: 'venus', atmosphere: 'venus', lommelSeeliger: 0, normalStrength: 0, bandFlow: false } },
  { id: 'earth', name: 'Earth', naifId: 399, column: 'EARTH', approxRow: 'EM Bary', color: '#4c7bd0', represents: 'earth-moon-barycenter', render: { shader: 'earth', atmosphere: 'earth', lommelSeeliger: 0, normalStrength: 1, bandFlow: false } },
  { id: 'mars', name: 'Mars', naifId: 499, column: 'MARS', approxRow: 'Mars', color: '#c4673d', represents: 'system-barycentre', render: { shader: 'rocky', atmosphere: 'mars', lommelSeeliger: 0.4, normalStrength: 1, bandFlow: false } },
  { id: 'jupiter', name: 'Jupiter', naifId: 599, column: 'JUPITER', approxRow: 'Jupiter', color: '#d6b48a', represents: 'system-barycentre', render: { shader: 'giant', atmosphere: null, lommelSeeliger: 0, normalStrength: 0, bandFlow: true } },
  { id: 'saturn', name: 'Saturn', naifId: 699, column: 'SATURN', approxRow: 'Saturn', color: '#e5d09c', represents: 'system-barycentre', render: { shader: 'giant', atmosphere: null, lommelSeeliger: 0, normalStrength: 0, bandFlow: true } },
  { id: 'uranus', name: 'Uranus', naifId: 799, column: 'URANUS', approxRow: 'Uranus', color: '#a3dbe2', represents: 'planet', render: { shader: 'giant', atmosphere: null, lommelSeeliger: 0, normalStrength: 0, bandFlow: true } },
  { id: 'neptune', name: 'Neptune', naifId: 899, column: 'NEPTUNE', approxRow: 'Neptune', color: '#4b70d8', represents: 'system-barycentre', render: { shader: 'giant', atmosphere: null, lommelSeeliger: 0, normalStrength: 0, bandFlow: true } },
];

export const SOLAR_SYSTEM_REGION: Region = {
  id: 'solar-system',
  name: 'Solar System',
  parentId: null,
  frame: 'heliocentric-ecliptic-j2000',
  unit: 'km',
  originInParentKm: [0, 0, 0],
  activeRangeKm: [0, 1e13],
  dataManifest: 'solar-system/bodies.json',
};

const midnight = (year: number, month: number, day: number) => calendarToJd({ year, month, day, hour: 0, minute: 0, second: 0 });
const TABLE1_RANGE: [number, number] = [midnight(1800, 1, 1), midnight(2051, 1, 1)];
const TABLE2_RANGE: [number, number] = [midnight(-2999, 1, 1), midnight(3001, 1, 1)];

const PLANET_FACT_ROWS: Array<{ key: FactKey; row: string; scale?: number; note?: string }> = [
  { key: 'massKg', row: 'Mass', scale: 1e24 },
  { key: 'equatorialDiameterKm', row: 'Diameter' },
  { key: 'densityKgM3', row: 'Density' },
  { key: 'surfaceGravityMS2', row: 'Gravity' },
  { key: 'escapeVelocityKmS', row: 'Escape Velocity' },
  { key: 'siderealRotationHours', row: 'Rotation Period', note: 'Negative values indicate retrograde rotation (NSSDCA convention).' },
  { key: 'lengthOfDayHours', row: 'Length of Day' },
  { key: 'meanDistanceFromSunKm', row: 'Distance from Sun', scale: 1e6 },
  { key: 'perihelionKm', row: 'Perihelion', scale: 1e6 },
  { key: 'aphelionKm', row: 'Aphelion', scale: 1e6 },
  { key: 'orbitalPeriodDays', row: 'Orbital Period' },
  { key: 'meanOrbitalVelocityKmS', row: 'Orbital Velocity' },
  { key: 'orbitalInclinationDeg', row: 'Orbital Inclination' },
  { key: 'orbitalEccentricity', row: 'Orbital Eccentricity' },
  { key: 'obliquityDeg', row: 'Obliquity to Orbit' },
  { key: 'meanTemperatureC', row: 'Mean Temperature' },
  { key: 'surfacePressureBar', row: 'Surface Pressure' },
  { key: 'moonCount', row: 'Number of Moons' },
  { key: 'hasRingSystem', row: 'Ring System?' },
  { key: 'hasGlobalMagneticField', row: 'Global Magnetic Field?' },
];

const MOON_SHEET_ROWS: Array<{ key: FactKey; row: string; note?: string }> = [
  { key: 'massKg', row: 'Mass' },
  { key: 'meanRadiusKm', row: 'Volumetric mean radius' },
  { key: 'densityKgM3', row: 'Mean density' },
  { key: 'surfaceGravityMS2', row: 'Surface gravity' },
  { key: 'escapeVelocityKmS', row: 'Escape velocity' },
  { key: 'meanDistanceFromParentKm', row: 'Semimajor axis' },
  { key: 'periapsisKm', row: 'Perigee', note: 'Mean perigee (NSSDCA).' },
  { key: 'apoapsisKm', row: 'Apogee', note: 'Mean apogee (NSSDCA).' },
  { key: 'orbitalPeriodDays', row: 'Revolution period', note: 'About Earth.' },
  { key: 'synodicPeriodDays', row: 'Synodic period' },
  { key: 'meanOrbitalVelocityKmS', row: 'Mean orbital velocity', note: 'About Earth.' },
  { key: 'orbitalInclinationDeg', row: 'Inclination to ecliptic', note: 'About Earth.' },
  { key: 'orbitalEccentricity', row: 'Orbit eccentricity', note: 'About Earth.' },
  { key: 'siderealRotationHours', row: 'Sidereal rotation period' },
  { key: 'obliquityDeg', row: 'Obliquity to orbit' },
];

/** From the Planetary Fact Sheet MOON column. Its orbit cells are starred (about Earth), so none are read. */
const MOON_PLANETARY_ROWS: Array<{ key: FactKey; row: string }> = [
  { key: 'equatorialDiameterKm', row: 'Diameter' },
  { key: 'lengthOfDayHours', row: 'Length of Day' },
  { key: 'meanTemperatureC', row: 'Mean Temperature' },
  { key: 'surfacePressureBar', row: 'Surface Pressure' },
  { key: 'moonCount', row: 'Number of Moons' },
  { key: 'hasRingSystem', row: 'Ring System?' },
  { key: 'hasGlobalMagneticField', row: 'Global Magnetic Field?' },
];

function moonFacts(planetSheet: PlanetFactSheet, moonSheet: Map<string, number>): Body['facts'] {
  const facts: Body['facts'] = {};
  const sheetId = planetSheetSpec('moon', 'Moon').id;
  for (const { key, row, note } of MOON_SHEET_ROWS) {
    const v = moonSheet.get(row);
    if (v === undefined) throw new Error(`Moon fact sheet row "${row}" not found`);
    facts[key] = { value: v, sourceId: sheetId, ...(note ? { note } : {}) };
  }
  for (const { key, row } of MOON_PLANETARY_ROWS) {
    const cell = planetFact(planetSheet, row, 'MOON');
    if (cell !== undefined) facts[key] = { value: cell, sourceId: SOURCE_SPECS.nssdcaPlanets.id };
  }
  return facts;
}

function planetFacts(sheet: PlanetFactSheet, spec: PlanetSpec, approx: ApproxPosData): Body['facts'] {
  const facts: Body['facts'] = {};
  for (const { key, row, scale, note } of PLANET_FACT_ROWS) {
    const cell = planetFact(sheet, row, spec.column);
    if (cell === undefined) continue; // "Unknown" in the source: omit rather than invent
    const value = typeof cell === 'number' && scale ? cell * scale : cell;
    facts[key] = { value, sourceId: SOURCE_SPECS.nssdcaPlanets.id, ...(note ? { note } : {}) };
  }
  facts.semiMajorAxisAu = {
    value: approx.table1[spec.approxRow].elements.a,
    note: 'J2000 value from JPL Table 1 (1800–2050) elements.',
    sourceId: SOURCE_SPECS.jplApproxPos.id,
  };
  return facts;
}

function sunFacts(sheet: Map<string, string>): Body['facts'] {
  const id = SOURCE_SPECS.nssdcaSun.id;
  const num = (label: string, scale = 1, note?: string): SourcedValue => ({
    value: parseSunNumber(sunFact(sheet, label)) * scale,
    sourceId: id,
    ...(note ? { note } : {}),
  });
  return {
    massKg: num('Mass (', 1e24),
    meanRadiusKm: num('Volumetric mean radius'),
    densityKgM3: num('Mean density'),
    surfaceGravityMS2: num('Surface gravity', 1, 'At the equator.'),
    escapeVelocityKmS: num('Escape velocity'),
    absoluteMagnitude: num('Absolute magnitude'),
    luminosityW: num('Luminosity', 1e24),
    spectralType: { value: sunFact(sheet, 'Spectral type'), sourceId: id },
    siderealRotationHours: num('Sidereal rotation period', 1, "Adopted period at 16° latitude; the Sun's rotation rate varies with latitude."),
    obliquityDeg: num('Obliquity to ecliptic', 1, "Tilt of the Sun's equator relative to the ecliptic."),
  };
}

function approxOrbit(approx: ApproxPosData, spec: PlanetSpec): PlanetApproxOrbit {
  const row = spec.approxRow;
  const extra = approx.table2b[row];
  const table1: ApproxTable = {
    id: '1800-2050',
    validFromJdTdb: TABLE1_RANGE[0],
    validToJdTdb: TABLE1_RANGE[1],
    elements: approx.table1[row].elements,
    ratesPerCentury: approx.table1[row].rates,
    nominalError: approx.nominalErrors[row].table1,
  };
  const table2: ApproxTable = {
    id: '3000BC-3000AD',
    validFromJdTdb: TABLE2_RANGE[0],
    validToJdTdb: TABLE2_RANGE[1],
    elements: approx.table2a[row].elements,
    ratesPerCentury: approx.table2a[row].rates,
    nominalError: approx.nominalErrors[row].table2,
    ...(extra ? { extraTerms: extra } : {}),
  };
  return { type: 'planet-approx', sourceId: SOURCE_SPECS.jplApproxPos.id, represents: spec.represents, tables: [table1, table2] };
}

/** Attach the maximum error against the committed Horizons reference to each table. */
function withHorizonsCheck(orbit: PlanetApproxOrbit, bodyId: string, horizons: HorizonsReference): PlanetApproxOrbit {
  const samples = horizons.samples.filter((s) => s.body === bodyId);
  const tables = orbit.tables.map((table, index) => {
    let count = 0;
    let maxAngle = 0;
    let maxDistance = 0;
    for (const sample of samples) {
      const selected = selectTable(orbit.tables, sample.jdTdb);
      if (selected.index !== index || !selected.inValidRange) continue;
      const p = planetApproxState(orbit, sample.jdTdb).positionKm;
      const ref = sample.positionKm as unknown as Vec3;
      count += 1;
      maxAngle = Math.max(maxAngle, angleBetween(p, ref) / ARCSEC);
      maxDistance = Math.max(maxDistance, Math.abs(length(p) - length(ref)));
    }
    if (count === 0) return table;
    return {
      ...table,
      horizonsCheck: {
        sampleCount: count,
        maxAngularErrorArcsec: Math.round(maxAngle * 10) / 10,
        maxDistanceErrorKm: Math.round(maxDistance),
        sourceId: SOURCE_SPECS.jplHorizons.id,
      },
    };
  });
  return { ...orbit, tables };
}

export const MOON_TABLE_FILE = 'solar-system/ephemeris/moon.json';

const GM_EARTH_ID = 399;
const GM_MOON_ID = 301;
const HELD_OUT_KM_TOLERANCE = 1e-6;
const HELD_OUT_ARCSEC_TOLERANCE = 1e-4;

/** Fail unless the committed table reproduces its held-out summary on the committed held-out subset. */
function checkHeldOutAgainstTable(table: ChebyshevFile, check: HorizonsMoonCheck): void {
  const measured = measureTable(table, check.heldOut);
  if (!measured.sampleCount) throw new Error('Moon held-out check: no samples fall inside the committed table');
  const { maxDistanceErrorKm: maxKm, maxAngularErrorArcsec: maxArcsec } = measured;
  const { maxDistanceErrorKm, maxAngularErrorArcsec } = check.heldOutSummary;
  if (maxKm > maxDistanceErrorKm + HELD_OUT_KM_TOLERANCE || maxArcsec > maxAngularErrorArcsec + HELD_OUT_ARCSEC_TOLERANCE) {
    throw new Error(
      `Moon table does not match its held-out summary: recomputed max ${maxKm} km / ${maxArcsec} arcsec on the held-out subset, summary says ${maxDistanceErrorKm} km / ${maxAngularErrorArcsec} arcsec`,
    );
  }
}

/** Mean-elements error against the Horizons Moon positions that fall outside the table (1800-2050) but inside the elements' range. */
function meanElementsCheck(m: MeanElements, check: HorizonsMoonCheck): HorizonsCheck | undefined {
  let count = 0;
  let maxAngle = 0;
  let maxDistance = 0;
  for (const ref of check.referenceDates) {
    if (ref.jdTdb >= TABLE1_RANGE[0] && ref.jdTdb < TABLE1_RANGE[1]) continue;
    if (ref.jdTdb < m.validFromJdTdb || ref.jdTdb > m.validToJdTdb) continue;
    const p = meanElementsGeocentricKm(m, ref.jdTdb);
    count += 1;
    maxAngle = Math.max(maxAngle, angleBetween(p, ref.positionKm) / ARCSEC);
    maxDistance = Math.max(maxDistance, length(vsub(p, ref.positionKm)));
  }
  if (count === 0) return undefined;
  return { sampleCount: count, maxAngularErrorArcsec: Math.round(maxAngle * 10) / 10, maxDistanceErrorKm: Math.round(maxDistance), sourceId: SOURCE_SPECS.jplHorizons.id };
}

function moonOrbit(inputs: PipelineInputs, gm: Map<number, number>): SatelliteOrbit {
  const gmEarth = gm.get(GM_EARTH_ID);
  const gmMoon = gm.get(GM_MOON_ID);
  if (gmEarth === undefined || gmMoon === undefined) throw new Error('GM kernel: BODY399_GM or BODY301_GM missing');
  checkHeldOutAgainstTable(inputs.moonTable, inputs.moonCheck);
  const row = parseMoonMeanElements(inputs.satElemPage.text);
  if (row.epoch !== '2000-01-01.5') throw new Error(`JPL satellite elements: expected epoch 2000-01-01.5, got ${row.epoch}`);
  if (!row.hasEphemerisWarning) throw new Error('JPL satellite elements: the "not intended for ephemeris computation" warning is no longer on the page');
  const range = chebyshevRange(inputs.moonTable);
  const meanElements: MeanElements = {
    sourceId: SOURCE_SPECS.jplSatElem.id,
    epochJdTdb: 2451545.0, // 2000-01-01.5 TDB
    aKm: row.aKm,
    e: row.e,
    argPeriDeg: row.argPeriDeg,
    meanAnomalyDeg: row.meanAnomalyDeg,
    iDeg: row.iDeg,
    nodeDeg: row.nodeDeg,
    siderealPeriodDays: row.siderealPeriodDays,
    apsisPeriodYears: row.apsisPeriodYears,
    nodePeriodYears: row.nodePeriodYears,
    validFromJdTdb: TABLE2_RANGE[0],
    validToJdTdb: TABLE2_RANGE[1],
    note: 'JPL warns these mean elements are "not intended for ephemeris computation"; they are used only outside 1800–2050.',
  };
  const horizonsCheck = meanElementsCheck(meanElements, inputs.moonCheck);
  return {
    type: 'satellite',
    table: {
      kind: 'chebyshev',
      file: MOON_TABLE_FILE,
      sourceId: inputs.moonTable.sourceId,
      validFromJdTdb: range.fromJdTdb,
      validToJdTdb: range.toJdTdb,
      horizonsCheck: { ...inputs.moonCheck.heldOutSummary, sourceId: SOURCE_SPECS.jplHorizons.id },
    },
    meanElements: horizonsCheck ? { ...meanElements, horizonsCheck } : meanElements,
    barycentre: {
      massRatio: {
        value: gmMoon / (gmEarth + gmMoon),
        sourceId: SOURCE_SPECS.naifGm.id,
        note: "Moon's share of the Earth–Moon mass (DE440 GM values).",
      },
    },
  };
}

const SATELLITE_SHEET_TITLES: Record<SatelliteSheetId, string> = { mars: 'Mars', jupiter: 'Jovian', saturn: 'Saturnian', neptune: 'Neptunian' };

interface MoonContext {
  gm: ReadonlyMap<number, number>;
  pck: Map<string, number[]>;
  sheets: Record<SatelliteSheetId, Map<string, SatelliteRow>>;
  syncNote: string;
  phys: ReadonlyMap<number, SatellitePhysical>;
  description: (id: string) => NonNullable<Body['description']>;
}

/** A major moon: facts from its NSSDCA satellite row and the JPL physical parameters, and its orbit on the committed Horizons table. */
export function majorMoon(spec: MoonSpec, inputs: PipelineInputs, ctx: MoonContext): Body {
  const row = ctx.sheets[spec.sheet].get(foldText(spec.sheetRow));
  if (!row) throw new Error(`${spec.id}: no row "${spec.sheetRow}" on the ${spec.sheet} satellite sheet`);
  const phys = ctx.phys.get(spec.naifId);
  if (!phys) throw new Error(`${spec.id}: NAIF ${spec.naifId} not found in the JPL satellite physical parameters`);
  const table = inputs.ephemerisTables.get(spec.id);
  const check = inputs.ephemerisChecks.get(spec.id);
  if (!table) throw new Error(`${spec.id}: no committed ephemeris table`);
  if (!check) throw new Error(`${spec.id}: no ephemeris check file`);
  const sheetId = satelliteSheetSpec(spec.sheet, SATELLITE_SHEET_TITLES[spec.sheet]).id;
  const fact = (value: number | string | null, extra: { note?: string } = {}): SourcedValue | undefined =>
    value === null ? undefined : { value, sourceId: sheetId, ...extra };

  const facts: Body['facts'] = {};
  const set = (key: FactKey, value: SourcedValue | undefined) => { if (value) facts[key] = value; };
  set('massKg', fact(row.massKg));
  set('densityKgM3', fact(row.densityKgM3));
  set('geometricAlbedo', fact(row.albedo));
  set('meanDistanceFromParentKm', fact(row.semiMajorAxisKm));
  set('orbitalPeriodDays', fact(row.orbitalPeriodDays, row.retrograde ? { note: 'Retrograde.' } : {}));
  set('orbitalInclinationDeg', fact(row.inclinationDeg));
  set('orbitalEccentricity', fact(row.eccentricity));
  if (row.rotation?.kind === 'synchronous') set('siderealRotationHours', fact('Synchronous', { note: ctx.syncNote }));
  else if (row.rotation) set('siderealRotationHours', fact(Number((row.rotation.days * 24).toPrecision(12))));
  facts.meanRadiusKm = {
    value: phys.meanRadiusKm.value,
    sourceId: SOURCE_SPECS.jplSatPhys.id,
    ...(phys.meanRadiusKm.sigma !== null ? { uncertainty: phys.meanRadiusKm.sigma } : {}),
  };

  const range = tableRange(table);
  const parent = PLANET_SPECS.find((p) => p.id === spec.parentId)!;
  const radii = radiiFor(ctx.pck, spec.naifId);
  const pckRadii = ctx.pck.get(`BODY${spec.naifId}_RADII`)!;
  return {
    id: spec.id,
    name: spec.name,
    category: 'moon',
    parentId: spec.parentId,
    regionId: SOLAR_SYSTEM_REGION.id,
    naifId: spec.naifId,
    facts,
    orbit: {
      type: 'satellite',
      table: {
        kind: table.kind ?? 'chebyshev',
        file: `solar-system/ephemeris/${spec.id}.json`,
        sourceId: table.sourceId,
        validFromJdTdb: range.fromJdTdb,
        validToJdTdb: range.toJdTdb,
        horizonsCheck: horizonsCheckFrom(check, SOURCE_SPECS.jplHorizons.id),
      },
      meanElements: null,
      barycentre: {
        massRatio: {
          value: systemMassRatio(ctx.gm, spec.naifId, spec.systemNaifId),
          sourceId: SOURCE_SPECS.naifGm.id,
          note: `${spec.name}'s share of the ${parent.name} system mass (DE440 GM values).`,
        },
      },
    },
    rotation: { sourceId: SOURCE_SPECS.naifPck.id, ...rotationModelFor(ctx.pck, spec.naifId) },
    shape: {
      ...radii,
      ...(pckRadii[0] !== pckRadii[1] ? { triaxialRadiiKm: [pckRadii[0]!, pckRadii[1]!, pckRadii[2]!] as [number, number, number] } : {}),
      sourceId: SOURCE_SPECS.naifPck.id,
    },
    description: ctx.description(spec.id),
    imagery: inputs.imagery.bodies[spec.id] ?? null,
    render: spec.render,
    display: { color: spec.color, note: 'illustrative' },
  };
}

/**
 * A planet drawn off its barycentre: the composed centre (barycentre minus the moons' shares) against the Horizons
 * body centre, over the samples inside Table 1. Distance is the 3-D separation; the angle is seen from the Sun.
 */
export function centreCheck(
  bodies: readonly Body[],
  tables: ReadonlyMap<string, EphemerisTable>,
  horizons: HorizonsReference,
  bodyId: string,
  sampleBody: string,
): HorizonsCheck {
  let count = 0;
  let maxAngle = 0;
  let maxDistance = 0;
  for (const sample of horizons.samples.filter((s) => s.body === sampleBody)) {
    if (sample.jdTdb < TABLE1_RANGE[0] || sample.jdTdb >= TABLE1_RANGE[1]) continue;
    const p = systemState(bodies, tables, sample.jdTdb).get(bodyId)!.positionKm;
    const ref = sample.positionKm as unknown as Vec3;
    count += 1;
    maxAngle = Math.max(maxAngle, angleBetween(p, ref) / ARCSEC);
    maxDistance = Math.max(maxDistance, length(vsub(p, ref)));
  }
  if (count === 0) throw new Error(`No Horizons ${sampleBody} samples inside 1800–2050`);
  // Rounding to tenths of an arcsecond would erase the measured error of the Pluto table.
  const precise = bodies.find(b => b.id === bodyId)?.orbit.type === 'table';
  return {
    sampleCount: count, sourceId: SOURCE_SPECS.jplHorizons.id,
    maxAngularErrorArcsec: precise ? maxAngle : Math.round(maxAngle * 10) / 10,
    maxDistanceErrorKm: precise ? maxDistance : Math.round(maxDistance),
  };
}

export function buildSolarSystem(inputs: PipelineInputs, generatedAt: string): PipelineOutput {
  const approx = parseApproxPos(inputs.approxPos.text);
  const planetSheet = parsePlanetFactSheet(inputs.planetSheet.text);
  const sunSheet = parseSunFactSheet(inputs.sunSheet.text);
  const pck = parsePckAssignments(inputs.pck.text);
  const moonSheet = parseMoonFactSheet(inputs.moonSheet.text);
  const gm = parseGmKernel(inputs.gmKernel.text);
  const small = buildSmallBodies(inputs.smallBodyReports, inputs.ephemerisTables, gm);
  const pckId = SOURCE_SPECS.naifPck.id;
  const description = (id: string) => {
    const page = inputs.descriptions[id as DescribedBody];
    if (!page) throw new Error(`No NASA Science page fetched for "${id}"`);
    return { text: parseMetaDescription(page.text), sourceId: `nasa-science-${id}` };
  };
  const sheetIds = Object.keys(SATELLITE_SHEETS) as SatelliteSheetId[];
  const sheets = Object.fromEntries(sheetIds.map((id) =>
    [id, id === 'mars' ? parseMarsSatellites(inputs.satelliteSheets.mars.text) : parseSatelliteSheet(inputs.satelliteSheets[id].text)])) as Record<SatelliteSheetId, Map<string, SatelliteRow>>;
  const phys = parseSatellitePhysical(inputs.satPhysPage.text);
  // The footnote is read from the page it is cited to, so a page that drops it fails the build.
  const syncNote = readSatelliteSyncNote(inputs.satelliteSheets.neptune.text);
  for (const id of ['jupiter', 'saturn'] as const) readSatelliteSyncNote(inputs.satelliteSheets[id].text);

  const sun: Body = {
    id: 'sun',
    name: 'Sun',
    category: 'star',
    parentId: null,
    regionId: SOLAR_SYSTEM_REGION.id,
    naifId: 10,
    facts: sunFacts(sunSheet),
    orbit: { type: 'fixed', positionKm: [0, 0, 0], note: 'The Sun is the origin of the heliocentric frame used for all positions.' },
    rotation: { sourceId: pckId, ...rotationModelFor(pck, 10) },
    shape: { ...radiiFor(pck, 10), sourceId: pckId },
    description: description('sun'),
    imagery: inputs.imagery.bodies.sun ?? null,
    render: { shader: 'sun', atmosphere: null, lommelSeeliger: 0, normalStrength: 0, bandFlow: false },
    display: { color: '#ffd27a', note: 'illustrative' },
  };

  const planets: Body[] = PLANET_SPECS.map((spec) => ({
    id: spec.id,
    name: spec.name,
    category: 'planet',
    parentId: 'sun',
    regionId: SOLAR_SYSTEM_REGION.id,
    naifId: spec.naifId,
    facts: planetFacts(planetSheet, spec, approx),
    orbit: withHorizonsCheck(approxOrbit(approx, spec), spec.id, inputs.horizons),
    rotation: { sourceId: pckId, ...rotationModelFor(pck, spec.naifId) },
    shape: { ...radiiFor(pck, spec.naifId), sourceId: pckId },
    description: description(spec.id),
    imagery: inputs.imagery.bodies[spec.id] ?? null,
    render: spec.render,
    display: { color: spec.color, note: 'illustrative' },
  }));

  const moon: Body = {
    id: 'moon',
    name: 'Moon',
    category: 'moon',
    parentId: 'earth',
    regionId: SOLAR_SYSTEM_REGION.id,
    naifId: 301,
    facts: moonFacts(planetSheet, moonSheet),
    orbit: moonOrbit(inputs, gm),
    rotation: { sourceId: pckId, ...rotationModelFor(pck, 301) },
    shape: { ...radiiFor(pck, 301), sourceId: pckId },
    description: description('moon'),
    imagery: inputs.imagery.bodies.moon ?? null,
    // Tuned in M2b.2 Task 10: pure Lommel-Seeliger gives the evenly bright full Moon.
    render: { shader: 'rocky', atmosphere: null, lommelSeeliger: 1, normalStrength: 1, bandFlow: false },
    display: { color: '#c9c5bd', note: 'illustrative' },
  };

  const moons = MOON_SPECS.map((spec) => majorMoon(spec, inputs, { gm, pck, sheets, syncNote, phys, description }));

  const dwarfs = buildDwarfBodies({
    pages: inputs.dwarfs.pages, pck, gm, tables: inputs.ephemerisTables, checks: inputs.ephemerisChecks, imagery: inputs.imagery,
  });
  const pluto = dwarfs.bodies.find(b => b.id === 'pluto');
  if (pluto?.orbit.type !== 'table') throw new Error('Expected Pluto table for the centre check');
  pluto.orbit.centreCheck = centreCheck(dwarfs.bodies, inputs.ephemerisTables, inputs.dwarfs.plutoCentre, 'pluto', 'pluto-centre');

  // A planet drawn at its own centre (barycentre minus its moons' shares) is measured on the composed system.
  const tables = new Map<string, EphemerisTable>([['moon', inputs.moonTable], ...inputs.ephemerisTables]);
  for (const planet of planets) {
    const orbit = planet.orbit;
    if (orbit.type !== 'planet-approx' || orbit.represents === 'planet') continue;
    planet.orbit = { ...orbit, centreCheck: centreCheck([sun, ...planets, moon, ...moons], tables, inputs.horizons, planet.id, `${planet.id}-centre`) };
  }

  const sources = [
    toSource(SOURCE_SPECS.naifGm, inputs.gmKernel.retrievedAt),
    toSource(SOURCE_SPECS.jplSatElem, inputs.satElemPage.retrievedAt),
    toSource(planetSheetSpec('moon', 'Moon'), inputs.moonSheet.retrievedAt),
    toSource(nasaScienceSpec('moon', 'The Moon', DESCRIPTION_PAGES.moon), inputs.descriptions.moon.retrievedAt),

    toSource(SOURCE_SPECS.jplApproxPos, inputs.approxPos.retrievedAt),
    toSource(SOURCE_SPECS.jplHorizons, inputs.horizons.retrievedAt),
    toSource(SOURCE_SPECS.nssdcaPlanets, inputs.planetSheet.retrievedAt),
    toSource(SOURCE_SPECS.nssdcaSun, inputs.sunSheet.retrievedAt),
    toSource(SOURCE_SPECS.naifPck, inputs.pck.retrievedAt),
    toSource(SOURCE_SPECS.jplSatPhys, inputs.satPhysPage.retrievedAt),
    ...sheetIds.map((id) => toSource(satelliteSheetSpec(id, SATELLITE_SHEET_TITLES[id]), inputs.satelliteSheets[id].retrievedAt)),
    ...dwarfs.sources,
    ...small.sources,
    ...MOON_SPECS.map((spec) => toSource(nasaScienceSpec(spec.id, spec.name, DESCRIPTION_PAGES[spec.id as DescribedBody]), inputs.descriptions[spec.id as DescribedBody].retrievedAt)),
    toSource(nasaScienceSpec('sun', 'The Sun', DESCRIPTION_PAGES.sun), inputs.descriptions.sun.retrievedAt),
    ...PLANET_SPECS.map((spec) =>
      toSource(nasaScienceSpec(spec.id, spec.id === 'earth' ? 'Earth Facts' : spec.name, DESCRIPTION_PAGES[spec.id]), inputs.descriptions[spec.id].retrievedAt),
    ),
  ];

  for (const s of [...inputs.imagery.sources, ...inputs.exhibit?.sources ?? []]) {
    if (!sources.some((x) => x.id === s.id)) sources.push(s);
  }
  const bodies = [sun, ...planets, moon, ...moons, ...dwarfs.bodies, ...small.bodies];
  if (inputs.exhibit) {
    for (const body of bodies) {
      const ref = inputs.exhibit.bodies[body.id];
      if (ref) body.exhibit = ref;
    }
    for (const id of Object.keys(inputs.exhibit.bodies)) {
      if (!bodies.some(body => body.id === id)) throw Error(`Exhibit index contains unknown body "${id}"`);
    }
  }

  return {
    regions: { schemaVersion: 1, regions: [SOLAR_SYSTEM_REGION] },
    sources: { schemaVersion: 1, sources },
    bodies: { schemaVersion: 1, regionId: SOLAR_SYSTEM_REGION.id, generatedAt, bodies },
  };
}
