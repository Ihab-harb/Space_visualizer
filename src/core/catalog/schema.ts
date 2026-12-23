import { z } from 'zod';
import type { FlightPath } from '../spacecraft/path';
import { FACT_KEYS } from './facts';

const Vec3Schema = z.tuple([z.number(), z.number(), z.number()]);
const Poly3Schema = z.tuple([z.number(), z.number(), z.number()]);
const SourceIdSchema = z.string().min(1);
const finite = (n: number) => Number.isFinite(n);

export const SourceSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  title: z.string().min(1),
  publisher: z.string().min(1),
  url: z.url(),
  retrievedAt: z.iso.date(),
  license: z.string().min(1),
});

export const SourcedValueSchema = z
  .object({
    value: z.union([z.number(), z.string().min(1), z.boolean()]),
    unit: z.string().optional(),
    uncertainty: z.number().nonnegative().optional(),
    conversionSourceId: SourceIdSchema.optional(),
    note: z.string().min(1).optional(),
    sourceId: SourceIdSchema,
  })
  .refine((v) => typeof v.value !== 'number' || finite(v.value), { message: 'value must be a finite number' });

const KeplerSetSchema = z.object({
  a: z.number(),
  e: z.number(),
  I: z.number(),
  L: z.number(),
  varpi: z.number(),
  Omega: z.number(),
});

const ErrorFigureSchema = z.object({
  longitudeArcsec: z.number().nonnegative(),
  latitudeArcsec: z.number().nonnegative(),
  distanceKm: z.number().nonnegative(),
});

export const HorizonsCheckSchema = z.object({
  sampleCount: z.number().int().positive(),
  maxAngularErrorArcsec: z.number().nonnegative(),
  maxDistanceErrorKm: z.number().nonnegative(),
  sourceId: SourceIdSchema,
});

export const ApproxTableSchema = z
  .object({
    id: z.enum(['1800-2050', '3000BC-3000AD']),
    validFromJdTdb: z.number(),
    validToJdTdb: z.number(),
    elements: KeplerSetSchema,
    ratesPerCentury: KeplerSetSchema,
    extraTerms: z.object({ b: z.number(), c: z.number(), s: z.number(), f: z.number() }).optional(),
    nominalError: ErrorFigureSchema,
    horizonsCheck: HorizonsCheckSchema.optional(),
  })
  .refine((t) => t.validFromJdTdb < t.validToJdTdb, { message: 'validFromJdTdb must precede validToJdTdb' })
  .refine((t) => t.elements.a > 0 && t.elements.e >= 0 && t.elements.e < 1, { message: 'elements out of range (need a > 0, 0 <= e < 1)' });

export const PlanetApproxOrbitSchema = z.object({
  type: z.literal('planet-approx'),
  sourceId: SourceIdSchema,
  represents: z.enum(['planet', 'earth-moon-barycenter', 'system-barycentre']),
  tables: z.array(ApproxTableSchema).min(1),
  /** A planet drawn off its barycentre: the composed centre checked against the Horizons body centre. */
  centreCheck: HorizonsCheckSchema.optional(),
});

const OrbitTableRefSchema = z.object({
  /** Path under data/, e.g. 'solar-system/ephemeris/moon.json'. */
  file: z.string().min(1),
  sourceId: SourceIdSchema,
  validFromJdTdb: z.number(),
  validToJdTdb: z.number(),
  horizonsCheck: HorizonsCheckSchema,
});

export const SatelliteOrbitSchema = z.object({
  type: z.literal('satellite'),
  table: OrbitTableRefSchema.extend({
    kind: z.enum(['chebyshev', 'ellipse-segments', 'orbital-harmonics']).default('chebyshev'),
  }),
  /** μ = GM_satellite / GM_system, the system its parent's position represents (for Earth, GM_Earth + GM_Moon). */
  barycentre: z
    .object({
      massRatio: SourcedValueSchema.refine((v) => typeof v.value === 'number' && v.value > 0 && v.value < 1, {
        message: 'massRatio must be a number between 0 and 1 (exclusive)',
      }),
    })
    .nullable(),
});

const SolutionIdSchema = z.string().regex(/^(?:\d+|[A-Z]\d+\/\d+)$/);

