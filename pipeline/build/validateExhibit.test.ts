import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { BodiesFile, ExhibitRef } from '../../src/core/catalog/schema';
import { EXHIBIT_FACE_COUNT } from '../../src/core/exhibit/icosphere';
import type { ExhibitModelFile } from '../../src/core/exhibit/schema';
import type { PipelineOutput } from './buildSolarSystem';
import { validateExhibit } from './validate';
import { readExhibit } from './readExhibit';

const catalogue = JSON.parse(readFileSync('public/data/solar-system/bodies.json', 'utf8')) as BodiesFile;
const file = 'solar-system/exhibit/sun.json';
const model: ExhibitModelFile = {
  bodyId: 'sun', schemaVersion: 1, level: 5, faces: Buffer.alloc(EXHIBIT_FACE_COUNT).toString('base64'),
  palette: ['#ffffff'], heightsM: null, reliefExaggeration: null, heightRangeM: null, noDataIndex: null, illustrative: true,
  provenance: { colour: { sourceId: null, derivation: 'Illustrative' }, elevation: null, inputs: [],
    grid: { width: 360, height: 180 }, filledVertices: 0, noDataFaces: 0, generator: { version: 1, sharp: 'test' } },
};

function sample(m = model, patch: Partial<ExhibitRef> = {}, bytes = Buffer.from(JSON.stringify(m))) {
  const ref: ExhibitRef = { file, sha256: createHash('sha256').update(bytes).digest('hex'), bytes: bytes.length,
    paletteSize: m.palette.length, reliefExaggeration: m.reliefExaggeration, illustrative: m.illustrative,
    noData: null, colour: m.provenance.colour, elevation: m.provenance.elevation, ...patch };
  const output: PipelineOutput = { bodies: { ...catalogue, bodies: [{ ...catalogue.bodies[0]!, exhibit: ref }] },
    sources: { schemaVersion: 1, sources: [] }, regions: { schemaVersion: 1, regions: [] } };
  return { output, files: new Map([[file, bytes]]) };
}

describe('Exhibit index integrity', () => {
  it('stops catalogue generation when the published Exhibit index is missing', async () => {
    await expect(readExhibit('pipeline/fixtures')).rejects.toMatchObject({ code: 'ENOENT', path: expect.stringMatching(/index\.json$/) });
  });
  it('accepts a model matching its catalogue entry', () => {
    const { output, files } = sample();
    expect(validateExhibit(output, files)).toEqual([]);
  });
  it.each([
    ['SHA-256', sample(model, { sha256: 'a'.repeat(64) })],
    ['byte count', sample({ ...model, faces: Buffer.alloc(EXHIBIT_FACE_COUNT - 1).toString('base64') })],
    ['palette index', sample({ ...model, faces: Buffer.alloc(EXHIBIT_FACE_COUNT, 1).toString('base64') })],
    ['unknown sourceId', sample({ ...model, provenance: { ...model.provenance, elevation: { sourceId: 'missing', derivation: 'test' } } })],
    ['budget', sample(model, {}, Buffer.alloc(65_537))],
  ] as const)('names the faulty file and reason for %s', (reason, { output, files }) => {
    const errors = validateExhibit(output, files);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain(file);
    expect(errors[0]).toContain(reason);
  });
  it('requires each body when the index exists and tolerates the pre-index catalogue', () => {
    const { output } = sample();
    delete output.bodies.bodies[0]!.exhibit;
    expect(validateExhibit(output, new Map()).join()).toMatch(/sun.*missing Exhibit ref/);
    expect(validateExhibit(output, undefined)).toEqual([]);
  });
});
