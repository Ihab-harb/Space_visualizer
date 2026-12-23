import { expect, it } from 'vitest';
import { makeCatalogFiles, makeEllipseMoon, makeEllipseTable, makeMoonTable, makeTableBody } from '../../src/test/fixtures';
import { validateOutput } from './validate';

it('checks body identity, table format, centre, source and exact range for both M3 orbit types', () => {
  const output = makeCatalogFiles();
  const satellite = makeEllipseMoon();
  const pluto = makeTableBody();
  output.bodies.bodies.push(satellite, pluto);
  const ellipse = { ...makeEllipseTable(), startJdTdb: satellite.orbit.table.validFromJdTdb };
  const chebyshev = { ...makeMoonTable(), bodyId: 'pluto', centreId: 'sun' };
  const tables = new Map<string, unknown>([[satellite.orbit.table.file, ellipse], [pluto.orbit.table.file, chebyshev]]);
  expect(validateOutput(output, tables)).toEqual([]);
  for (const [change, field] of [
    [{ centreId: 'jupiter' }, 'centreId'], [{ bodyId: 'pluto-barycentre' }, 'bodyId'],
    [{ sourceId: 'naif-gm-de440' }, 'sourceId'], [{ segmentDays: chebyshev.segmentDays + 1 }, 'covers JD'],
  ] as const) {
    tables.set(pluto.orbit.table.file, { ...chebyshev, ...change });
    expect(validateOutput(output, tables)).toEqual([expect.stringContaining(field)]);
  }
  tables.set(pluto.orbit.table.file, chebyshev);
  tables.set(satellite.orbit.table.file, { ...chebyshev, bodyId: satellite.id, centreId: satellite.parentId,
    startJdTdb: ellipse.startJdTdb, segmentDays: ellipse.segmentDays, segments: [chebyshev.segments[0]] });
  expect(validateOutput(output, tables)).toEqual([expect.stringMatching(/io.*kind/)]);
});
