import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { SearchIndexSchema, searchCatalog } from '../../src/core/catalog/search';
import { BodiesFileSchema } from '../../src/core/catalog/schema';
import { BodyDetailsSchema } from '../../src/core/details/schema';

it('publishes every catalogue body and landmark with the identifiers used by Explore', () => {
  const read = (path: string) => JSON.parse(readFileSync(`public/data/solar-system/${path}.json`, 'utf8'));
  const index = SearchIndexSchema.parse(read('search'));
  const { bodies } = BodiesFileSchema.parse(read('bodies'));
  const details = bodies.map(body => BodyDetailsSchema.parse(read(`details/${body.id}`)));
  expect(index.bodies).toEqual(bodies.map(({ id, name, parentId, category, orbit }, i) => ({
    discoveryYear: details[i]!.discovery?.kind === 'discovered' ? Number(details[i]!.discovery.date.slice(0, 4)) : undefined,
    id, name, parentId, category, designation: orbit.type === 'table' ? orbit.smallBody?.fullName : undefined,
  })));
  const places = details.flatMap(body => body.landmarks.map(
    ({ id, name }) => ({ id, name, bodyId: body.bodyId }),
  ));
  const key = (p: { bodyId: string; id: string }) => p.bodyId + '/' + p.id;
  expect(index.places.map(key).sort()).toEqual(places.map(key).sort());
  for (const p of places) {
    expect(searchCatalog(index, p.name)).toContainEqual({ name: p.name, bodyId: p.bodyId, featureId: p.id, group: 'Places' });
  }
  expect(searchCatalog(index, '')).toHaveLength(20);
});
