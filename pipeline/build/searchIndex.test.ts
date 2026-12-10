import { readFileSync } from 'node:fs';
import { DETAILS_PENDING } from '../../src/test/realData';
import { expect, it } from 'vitest';
import { SearchIndexSchema, searchCatalog } from '../../src/core/catalog/search';
import { BodiesFileSchema } from '../../src/core/catalog/schema';
import { BodyDetailsSchema } from '../../src/core/details/schema';

it('publishes every catalogue body and landmark with the identifiers used by Explore', () => {
  const read = (path: string) => JSON.parse(readFileSync(`public/data/solar-system/${path}.json`, 'utf8'));
  const index = SearchIndexSchema.parse(read('search'));
  const { bodies } = BodiesFileSchema.parse(read('bodies'));
  expect(index.bodies).toEqual(bodies.map(({ id, name, parentId, category }) => ({ id, name, parentId, category })));
  const places = bodies.filter(body => !DETAILS_PENDING.has(body.id)).flatMap(body => BodyDetailsSchema.parse(read(`details/${body.id}`)).landmarks.map(
    ({ id, name }) => ({ id, name, bodyId: body.id }),
  ));
  const key = (p: { bodyId: string; id: string }) => p.bodyId + '/' + p.id;
  expect(index.places.map(key).sort()).toEqual(places.map(key).sort());
  for (const p of places) {
    expect(searchCatalog(index, p.name)).toContainEqual({ name: p.name, bodyId: p.bodyId, featureId: p.id, group: 'Places' });
  }
  expect(searchCatalog(index, '')).toHaveLength(20);
});
