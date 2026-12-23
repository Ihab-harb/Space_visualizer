import { z } from 'zod';

const SourceId = z.string().min(1);
/**
 * A cited number. `stated` is the number's own text on the page when that is more than `String(value)` says: its trailing zeros
 * ("4.30"), a "~" ("~0.1") or a qualifier ("288 (IAU convention)"). Absent when the page's text is the number itself.
 */
const NumberValue = z.object({ value: z.number(), sourceId: SourceId, stated: z.string().min(1).optional() });
const Text = z.object({ text: z.string().min(1), sourceId: SourceId });
const IsoDate = z.iso.date();

export const BoundFormSchema = z.enum(['radius', 'depth', 'percent']);

/**
 * A cited range. For an interior bound, `min`/`max` are always radii in km (the cutaway needs them); `from` records the form
 * the source stated the bound in, and `stated` the numbers as the source gives them (km deep, or percent of the radius).
 * `stated` is absent for a radius bound, whose stated numbers are `min`/`max`.
 */
export const SourcedRangeSchema = z
  .object({
    min: z.number(), max: z.number(), sourceId: SourceId,
    from: BoundFormSchema.optional(),
    stated: z.object({ min: z.number(), max: z.number() }).optional(),
    /** The source says "about" or "~" before the bound. */
    about: z.boolean().optional(),
    /** A qualifier the source puts on the bound, shown in brackets after it ("global average"). */
    note: z.string().min(1).optional(),
  })
  .refine((r) => r.min <= r.max, { message: 'range min must not exceed max' });

const LayerBase = {
  id: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string().min(1),
  from: BoundFormSchema,
  state: z.enum(['solid', 'liquid', 'gas', 'plasma', 'unknown']),
  /** The source that states the layer's state, when one does. */
  stateSourceId: SourceId.optional(),
  composition: Text.nullable(),
  uncertain: z.boolean(),
  /** True when a value of the layer comes from a peer-reviewed paper (a model estimate), not an official source. */
  estimate: z.boolean().optional(),
  /**
   * The layer's outer boundary is gradual: the source says it has no sharp edge (a dilute or diffuse core). The cutaway
   * draws it as an illustrative soft band with no line. `sourceId` is the page with that sentence (the build checks it).
   */
  gradual: z.object({ sourceId: SourceId }).optional(),
};

/** A layer whose size is cited: both bounds are required. 'estimate' sizes come from a paper and need `estimate: true`. */
const CitedLayerSchema = z
  .object({
    ...LayerBase,
    /** How the size is known; absent means cited. */
    sizeKind: z.enum(['cited', 'estimate']).optional(),
    outerRadiusKm: SourcedRangeSchema,
    innerRadiusKm: SourcedRangeSchema,
  })
  .refine((l) => l.sizeKind !== 'estimate' || l.estimate === true, { message: 'a layer sized as an estimate must have estimate: true', path: ['estimate'] });

/** A layer drawn at an illustrative size: it shows no number. Its bounds, when absent, are shared out between its cited neighbours. */
const IllustrativeLayerSchema = z.object({
  ...LayerBase,
  sizeKind: z.literal('illustrative'),
  outerRadiusKm: SourcedRangeSchema.optional(),
  innerRadiusKm: SourcedRangeSchema.optional(),
});

export const InteriorLayerSchema = z.union([CitedLayerSchema, IllustrativeLayerSchema]);

/** `stated`: a qualifier the sheet puts on the amount, as written ("varies with pressure"). */
const GasBase = { name: z.string().min(1), formula: z.string().min(1), amount: z.number().nonnegative(), uncertainty: z.number().nonnegative().nullable(), sourceId: SourceId, stated: z.string().min(1).optional() };
export const MajorGasSchema = z.object({ ...GasBase, unit: z.literal('%') });
export const MinorGasSchema = z.object({ ...GasBase, unit: z.literal('ppm') });

/** A number density in particles per cm³ (an exosphere); the Moon sheet gives upper limits. */
export const NumberDensityGasSchema = z.object({
  name: z.string().min(1), formula: z.string().min(1), amount: z.number().nonnegative(),
  unit: z.literal('cm⁻³'), upperLimit: z.boolean(), sourceId: SourceId,
});

export const AtmosphereSchema = z.object({
  basis: z.string().min(1),
  /** 'exosphere' heads the drawer section Exosphere; absent means an atmosphere. */
  kind: z.enum(['atmosphere', 'exosphere']).optional(),
  major: z.array(MajorGasSchema),
  minor: z.array(MinorGasSchema),
  numberDensity: z.array(NumberDensityGasSchema).optional(),
  note: Text.nullable(),
});

export const MagnetosphereSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('none'), sourceId: SourceId }),
  z.object({
    kind: z.literal('dipole'),
    strengthGaussR3: NumberValue,
    tiltDeg: NumberValue.nullable(),
    tiltLongitudeDeg: NumberValue.nullable(),
    dipolePole: z.object({ latDeg: z.number(), lonDegE: z.number(), sourceId: SourceId }).nullable(),
    offsetRadii: NumberValue.nullable(),
    referenceRadiusKm: NumberValue,
    surfaceFieldGauss: SourcedRangeSchema.nullable(),
  }),
  z.object({ kind: z.literal('other'), note: Text }),
  /** No official source used here says whether the body has a field (a moon with no curated sentence). */
  z.object({ kind: z.literal('unstated') }),
]);