export const SmallBodyBasisSchema = z.object({
  sourceId: SourceIdSchema,
  solutionId: SolutionIdSchema,
  epochJdTdb: z.number().positive(),
  aAu: z.number().positive(),
  e: z.number().min(0).lt(1),
  iDeg: z.number().min(0).max(180),
  nodeDeg: z.number().min(0).lt(360),
  argPeriDeg: z.number().min(0).lt(360),
  meanAnomalyDeg: z.number(),
  meanMotionDegDay: z.number().positive(),
});
export type SmallBodyBasis = z.infer<typeof SmallBodyBasisSchema>;

export const SmallBodySolutionSchema = z.object({
  sourceId: SourceIdSchema,
  solutionId: SolutionIdSchema,
  conditionCode: z.number().int().min(0).max(9),
  firstObservation: z.iso.date(),
  lastObservation: z.iso.date(),
  arcDays: z.number().int().positive(),
}).refine(v => v.firstObservation <= v.lastObservation, { message: 'Observation dates out of order' });
export type SmallBodySolution = z.infer<typeof SmallBodySolutionSchema>;

export const TableOrbitSchema = z.object({
  type: z.literal('table'),
  represents: z.enum(['body', 'system-barycentre']),
  table: OrbitTableRefSchema,
  solution: SmallBodySolutionSchema.optional(),
  smallBody: z.object({
    group: z.enum(['near-earth', 'main-belt', 'comet']),
    designation: z.string().min(1),
    fullName: z.string().min(1),
    orbitClass: z.string().min(1),
    epochJdTdb: z.number().positive(),
  }).optional(),
  /** Independent measurement of the corrected centre when the file gives a system barycentre. */
  centreCheck: HorizonsCheckSchema.optional(),
  /** Gravitational parameter of the central body, km³/s². */
  osculatingGm: SourcedValueSchema.refine(v => typeof v.value === 'number' && v.value > 0, {
    message: 'osculatingGm must be a positive number',
  }),
});

export const FixedOrbitSchema = z.object({
  type: z.literal('fixed'),
  positionKm: Vec3Schema,
  note: z.string().min(1),
});

export const TrajectoryArcSchema = z.strictObject({
  /** The Sun, or a planet of the catalogue whose drawn position the arc is added to. */
  centreId: z.string().regex(/^[a-z0-9-]+$/),
  first: z.number().int().nonnegative(),
  count: z.number().int().min(2),
  fromJdTdb: z.number(),
  toJdTdb: z.number(),
  /** Days over which a planet's arc takes over from the Sun's, and hands back. */
  fadeInDays: z.number().nonnegative(),
  fadeOutDays: z.number().nonnegative(),
}).refine(a => a.fromJdTdb + a.fadeInDays <= a.toJdTdb - a.fadeOutDays, { message: 'arc shorter than its fades' });

/** A spacecraft's flown path. Its points load when the spacecraft is first shown. */
export const TrajectoryOrbitSchema = z.object({
  type: z.literal('trajectory'),
  table: z.object({
    file: z.string().regex(/^solar-system\/spacecraft\/[a-z0-9-]+\.bin$/),
    sha256: z.string().regex(/^[0-9a-f]{64}$/),
    sourceId: SourceIdSchema,
    validFromJdTdb: z.number(),
    validToJdTdb: z.number(),
    /** Independent Horizons positions against the stored path, each from its own centre. */
    check: z.object({ sampleCount: z.number().int().positive(), maxDistanceErrorKm: z.number().nonnegative(), maxPlanetErrorKm: z.number().nonnegative() }),
  }),
  arcs: z.array(TrajectoryArcSchema).min(1),
  /** After this date the path is JPL's prediction. */
  predictedFromJdTdb: z.number().nullable(),
  path: z.custom<FlightPath>().optional(),
});

const MissionMomentSchema = z.strictObject({
  id: z.string().regex(/^[a-z0-9-]+$/),
  label: z.string().min(1),
  jdTdb: z.number(),
  /** The body the moment is about, when the catalogue has it. */
  bodyId: z.string().optional(),
  sourceId: SourceIdSchema,
});
export type MissionMoment = z.infer<typeof MissionMomentSchema>;

