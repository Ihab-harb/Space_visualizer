import type { CraftModel } from '../../src/core/catalog/schema';
import type { CuratedSource } from '../sources/quotedReference';
import { utcJd } from './spacecraft';

export interface ModelSpec {
  id: string;
  craft: string[];
  sourceId: string;
  /** What the front of the model is turned to. Horizons gives no orientation, so this is illustrative. */
  facing: 'earth' | 'sun';
  /** The front in NASA's file: the antenna's or the shield's direction. */
  front: '+y' | '-y' | '-z';
  coloursIllustrative?: boolean;
  files: { path: string; sha256: string }[];
  /** `readByHand`: the page is a PDF, so a person compared the sentence on that day. */
  size: { part: string; metres: number; sourceId: string; quote: string; readByHand?: string };
  released?: { part: string; name: string; date: string; sourceId: string; quote: string };
}
export interface ModelSpecs { commit: string; sources: CuratedSource[]; models: ModelSpec[] }
export interface BuiltModel { file: string; sha256: string; bytes: number; triangles: number; radiusM: number; measuredM: number }

export const sizeError = (measured: number, published: number): number => Math.abs(measured / published - 1);

/** What the catalogue says about a spacecraft's model. */
export function craftModel(craftId: string, specs: ModelSpecs, built: Record<string, BuiltModel>): CraftModel {
  const spec = specs.models.find(m => m.craft.includes(craftId));
  const made = spec && built[spec.id];
  if (!made) throw new Error(`No model for ${craftId}`);
  const { file, sha256, radiusM } = made;
  return {
    file, sha256, radiusM, facing: spec.facing, sourceId: spec.sourceId, sizeSourceId: spec.size.sourceId,
    ...(spec.coloursIllustrative ? { coloursIllustrative: true as const } : {}),
    ...(spec.released ? { released: { part: spec.released.part, name: spec.released.name, jdTdb: utcJd(spec.released.date), sourceId: spec.released.sourceId } } : {}),
  };
}
