import { describe, expect, it } from 'vitest';
import { searchCatalog, type SearchIndex } from './search';

const index: SearchIndex = {
  bodies: [
    { id: 'sun', name: 'Sun', category: 'star', parentId: null },
    { id: 'mars', name: 'Mars', category: 'planet', parentId: 'sun' },
    { id: 'moon', name: 'Moon', category: 'moon', parentId: 'earth' },
    { id: 'ceres', name: 'Ceres', category: 'dwarf-planet', parentId: 'sun' },
    { id: 'vesta', name: 'Vesta', category: 'asteroid', parentId: 'sun' },
  ],
  places: [
    { id: 'chang-e', name: "Chang'e Station", bodyId: 'moon' },
    { id: 'gale', name: 'Gale', bodyId: 'mars' },
    { id: 'tharsis', name: 'Tharsis Montes', bodyId: 'mars' },
    { id: 'mare', name: 'Mare Marginis', bodyId: 'moon' },
    { id: 'ceres-crater', name: 'Cérès Crater', bodyId: 'moon' },
  ],
};

describe('searchCatalog', () => {
  it('matches folded names, so accents and apostrophes work either way', () => {
    expect(searchCatalog(index, "chang'e").map(r => r.featureId)).toEqual(['chang-e']);
    expect(searchCatalog(index, 'CERES').map(r => r.name)).toEqual(['Ceres', 'Cérès Crater']);
    expect(searchCatalog(index, 'Cérès').map(r => r.name)).toEqual(['Ceres', 'Cérès Crater']);
  });

  it('groups results as Sun, Planets, Dwarf planets, Moons, Asteroids, Places', () => {
    const groups = searchCatalog(index, 'e').map(r => r.group);
    expect([...new Set(groups)]).toEqual(['Dwarf planets', 'Asteroids', 'Places']);
    expect([...new Set(searchCatalog(index, 'm').map(r => r.group))]).toEqual(['Planets', 'Moons', 'Places']);
    expect(searchCatalog(index, 's').map(r => r.group)[0]).toBe('Sun');
    expect([...new Set(searchCatalog(index, 'ma').map(r => r.group))]).toEqual(['Planets', 'Places']);
    expect(searchCatalog(index, 'gale')[0]).toEqual({ name: 'Gale', bodyId: 'mars', featureId: 'gale', group: 'Places' });
  });

  it('shows at most 20 results, the closest matches first', () => {
    const many: SearchIndex = { bodies: [], places: Array.from({ length: 40 }, (_, i) => ({ id: `crater-${i}`, name: `Crater ${i}`, bodyId: 'moon' })) };
    many.places.push({ id: 'crater', name: 'Crater', bodyId: 'mars' });
    const results = searchCatalog(many, 'crater');
    expect(results).toHaveLength(20);
    expect(results[0]!.featureId).toBe('crater');
  });

  it('finds nothing for an unknown name', () => {
    expect(searchCatalog(index, 'zzz')).toEqual([]);
  });
});