/** NASA's 3D model of the spacecraft: in metres, centred, with its antenna or Sun shield along +Z. */
export const CraftModelSchema = z.strictObject({
  file: z.string().regex(/^solar-system\/spacecraft\/models\/[a-z0-9-]+\.glb$/),
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
  /** The farthest point from the centre. */
  radiusM: z.number().positive(),
  /** Illustrative: Horizons does not say how a spacecraft was turned. */
  facing: z.enum(['earth', 'sun']),
  coloursIllustrative: z.literal(true).optional(),
  sourceId: SourceIdSchema,
  /** The published size the model was checked against. */
  sizeSourceId: SourceIdSchema,
  /** A part that left the spacecraft, by its name in the file. */
  released: z.strictObject({ part: z.string().min(1), name: z.string().min(1), jdTdb: z.number(), sourceId: SourceIdSchema }).optional(),
});
export type CraftModel = z.infer<typeof CraftModelSchema>;

export const MissionSchema = z.strictObject({
  /** The date the path starts is a little after launch. */
  launchDate: z.iso.date(),
  /** Null while the mission lasts. */
  endDate: z.iso.date().nullable(),
  moments: z.array(MissionMomentSchema).min(1),
  /** What the source says about how well parts of the path are known. */
  notes: z.array(z.strictObject({ text: z.string().min(1), sourceIds: z.array(SourceIdSchema).min(1) })),
  model: CraftModelSchema.optional(),
});

export const OrbitSchema = z.discriminatedUnion('type', [PlanetApproxOrbitSchema, FixedOrbitSchema, SatelliteOrbitSchema, TableOrbitSchema, TrajectoryOrbitSchema]);

export const RotationModelSchema = z.object({
  sourceId: SourceIdSchema,
  poleRa: Poly3Schema,
  poleDec: Poly3Schema,
  pm: Poly3Schema,
  nutPrecRa: z.array(z.number()),
  nutPrecDec: z.array(z.number()),
  nutPrecPm: z.array(z.number()),
  nutPrecAngles: z.array(Poly3Schema),
});

export const BODY_CATEGORIES = ['star', 'planet', 'dwarf-planet', 'moon', 'asteroid', 'comet', 'spacecraft'] as const;

export const TIERS = ['1k', '2k', '4k', '8k'] as const;

export const TextureRefSchema = z
  .object({
    tiers: z.partialRecord(z.enum(TIERS), z.string().min(1)),
    sourceId: SourceIdSchema,
    derivation: z.string().min(1).optional(),
    illustrative: z.boolean().optional(),
  })
  .refine((t) => Object.keys(t.tiers).length > 0, { message: 'texture needs at least one tier' });

export const ImagerySchema = z.object({
  color: TextureRefSchema.optional(),
  normal: TextureRefSchema.optional(),
  night: TextureRefSchema.optional(),
  clouds: TextureRefSchema.optional(),
  specular: TextureRefSchema.optional(),
  radar: TextureRefSchema.optional(),
  rings: z.object({ texture: TextureRefSchema, innerKm: SourcedValueSchema, outerKm: SourcedValueSchema }).optional(),
});

export const RenderSchema = z.object({
  shader: z.enum(['earth', 'rocky', 'giant', 'venus', 'sun']),
  atmosphere: z.enum(['earth', 'mars', 'venus']).nullable(),
  lommelSeeliger: z.number().min(0).max(1),
  normalStrength: z.number().nonnegative(),
  bandFlow: z.boolean(),
});

export const ExhibitCitationSchema = z.strictObject({
  sourceId: SourceIdSchema, derivation: z.string().min(1),
});
export const ExhibitColourSchema = z.strictObject({
  sourceId: SourceIdSchema.nullable(), derivation: z.string().min(1),
});
export const ExhibitRefSchema = z.strictObject({
  file: z.string().regex(/^solar-system\/exhibit\/[a-z0-9-]+\.json$/),
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
  bytes: z.int().positive(),
  paletteSize: z.int().min(1).max(8),
  reliefExaggeration: z.int().positive().nullable(),
  elevation: ExhibitCitationSchema.nullable(),
  colour: ExhibitColourSchema,
  illustrative: z.boolean(),
  noData: z.string().min(1).nullable(),
});
export type ExhibitRef = z.infer<typeof ExhibitRefSchema>;

