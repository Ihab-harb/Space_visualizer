import { expect, it } from 'vitest';
import { ExhibitIndexSchema, ExhibitModelSchema } from './schema';

const model = {
  schemaVersion: 1, bodyId: 'sun', level: 5, heightsM: null, faces: 'AA==', palette: ['#ffd27a'],
  noDataIndex: null, reliefExaggeration: null, heightRangeM: null, illustrative: true,
  provenance: { elevation: null, colour: { sourceId: null, derivation: 'Illustrative display colour.' },
    inputs: [], grid: {width:360,height:180}, filledVertices:0, noDataFaces:0, generator:{version:1,sharp:'0.35.0'} },
};
it('preserves source provenance and rejects incompatible model files', () => {
  expect(ExhibitModelSchema.parse(model)).toEqual(model);
  for (const change of [{level:4}, {palette:Array(9).fill('#ffffff')}, {noDataIndex:1}, {generatedAt:'today'}]) {
    expect(ExhibitModelSchema.safeParse({...model,...change}).success).toBe(false);
  }
  expect(ExhibitIndexSchema.safeParse({schemaVersion:1, sources:[], bodies:{}}).success).toBe(true);
});
