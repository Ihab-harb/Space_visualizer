import { describe, expect, it } from 'vitest';
import { hasDetailsFile, realCatalog, realDetails } from './realData';

describe('details files', () => {
  it('has one for every catalogue body, named for it', () => {
    for (const { id } of realCatalog().bodies) {
      expect(hasDetailsFile(id), id).toBe(true);
      expect(realDetails(id).bodyId, id).toBe(id);
    }
  });
});