export const MissionShapeSchema = z.strictObject({
  number: z.int().positive(),
  file: z.string().regex(/^solar-system\/shapes\/[a-z0-9-]+\.bin$/),
  frame: z.string().min(1),
  instrument: z.string().min(1),
  mapsSourceId: SourceIdSchema.optional(),
  albedo: z.strictObject({
    file: z.literal('solar-system/shapes/eros-albedo.bin'),
    wavelengthNm: z.int().positive(),
    sha256: z.string().regex(/^[0-9a-f]{64}$/),
  }).optional(),
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
  sourceId: SourceIdSchema,
}).refine(m => !m.albedo || (m.number === 433 && m.frame === 'EROS_FIXED' && !!m.mapsSourceId),
  { message: 'Albedo requires the Eros reference frame and a map citation' });
export type MissionShape = z.infer<typeof MissionShapeSchema>;

export const BodySchema = z
  .object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string().min(1),
  category: z.enum(BODY_CATEGORIES),
  parentId: z.string().nullable(),
  regionId: z.string().min(1),
  naifId: z.number().int(),
  facts: z.partialRecord(z.enum(FACT_KEYS), SourcedValueSchema),
  orbit: OrbitSchema,
  rotation: RotationModelSchema.nullable(),
  shape: z.object({
    equatorialRadiusKm: z.number().positive(),
    polarRadiusKm: z.number().positive(),
    model: MissionShapeSchema.optional(),
    triaxialRadiiKm: z.tuple([z.number().positive(), z.number().positive(), z.number().positive()]).optional(),
    /** The radius only sets how close the camera may come. It is not a measured size. */
    nominal: z.literal(true).optional(),
    sourceId: SourceIdSchema,
  }),
  description: z.object({ text: z.string().min(1), sourceId: SourceIdSchema }).nullable(),
  imagery: ImagerySchema.nullable(),
  exhibit: ExhibitRefSchema.optional(),
  mission: MissionSchema.optional(),
  render: RenderSchema,
  display: z.object({ color: z.string().regex(/^#[0-9a-f]{6}$/i), note: z.literal('illustrative') }),
})
  .refine((b) => b.orbit.type !== 'satellite' || b.parentId !== null, { message: 'a satellite body needs a parentId', path: ['parentId'] });

/** The spacecraft join the catalogue from their own small file, with the sources only they use. */
export const SpacecraftFileSchema = z.object({
  schemaVersion: z.literal(1),
  retrievedAt: z.iso.datetime(),
  sources: z.array(SourceSchema),
  bodies: z.array(BodySchema.refine(b => b.category === 'spacecraft' && b.orbit.type === 'trajectory' && !!b.mission, { message: 'not a spacecraft' })).min(1),
});
export type SpacecraftFile = z.infer<typeof SpacecraftFileSchema>;

export const RegionSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string().min(1),
  parentId: z.string().nullable(),
  frame: z.enum(['heliocentric-ecliptic-j2000']),
  unit: z.enum(['km']),
  originInParentKm: Vec3Schema,
  activeRangeKm: z.tuple([z.number().nonnegative(), z.number().positive()]),
  dataManifest: z.string().min(1),
});

export const RegionsFileSchema = z.object({ schemaVersion: z.literal(1), regions: z.array(RegionSchema).min(1) });
export const SourcesFileSchema = z.object({ schemaVersion: z.literal(1), sources: z.array(SourceSchema).min(1) });
export const BodiesFileSchema = z.object({
  schemaVersion: z.literal(1),
  regionId: z.string().min(1),
  generatedAt: z.iso.datetime(),
  bodies: z.array(BodySchema).min(1),
});

export const ImageryFileSchema = z.object({
  schemaVersion: z.literal(1),
  generatedAt: z.iso.datetime(),
  sources: z.array(SourceSchema),
  bodies: z.record(z.string(), ImagerySchema),
});

export type Source = z.infer<typeof SourceSchema>;
export type SourcedValue = z.infer<typeof SourcedValueSchema>;
export type ApproxTable = z.infer<typeof ApproxTableSchema>;
export type PlanetApproxOrbit = z.infer<typeof PlanetApproxOrbitSchema>;
export type SatelliteOrbit = z.infer<typeof SatelliteOrbitSchema>;
export type TableOrbit = z.infer<typeof TableOrbitSchema>;
export type HorizonsCheck = z.infer<typeof HorizonsCheckSchema>;
export type TrajectoryArc = z.infer<typeof TrajectoryArcSchema>;
export type TrajectoryOrbit = z.infer<typeof TrajectoryOrbitSchema>;
export type Mission = z.infer<typeof MissionSchema>;
export type FixedOrbit = z.infer<typeof FixedOrbitSchema>;
export type Orbit = z.infer<typeof OrbitSchema>;
export type RotationModel = z.infer<typeof RotationModelSchema>;
export type Body = z.infer<typeof BodySchema>;
export type BodyCategory = Body['category'];
export type Region = z.infer<typeof RegionSchema>;
export type RegionsFile = z.infer<typeof RegionsFileSchema>;
export type SourcesFile = z.infer<typeof SourcesFileSchema>;
export type BodiesFile = z.infer<typeof BodiesFileSchema>;
export type Tier = (typeof TIERS)[number];
export type TextureRef = z.infer<typeof TextureRefSchema>;
export type Imagery = z.infer<typeof ImagerySchema>;
export type Render = z.infer<typeof RenderSchema>;
export type ImageryFile = z.infer<typeof ImageryFileSchema>;

