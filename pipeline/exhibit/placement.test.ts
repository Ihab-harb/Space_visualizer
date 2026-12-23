import { readFileSync } from 'node:fs';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { exhibitSphere, faceCentroidLonLat, vertexLonLat } from '../../src/core/exhibit/icosphere';
import { ExhibitModelSchema } from '../../src/core/exhibit/schema';
import { surfaceDirection } from '../../src/core/frames/surfacePoint';
import { angleBetween } from '../../src/core/math/vec3';
import { COLOUR_GUARD, colourAgreement, modelSampler, reliefAgreement, type Transform } from './guards';
import { boxAverage, GRID } from './grids';
import { srgb8ToOklab } from './oklab';

const sphere = exhibitSphere();
const rocky = ['mercury', 'venus', 'earth', 'moon', 'mars'] as const;
const mosaics = ['pluto', 'charon', 'ceres', 'vesta'] as const;
const giant = ['jupiter', 'saturn', 'uranus', 'neptune'] as const;
const allTransforms: Transform[] = ['none', 'mirror', 'halfTurn', 'flip'];
type Id = typeof rocky[number] | typeof giant[number] | typeof mosaics[number];

function readModel(id: Id) {
  return ExhibitModelSchema.parse(JSON.parse(readFileSync(`public/data/solar-system/exhibit/${id}.json`, 'utf8')));
}

async function readMap(id: Id, kind: 'color' | 'radar' | 'normal') {
  const file = `public/textures/${id}/${kind}_1k.webp`;
  const { info, data } = await sharp(file).toColourspace('srgb').removeAlpha().raw().toBuffer({ resolveWithObject: true });
  expect(info.channels).toBe(3);
  return { width: info.width, height: info.height, rgb: data };
}

function checkScores(id: Id, metric: string, scores: [Transform, number][], limits?: typeof COLOUR_GUARD) {
  if (process.env.EXHIBIT_MEASURE) console.log(id, metric, JSON.stringify(Object.fromEntries(scores)));
  const correct = scores.find(([transform]) => transform === 'none')![1];
  for (const [transform, score] of scores) {
    const label = `${id} ${metric} ${transform}`;
    if (transform !== 'none') expect(score, label).toBeLessThan(correct);
    if (limits) {
      if (transform === 'none') expect(score, label).toBeGreaterThanOrEqual(limits.trueMin);
      else expect(score, label).toBeLessThanOrEqual(limits.transformedMax);
    }
  }
}

function midpoint(value: number) {
  return { trueMin: value, transformedMax: value };
}

// Average each component over one Exhibit input cell before comparing the coarse slopes.
function cellNormals({ width, height, rgb }: Awaited<ReturnType<typeof readMap>>) {
  const cells = GRID.width * GRID.height;
  const means = new Uint8Array(3 * cells);
  for (let c = 0; c < 3; c++) {
    const component = Float32Array.from({ length: width * height }, (_, i) => rgb[i * 3 + c]!);
    const average = boxAverage(component, width, height, GRID.width, GRID.height, () => false);
    average.forEach((value, i) => { means[3 * i + c] = Math.round(value); });
  }
  return { ...GRID, rgb: means };
}

describe('Exhibit alignment with the committed 1k maps', () => {
  for (const id of [...rocky, ...giant]) {
    it(`${id} face colours follow the mapped surface`, async () => {
      const model = readModel(id);
      const { width, height, rgb } = await readMap(id, id === 'venus' ? 'radar' : 'color');
      const luma = Float32Array.from({ length: width * height }, (_, i) =>
        srgb8ToOklab(rgb[3 * i]!, rgb[3 * i + 1]!, rgb[3 * i + 2]!)[0]);
      const transforms: Transform[] = (rocky as readonly Id[]).includes(id) ? allTransforms : ['none', 'flip'];
      const scores = (values: Float32Array, w: number): [Transform, number][] => transforms.map(t =>
        [t, colourAgreement(modelSampler(model, sphere, t), { width: w, height, luma: values }, sphere)]);
      if (id === 'jupiter') {
        checkScores(id, 'colour', scores(luma, width));
        const rowMeans = new Float32Array(height);
        for (let y = 0; y < height; y++) {
          const row = luma.subarray(y * width, (y + 1) * width);
          rowMeans[y] = row.reduce((sum, l) => sum + l, 0) / width;
        }
        checkScores(id, 'zonal', scores(rowMeans, 1), midpoint(0.8072));
      } else {
        checkScores(id, 'colour', scores(luma, width), id === 'venus' ? midpoint(0.4228) : COLOUR_GUARD);
      }
    });
  }
  for (const id of ['mercury', 'earth', 'moon', 'mars'] as const) {
    it(`${id} height gradients follow the mapped normals`, async () => {
      const model = readModel(id);
      const map = await readMap(id, 'normal');
      const scores = (ref: Parameters<typeof reliefAgreement>[1]): [Transform, number][] => allTransforms.map(t =>
        [t, reliefAgreement(modelSampler(model, sphere, t), ref, sphere)]);
      if (id === 'mercury' || id === 'moon') {
        checkScores(id, 'relief', scores(map));
        checkScores(id, 'cell-relief', scores(cellNormals(map)), midpoint(id === 'mercury' ? 0.2610 : 0.2350));
      } else {
        checkScores(id, 'relief', scores(map), midpoint(id === 'earth' ? 0.2367 : 0.2505));
      }
    });
  }
});

