import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { type Body, BodySchema, SourcesFileSchema } from '../../src/core/catalog/schema';
import { decodeMissionShape, decodeAlbedo } from '../../src/core/catalog/missionShape';
import { citationOrder } from '../../src/ui/citations';

const bodies: Body[] = JSON.parse(readFileSync('public/data/solar-system/bodies.json', 'utf8')).bodies.map((b: unknown) => BodySchema.parse(b));
const sources = SourcesFileSchema.parse(JSON.parse(readFileSync('public/data/sources.json', 'utf8'))).sources;
const read = (id: string) => Uint8Array.from(readFileSync('public/data/solar-system/shapes/' + id + '.bin')).buffer;

describe('mission shapes', () => {
  it('keeps separate citations for the diameter and the measured model', () => {
    expect(bodies.filter(b => b.shape.model).map(b => b.id)).toEqual(['eros', 'itokawa', 'ryugu']);
    for (const body of bodies.filter(b => b.shape.model)) {
      const model = body.shape.model!;
      expect(body.shape.sourceId).toMatch(/^jpl-sbdb-/);
      expect(citationOrder(body)).toContain(model.sourceId);
      const source = sources.find(s => s.id === model.sourceId);
      if (body.id === 'ryugu') {
        expect(source?.url).toBe('https://naif.jpl.nasa.gov/pub/naif/pds/pds4/hyb2/hyb2_spice/spice_kernels/dsk/');
        expect(source?.publisher).toContain('ISAS/JAXA');
        expect(citationOrder(body)).toContain(model.mapsSourceId);
        expect(sources.find(s => s.id === model.mapsSourceId)?.url).toBe('https://jlpeda.jaxa.jp/en/product/archive/detail_02/');
        expect(model).toMatchObject({ frame: 'RYUGU_FIXED', number: 162173, instrument: 'Hayabusa2 ONC' });
      } else {
        expect(source?.url).toContain('naif.jpl.nasa.gov/pub/naif/generic_kernels/dsk/asteroids/' + body.id + '/');
      }
      expect(body.rotation).toBeNull();
      expect(body.imagery).toBeNull();
    }
  });

  it.each([['eros', 32.65842], ['itokawa', 0.56167], ['ryugu', 1.01936]] as const)('preserves the %s DSK extent in kilometres and closed plate mesh', async (id, width) => {
    const model = bodies.find(b => b.id === id)!.shape.model!;
    const { positions, indices } = await decodeMissionShape(read(id), model);
    const x = positions.filter((_, i) => i % 3 === 0);
    expect(Math.max(...x) - Math.min(...x)).toBeCloseTo(width, 5);
    expect(x.length).toBe(24578);
    expect(indices.length).toBe(49152 * 3);
    const edges = new Set<number>();
    for (let i = 0; i < indices.length; i++) {
      const a = indices[i], b = indices[i % 3 === 2 ? i - 2 : i + 1];
      edges.add(a * x.length + b);
    }
    expect(edges.size).toBe(indices.length);
    expect([...edges].every(e => edges.has((e % x.length) * x.length + Math.floor(e / x.length)))).toBe(true);
  });

  it('ships one cited 950 nm layer restricted to the Eros inspector', async () => {
    expect(bodies.filter(b => b.shape.model?.albedo).map(b => b.id)).toEqual(['eros']);
    const body = bodies.find(b => b.id === 'eros')!;
    const model = body.shape.model!;
    const map = model.albedo!;
    expect(citationOrder(body)).toContain(model.mapsSourceId);
    expect(sources.find(s => s.id === model.mapsSourceId)?.url).toContain('astrogeology.usgs.gov/');
    expect(map.wavelengthNm).toBe(950);
    const bytes = Uint8Array.from(readFileSync('public/data/' + map.file));
    const grid = await decodeAlbedo(bytes.buffer, map);
    expect(grid).toHaveLength(1024 * 512);
    expect(grid.filter(x => !x)).toHaveLength(2414);
    expect(grid.includes(255)).toBe(true);
    await expect(decodeAlbedo(bytes.buffer.slice(0, -1), map)).rejects.toThrow();
    bytes[42] ^= 1;
    await expect(decodeAlbedo(bytes.buffer, map)).rejects.toThrow();
  });

  it('rejects a swapped, short or damaged file', async () => {
    const model = bodies.find(b => b.id === 'eros')!.shape.model!;
    const data = read('eros');
    await expect(decodeMissionShape(read('ryugu'), model)).rejects.toThrow();
    await expect(decodeMissionShape(read('itokawa'), model)).rejects.toThrow();
    await expect(decodeMissionShape(data.slice(1), model)).rejects.toThrow();
    new Uint16Array(data).fill(65535, -1);
    await expect(decodeMissionShape(data, model)).rejects.toThrow();
  });
});