const TableHeaderSchema = z.object({
  schemaVersion: z.literal(1),
  bodyId: z.string().min(1),
  centreId: z.string().min(1),
  frame: z.literal('ecliptic-j2000'),
  unit: z.literal('km'),
  sourceId: SourceIdSchema,
  startJdTdb: z.number().finite(),
  segmentDays: z.number().finite().positive(),
});

export const ChebyshevFileSchema = TableHeaderSchema
  .extend({
    kind: z.literal('chebyshev').optional(),
    // With an SBDB basis the coefficients represent offsets from the propagated ellipse.
    basis: SmallBodyBasisSchema.optional(),
    degree: z.number().int().min(1).max(30),
    // Each segment: x coefficients, then y, then z (3 * (degree + 1) numbers).
    segments: z.array(z.array(z.number().finite())).min(1),
  })
  .superRefine((f, ctx) => {
    if (f.basis && f.centreId !== 'sun') {
      ctx.addIssue({ code: 'custom', path: ['basis'], message: 'SBDB corrections must be heliocentric' });
    }
    const want = 3 * (f.degree + 1);
    f.segments.forEach((s, i) => {
      if (s.length !== want) {
        ctx.addIssue({ code: 'custom', path: ['segments', i], message: `segment must have ${want} coefficients` });
      }
    });
  });
export type ChebyshevFile = z.infer<typeof ChebyshevFileSchema>;

export const ELLIPSE_FIELDS = [
  'aKm', 'e', 'iDeg', 'nodeDeg', 'nodeRateDegPerDay', 'varpiDeg', 'varpiRateDegPerDay',
  'lambdaDeg', 'lambdaRateDegPerDay', 'lambdaAccelDegPerDay2',
] as const;

const EllipseSegmentSchema = z.array(z.number().finite()).length(ELLIPSE_FIELDS.length)
  .refine(([aKm]) => aKm > 0, { path: [0], message: 'aKm must be positive' })
  .refine(([, e]) => e >= 0 && e < 1, { path: [1], message: 'eccentricity must be in [0, 1)' });

export const EllipseSegmentsFileSchema = TableHeaderSchema.extend({
  kind: z.literal('ellipse-segments'),
  // Ecliptic J2000 unit normal of the fixed plane in which the elements were fitted.
  fitPole: Vec3Schema.refine(pole => Math.abs(Math.hypot(...pole) - 1) < 1e-9, 'fitPole must have unit length')
    .readonly().optional(),
  segments: z.array(EllipseSegmentSchema).min(1),
});
export type EllipseSegmentsFile = z.infer<typeof EllipseSegmentsFileSchema>;

export const OrbitalHarmonicsFileSchema = TableHeaderSchema.extend({
  kind: z.literal('orbital-harmonics'),
  periodDays: z.number().finite().positive(),
  extraFrequencies: z.array(z.number().finite().positive()).optional(),
  segments: z.array(z.array(z.number().finite())).min(1),
}).superRefine((file, ctx) => {
  const width = 45 + 6 * (file.extraFrequencies?.length ?? 0);
  file.segments.forEach((segment, i) => {
    if (segment.length !== width) ctx.addIssue({ code: 'custom', path: ['segments', i], message: `expected ${width} coefficients` });
  });
});
export type OrbitalHarmonicsFile = z.infer<typeof OrbitalHarmonicsFileSchema>;

export const EphemerisTableSchema = z.union([EllipseSegmentsFileSchema, OrbitalHarmonicsFileSchema, ChebyshevFileSchema]);
export type EphemerisTable = z.infer<typeof EphemerisTableSchema>;