function distance(lat: number, lon: number, targetLat: number, targetLon: number) {
  return angleBetween(surfaceDirection(lat, lon), surfaceDirection(targetLat, targetLon)) * 180 / Math.PI;
}

describe('Exhibit named features', () => {
  for (const id of mosaics) {
    it(id + ' uses the registered surface mosaic without invented relief', async () => {
      const model = readModel(id);
      expect(model.illustrative).toBe(false);
      expect(model.heightsM).toBeNull();
      const samples = JSON.parse(readFileSync('pipeline/fixtures/labels/terrain-samples.json', 'utf8'));
      expect(model.provenance.inputs).toEqual([
        expect.objectContaining({ product: id + '-color', sha256: samples[id].sourceSha256 }),
      ]);
      const { width, height, rgb } = await readMap(id, 'color');
      const luma = Float32Array.from({ length: width * height }, (_, i) =>
        srgb8ToOklab(rgb[3 * i]!, rgb[3 * i + 1]!, rgb[3 * i + 2]!)[0]);
      const scores: [Transform, number][] = allTransforms.map(t =>
        [t, colourAgreement(modelSampler(model, sphere, t), { width, height, luma }, sphere)]);
      // Across the four raw-lightness checks, the weakest correct correlation was 0.850
      // and the strongest transformed one was 0.625. Keep a margin on both sides.
      checkScores(id, 'mosaic', scores, { trueMin: 0.8, transformedMax: 0.7 });
      if (id === 'pluto' || id === 'charon') {
        const sampler = modelSampler(model, sphere, 'none');
        for (let lon = -180; lon < 180; lon += 10) {
          expect(sampler.noData(-65, lon)).toBe(true);
          expect(sampler.noData(30, lon)).toBe(false);
        }
      }
    });
  }
  for (const id of ['mars', 'venus', 'moon'] as const) {
    it(`${id} relief extremum falls in the cited region`, () => {
      const model = readModel(id);
      const transforms = id === 'mars' ? allTransforms : allTransforms.filter(t => t !== 'mirror');
      for (const t of transforms) {
        const sampler = modelSampler(model, sphere, t);
        let extreme = -Infinity, selected = 0;
        for (let i = 0; i < sphere.positions.length / 3; i++) {
          const { lonDeg, latDeg } = vertexLonLat(sphere, i);
          const value = sampler.height(latDeg, lonDeg) * (id === 'moon' ? -1 : 1);
          if (value > extreme) { extreme = value; selected = i; }
        }
        const { lonDeg, latDeg } = vertexLonLat(sphere, selected);
        const inRegion = id === 'mars' ? distance(latDeg, lonDeg, 18.65, -133.8) <= 6
          : id === 'venus' ? distance(latDeg, lonDeg, 65.2, 3.3) <= 8
            : latDeg >= -75 && latDeg <= -15 && (lonDeg >= 150 || lonDeg <= -130);
        expect(inRegion, `${id} ${t} extremum at (${lonDeg}, ${latDeg})`).toBe(t === 'none');
      }
    });
  }
  it('the nearest Earth vertex to the central Pacific is at sea level', () => {
    const sampler = modelSampler(readModel('earth'), sphere, 'none');
    let nearest = 0, minDistance = Infinity;
    for (let i = 0; i < sphere.positions.length / 3; i++) {
      const { latDeg, lonDeg } = vertexLonLat(sphere, i);
      const separation = distance(latDeg, lonDeg, 0, -160);
      if (separation < minDistance) { nearest = i; minDistance = separation; }
    }
    const { latDeg, lonDeg } = vertexLonLat(sphere, nearest);
    expect(sampler.height(latDeg, lonDeg)).toBe(0);
  });
  it('Uranus leaves the unseen southern latitudes grey and retains its mapped north', () => {
    const sampler = modelSampler(readModel('uranus'), sphere, 'none');
    for (let f = 0; f < sphere.faces.length / 3; f++) {
      const { latDeg, lonDeg } = faceCentroidLonLat(sphere, f);
      if (latDeg < -5 || (latDeg > 5 && latDeg < 80)) {
        const unmapped = sampler.noData(latDeg, lonDeg);
        if (unmapped !== (latDeg < -5)) throw Error(`Unexpected Uranus coverage at latitude ${latDeg}`);
      }
    }
  });
});
