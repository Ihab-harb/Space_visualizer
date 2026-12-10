import { findUnresolvedSources, formatIssues } from '../../src/core/catalog/references';
import { createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { decodeInt16, decodeUint8 } from '../../src/core/exhibit/codec';
import { EXHIBIT_FACE_COUNT, EXHIBIT_VERTEX_COUNT } from '../../src/core/exhibit/icosphere';
import { EXHIBIT_BUDGET, ExhibitModelSchema } from '../../src/core/exhibit/schema';
import { BodiesFileSchema, EphemerisTableSchema, RegionsFileSchema, SourcesFileSchema } from '../../src/core/catalog/schema';
import { tableRange, tableReferenceError } from '../../src/core/ephemeris/tables';
import { BodyDetailsSchema, type BodyDetails } from '../../src/core/details/schema';
import type { PipelineOutput } from './buildSolarSystem';

/** A body in `pending` may have no Exhibit ref yet (the build says so); one that has a ref is checked like any other. */
export function validateExhibit(output: PipelineOutput, files?: ReadonlyMap<string, Buffer>, pending: ReadonlySet<string> = new Set()): string[] {
  if (!files) return [];
  const errors: string[] = [];
  const known = new Set(output.sources.sources.map(s => s.id));
  let total = 0;
  for (const body of output.bodies.bodies) {
    const ref = body.exhibit;
    if (!ref) {
      if (!pending.has(body.id)) errors.push(`${body.id}: missing Exhibit ref`);
      continue;
    }
    try {
      if (ref.file !== `solar-system/exhibit/${body.id}.json`) throw Error('unexpected model path for ' + body.id);
      const bytes = files.get(ref.file);
      if (!bytes) throw Error('file missing');
      total += bytes.length;
      if (bytes.length > EXHIBIT_BUDGET.fileBytes) throw Error('over the per-file budget');
      if (bytes.length !== ref.bytes) throw Error('byte count differs from index');
      if (createHash('sha256').update(bytes).digest('hex') !== ref.sha256) throw Error('SHA-256 differs from index');
      const m = ExhibitModelSchema.parse(JSON.parse(bytes.toString('utf8')));
      if (m.bodyId !== body.id) throw Error('model belongs to ' + m.bodyId);
      if (m.palette.length !== ref.paletteSize || m.reliefExaggeration !== ref.reliefExaggeration ||
        m.illustrative !== ref.illustrative || !isDeepStrictEqual(m.provenance.elevation, ref.elevation) ||
        !isDeepStrictEqual(m.provenance.colour, ref.colour) || (ref.noData === null) !== (m.noDataIndex === null)) {
        throw Error('model fields differ from index');
      }
      const faces = decodeUint8(m.faces, EXHIBIT_FACE_COUNT);
      if (faces.some(i => i >= m.palette.length)) throw Error('face palette index out of bounds');
      if ((m.heightsM === null) !== (m.reliefExaggeration === null) || (m.heightRangeM === null) !== (m.heightsM === null)) {
        throw Error('inconsistent relief fields');
      }
      if (m.heightsM !== null) {
        const heights = decodeInt16(m.heightsM, EXHIBIT_VERTEX_COUNT);
        if (Math.min(...heights) !== m.heightRangeM![0] || Math.max(...heights) !== m.heightRangeM![1]) throw Error('incorrect height range');
      }
      const gaps = faces.reduce((n, i) => n + Number(i === m.noDataIndex), 0);
      if (gaps !== m.provenance.noDataFaces) throw Error('incorrect no-data face count');
      errors.push(...findUnresolvedSources(m.provenance, known).map(e => ref.file + ': ' + e));
    } catch (error) {
      errors.push(ref.file + ': ' + (error instanceof Error ? error.message : String(error)));
    }
  }
  if (total > EXHIBIT_BUDGET.totalBytes) errors.push('Exhibit models exceed total byte budget');
  return errors;
}

/** `ephemeris` maps each orbit's `table.file` (path under data/) to its parsed JSON; a missing entry means the file does not exist. */
export function validateOutput(output: PipelineOutput, ephemeris: ReadonlyMap<string, unknown>): string[] {
  const errors: string[] = [];
  const regions = RegionsFileSchema.safeParse(output.regions);
  if (!regions.success) errors.push(...formatIssues('regions.json', regions.error));
  const sources = SourcesFileSchema.safeParse(output.sources);
  if (!sources.success) errors.push(...formatIssues('sources.json', sources.error));
  const bodies = BodiesFileSchema.safeParse(output.bodies);
  if (!bodies.success) errors.push(...formatIssues('solar-system/bodies.json', bodies.error));

  const ids = output.sources.sources.map((s) => s.id);
  const duplicates = ids.filter((id, i) => ids.indexOf(id) !== i);
  if (duplicates.length) errors.push(`sources.json: duplicate source ids ${duplicates.join(', ')}`);
  errors.push(...findUnresolvedSources(output.bodies, new Set(ids)).map((e) => `solar-system/bodies.json: ${e}`));
  errors.push(...validateEphemeris(output, ephemeris));
  return errors;
}

/** Each satellite's table file exists, parses, covers exactly the range the orbit claims, and cites a known source. */
function validateEphemeris(output: PipelineOutput, ephemeris: ReadonlyMap<string, unknown>): string[] {
  const errors: string[] = [];
  const known = new Set(output.sources.sources.map((s) => s.id));
  for (const body of output.bodies.bodies) {
    const orbit = body.orbit;
    if (orbit.type !== 'satellite' && orbit.type !== 'table') continue;
    const { file, validFromJdTdb, validToJdTdb, sourceId } = orbit.table;
    const raw = ephemeris.get(file);
    if (raw === undefined) { errors.push(`${body.id}: ephemeris file ${file} not found`); continue; }
    const parsed = EphemerisTableSchema.safeParse(raw);
    if (!parsed.success) { errors.push(...formatIssues(file, parsed.error)); continue; }
    const range = tableRange(parsed.data);
    if (range.fromJdTdb !== validFromJdTdb || range.toJdTdb !== validToJdTdb) {
      errors.push(`${body.id}: ${file} covers JD ${range.fromJdTdb}..${range.toJdTdb} but the orbit says ${validFromJdTdb}..${validToJdTdb}`);
    }
    const mismatch = tableReferenceError(body, orbit, parsed.data);
    if (mismatch) errors.push(`${body.id}: ${file}: ${mismatch}`);
    if (!known.has(parsed.data.sourceId)) errors.push(`${file}: unknown sourceId "${parsed.data.sourceId}"`);
    if (!known.has(sourceId)) errors.push(`${body.id}: orbit.table has unknown sourceId "${sourceId}"`);
  }
  return errors;
}

/** Details files against the merged sources (call after the new sources are merged into output.sources). */
export function validateDetails(details: readonly BodyDetails[], output: PipelineOutput): string[] {
  const errors: string[] = [];
  const known = new Set(output.sources.sources.map((s) => s.id));
  for (const d of details) {
    const parsed = BodyDetailsSchema.safeParse(d);
    if (!parsed.success) errors.push(...formatIssues(`solar-system/details/${d.bodyId}.json`, parsed.error));
    errors.push(...findUnresolvedSources(d, known).map((e) => `solar-system/details/${d.bodyId}.json: ${e}`));
  }
  return errors;
}