export const MISSION_TYPES = ['flyby', 'orbiter', 'lander', 'rover', 'probe', 'sample-return', 'impactor', 'observatory'] as const;
export const MISSION_OUTCOMES = ['success', 'partial', 'failure', 'ongoing', 'planned'] as const;

export const MissionSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string().min(1),
  agency: z.string().min(1),
  type: z.enum(MISSION_TYPES),
  launchDate: IsoDate,
  arrivalDate: IsoDate.nullable(),
  endDate: IsoDate.nullable(),
  outcome: z.enum(MISSION_OUTCOMES),
  sourceId: SourceId,
});

export const DiscoverySchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('antiquity'), sourceId: SourceId }),
  z.object({ kind: z.literal('reported'), text: z.string().min(1), sourceId: SourceId }),
  z.object({ kind: z.literal('discovered'), by: z.string().min(1), date: IsoDate, method: z.string().min(1), sourceId: SourceId }),
]);

export const FeatureItemSchema = z.object({
  /** Stable key: the folded name, plus the folded type when two features share a name. */
  id: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string().min(1),
  type: z.string().min(1),
  latDeg: z.number(),
  lonDegE: z.number(),
  diameterKm: z.number(),
  origin: z.string(),
  approvedYear: z.number().int().nullable(),
});

export const FeaturesSchema = z.object({
  totalApproved: NumberValue,
  thresholdKm: z.number().nonnegative(),
  sourceId: SourceId,
  items: z.array(FeatureItemSchema),
});

/** A well-known named feature with a sentence from an official page. Gazetteer values come from the Gazetteer by name; others from a names database or a number stated in a quote. */
export const LandmarkSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string().min(1),
  type: z.string().min(1),
  latDeg: z.number(),
  /** East longitude, 0 to 360 (the build checks the range). */
  lonDegE: z.number(),
  diameterKm: z.number().positive().nullable(),
  origin: z.string().nullable(),
  approvedYear: z.number().int().nullable(),
  /** Where the position comes from. `text` is the position as the source wrote it (quoted and names-database), null for the Gazetteer. */
  position: z.object({ kind: z.enum(['gazetteer', 'names-database', 'quoted']), sourceId: SourceId, text: z.string().nullable() }),
  sizeSourceId: SourceId.nullable(),
  quote: z.object({ text: z.string().min(1), sourceId: SourceId }),
});

/** What a Gazetteer feature type means, with the page that says so. */
export const FeatureTypeMeaningSchema = z.object({ meaning: z.string().min(1), sourceId: SourceId });

/**
 * What a body's field card shows beyond the fact sheet: quoted sentences and the numbers read from them. Every body has one;
 * a part is null where no official sentence states it. `from`/`to` are in `unit` as quoted; `noseRadii` is the upper value in
 * body radii (the distance the magnetopause is drawn at).
 */
export const FieldsSchema = z.object({
  magnetopause: z.object({
    from: z.number().positive(), to: z.number().positive().nullable(), unit: z.enum(['radii', 'km']), noseRadii: z.number().positive(), sourceId: SourceId,
  }).nullable(),
  aurora: Text.nullable(),
  auroraLatitude: z.object({ from: z.number(), to: z.number().nullable(), sourceId: SourceId }).nullable(),
  note: Text.nullable(),
});

export const BodyDetailsSchema = z.object({
  schemaVersion: z.literal(1),
  bodyId: z.string().regex(/^[a-z0-9-]+$/),
  generatedAt: z.iso.datetime(),
  interior: z
    .object({
      /** The cited mean radius the build converted depth and percent bounds with (the depth ruler's centre). */
      radiusKm: NumberValue.optional(),
      layers: z.array(InteriorLayerSchema).min(1),
    })
    .nullable(),
  atmosphere: AtmosphereSchema.nullable(),
  magnetosphere: MagnetosphereSchema,
  fields: FieldsSchema,
  missions: z.array(MissionSchema),
  discovery: DiscoverySchema.nullable(),
  features: FeaturesSchema.nullable(),
  /** Curated landmarks in rank order; empty when the body has none. */
  landmarks: z.array(LandmarkSchema),
  /** Type meanings by Gazetteer type, for the types this body's features and landmarks use; empty when none. */
  featureTypes: z.record(z.string(), FeatureTypeMeaningSchema),
});

export type SourcedRange = z.infer<typeof SourcedRangeSchema>;
export type InteriorLayer = z.infer<typeof InteriorLayerSchema>;
export type Gas = z.infer<typeof MajorGasSchema> | z.infer<typeof MinorGasSchema>;
export type NumberDensityGas = z.infer<typeof NumberDensityGasSchema>;
export type Atmosphere = z.infer<typeof AtmosphereSchema>;
export type Fields = z.infer<typeof FieldsSchema>;
export type Magnetosphere = z.infer<typeof MagnetosphereSchema>;
export type MissionType = (typeof MISSION_TYPES)[number];
export type MissionOutcome = (typeof MISSION_OUTCOMES)[number];
export type Mission = z.infer<typeof MissionSchema>;
export type Discovery = z.infer<typeof DiscoverySchema>;
export type FeatureItem = z.infer<typeof FeatureItemSchema>;
export type Landmark = z.infer<typeof LandmarkSchema>;
export type FeatureTypeMeaning = z.infer<typeof FeatureTypeMeaningSchema>;
export type Features = z.infer<typeof FeaturesSchema>;
export type BodyDetails = z.infer<typeof BodyDetailsSchema>;
