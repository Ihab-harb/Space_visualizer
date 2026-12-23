import { z } from 'zod';
import { ExhibitCitationSchema, ExhibitColourSchema, ExhibitRefSchema, SourceSchema } from '../catalog/schema';

export const EXHIBIT_BUDGET = { fileBytes: 65_536, totalBytes: 1_310_720 } as const;

const InputSchema = z.strictObject({
  product: z.string().min(1), sourceId: z.string().min(1), cacheName: z.string().min(1),
  bytes: z.int().positive(), sha256: z.string().regex(/^[0-9a-f]{64}$/), retrievedAt: z.iso.date(),
});

export const ExhibitModelSchema = z.strictObject({
  schemaVersion: z.literal(1),
  bodyId: z.string().regex(/^[a-z0-9-]+$/),
  level: z.literal(5),
  heightsM: z.string().min(1).nullable(),
  faces: z.string().min(1),
  palette: z.array(z.string().regex(/^#[0-9a-f]{6}$/)).min(1).max(8),
  noDataIndex: z.int().nonnegative().nullable(),
  reliefExaggeration: z.int().positive().nullable(),
  heightRangeM: z.tuple([z.number(), z.number()]).nullable(),
  illustrative: z.boolean(),
  provenance: z.strictObject({
    elevation: ExhibitCitationSchema.nullable(),
    colour: ExhibitColourSchema,
    inputs: z.array(InputSchema),
    grid: z.strictObject({ width: z.literal(360), height: z.literal(180) }),
    filledVertices: z.int().nonnegative(), noDataFaces: z.int().nonnegative(),
    generator: z.strictObject({ version: z.literal(1), sharp: z.string().min(1) }),
  }),
}).refine(model => model.noDataIndex === null || model.noDataIndex < model.palette.length, {
  path: ['noDataIndex'], message: 'NoData index must identify a palette entry',
});

export const ExhibitIndexSchema = z.strictObject({
  schemaVersion: z.literal(1),
  sources: z.array(SourceSchema),
  bodies: z.record(z.string().regex(/^[a-z0-9-]+$/), ExhibitRefSchema),
});

export type ExhibitModelFile = z.infer<typeof ExhibitModelSchema>;
export type ExhibitIndex = z.infer<typeof ExhibitIndexSchema>;
