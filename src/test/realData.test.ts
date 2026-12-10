import { describe, expect, it } from 'vitest';
import { DETAILS_PENDING, hasDetailsFile, realCatalog } from './realData';

describe('DETAILS_PENDING', () => {
  it('lets only bodies without a details file skip the details checks', () => {
    for (const { id } of realCatalog().bodies) {
      expect(hasDetailsFile(id), id).toBe(!DETAILS_PENDING.has(id));
    }
    for (const id of DETAILS_PENDING) expect(realCatalog().bodies.some((b) => b.id === id), id).toBe(true);
  });
});
