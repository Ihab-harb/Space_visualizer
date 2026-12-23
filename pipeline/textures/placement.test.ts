import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import sharp from 'sharp';
import { beforeAll, describe, expect, it } from 'vitest';
import { surfaceDirection } from '../../src/core/frames/surfacePoint';
import { uvForLonLat } from '../../src/scene/materials/bodyUniforms';
import type { Vec3 } from '../../src/core/math/vec3';

/**
 * Placement guards: named features from the committed details files must land on the right
 * spot of each committed 1k map, under the app's convention (longitude 0 at the centre column,
 * east to the right, see uvForLonLat). Positions come only from the details files, by name.
 * Each guard states a physical prior (what the feature is) before any measuring, and the disc is
 * sized from the feature's own diameter, so a mirrored or half-turned map would fail it.
 */

type Body = 'mercury' | 'venus' | 'moon' | 'mars' | 'io' | 'europa' | 'ganymede' | 'callisto' | 'mimas' | 'enceladus' | 'titan' | 'iapetus' | 'triton' | 'phobos' | 'pluto' | 'charon' | 'ceres' | 'vesta';
/** `prior` is what the feature is, known before looking at the map. */
type Guard = { name: string; expect: 'darker' | 'brighter'; prior: string; diameterKm?: number };

const MAPS: Record<Body, string> = {
  pluto: 'public/textures/pluto/color_1k.webp',
  charon: 'public/textures/charon/color_1k.webp',
  ceres: 'public/textures/ceres/color_1k.webp',
  vesta: 'public/textures/vesta/color_1k.webp',
  io: 'public/textures/io/color_1k.webp',
  europa: 'public/textures/europa/color_1k.webp',
  ganymede: 'public/textures/ganymede/color_1k.webp',
  callisto: 'public/textures/callisto/color_1k.webp',
  mimas: 'public/textures/mimas/color_1k.webp',
  enceladus: 'public/textures/enceladus/color_1k.webp',
  titan: 'public/textures/titan/color_1k.webp',
  iapetus: 'public/textures/iapetus/color_1k.webp',
  triton: 'public/textures/triton/color_1k.webp',
  phobos: 'public/textures/phobos/color_1k.webp',
  mercury: 'public/textures/mercury/color_1k.webp',
  venus: 'public/textures/venus/radar_1k.webp',
  moon: 'public/textures/moon/color_1k.webp',
  mars: 'public/textures/mars/color_1k.webp',
};

const GUARDS = {
  io: [
    { name: 'Loki Patera', expect: 'darker', prior: 'dark volcanic floor' },
  ],
  europa: [
    { name: 'Pwyll', expect: 'darker', prior: 'dark inner ejecta surrounded by bright rays' },
  ],
  ganymede: [
    { name: 'Galileo Regio', expect: 'darker', prior: 'ancient dark terrain' },
    { name: 'Osiris', expect: 'brighter', prior: 'bright ejecta rays' },
  ],
  callisto: [
    { name: 'Valhalla', expect: 'brighter', prior: 'bright central 600 km of the multiring basin', diameterKm: 600 },
  ],
  titan: [
    { name: 'Xanadu', expect: 'brighter', prior: 'bright near-infrared terrain' },
  ],
  moon: [
    { name: 'Mare Crisium', expect: 'darker', prior: 'a mare: dark basalt plain among bright highlands' },
    { name: 'Mare Moscoviense', expect: 'darker', prior: 'a mare: dark basalt plain among bright highlands' },
    { name: 'Mare Orientale', expect: 'darker', prior: 'a mare: dark basalt plain among bright highlands' },
    { name: 'Tycho', expect: 'brighter', prior: 'young rayed craters are bright' },
  ],
  mars: [
    { name: 'Syrtis Major Planum', expect: 'darker', prior: 'the classical dark albedo feature' },
    { name: 'Hellas Planitia', expect: 'brighter', prior: 'a bright basin floor (dust and frost)' },
    { name: 'Argyre Planitia', expect: 'brighter', prior: 'a bright basin floor (dust and frost)' },
  ],
  mercury: [
    { name: 'Nathair Facula', expect: 'brighter', prior: 'a facula is a bright spot by definition' },
    { name: 'Hokusai', expect: 'brighter', prior: 'young rayed craters are bright' },
  ],
  venus: [
    { name: 'Ovda Regio', expect: 'brighter', prior: 'highland regio: rough terrain, radar-bright' },
    { name: 'Atla Regio', expect: 'brighter', prior: 'highland regio: rough terrain, radar-bright' },
    { name: 'Beta Regio', expect: 'brighter', prior: 'highland regio: rough terrain, radar-bright' },
    { name: 'Maxwell Montes', expect: 'brighter', prior: 'mountain belts are rough and radar-bright' },
  ],
} satisfies Partial<Record<Body, Guard[]>>;

/** Disc radius, ring inner and ring outer radius, each as a fraction of the feature's angular radius. */
const DISC_FRACTION = 0.6;
const RING_INNER = 1.3;
const RING_OUTER = 2.0;
/** Minimum disc-minus-ring mean luminance (0 to 1) that counts as a clear signal. */
const MIN_CONTRAST = 0.03;

type Gray = { data: Uint8Array; w: number; h: number };
type Feature = { name: string; latDeg: number; lonDegE: number; diameterKm: number };
const radiiKm = new Map<Body, number>();

const images = new Map<Body, Gray>();
const features = new Map<Body, Feature[]>();

async function loadGray(path: string): Promise<Gray> {
  const { data, info } = await sharp(resolve(path)).greyscale().raw().toBuffer({ resolveWithObject: true });
  return { data: new Uint8Array(data), w: info.width, h: info.height };
}

function loadFeatures(body: Body): Feature[] {
  const d = JSON.parse(readFileSync(resolve(`public/data/solar-system/details/${body}.json`), 'utf8')) as {
    features?: { items: Feature[] };
    landmarks?: Feature[];
  };
  return [...(d.features?.items ?? []), ...(d.landmarks ?? [])];
}

function bodyRadiusKm(body: Body): number {
  const d = JSON.parse(readFileSync(resolve('public/data/solar-system/bodies.json'), 'utf8')) as {
    bodies: { id: string; shape: { equatorialRadiusKm: number } }[];
  };
  return d.bodies.find((b) => b.id === body)!.shape.equatorialRadiusKm;
}

function dot(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

/**
 * Mean of `value(luminance)` (luminance 0 to 1) over the disc (angle <= disc) and the ring (ringIn < angle <= ringOut), angles
 * in degrees. The default value is the luminance itself.
 */
function measure(
  img: Gray, latDeg: number, lonDegE: number, discDeg: number, ringInDeg: number, ringOutDeg: number,
  value: (g: number) => number = (g) => g,
): { disc: number; ring: number } {
  const [u, v] = uvForLonLat(lonDegE, latDeg);
  const cx = u * img.w;
  const cy = (1 - v) * img.h;
  const centre = surfaceDirection(latDeg, lonDegE);
  const cos = (d: number): number => Math.cos((d * Math.PI) / 180);
  const cosDisc = cos(discDeg);
  const cosIn = cos(ringInDeg);
  const cosOut = cos(ringOutDeg);
  const pxPerDeg = img.w / 360;
  const dy = Math.ceil(ringOutDeg * pxPerDeg) + 1;
  const dx = Math.ceil((ringOutDeg * pxPerDeg) / Math.max(0.05, cos(Math.min(89, Math.abs(latDeg) + ringOutDeg)))) + 1;
  let ds = 0, dn = 0, rs = 0, rn = 0;
  for (let py = Math.max(0, Math.floor(cy) - dy); py <= Math.min(img.h - 1, Math.floor(cy) + dy); py++) {
    for (let px0 = Math.floor(cx) - dx; px0 <= Math.floor(cx) + dx; px0++) {
      const px = ((px0 % img.w) + img.w) % img.w;
      const lon = ((px + 0.5) / img.w - 0.5) * 360;
      const lat = (1 - (py + 0.5) / img.h - 0.5) * 180;
      const c = dot(centre, surfaceDirection(lat, lon));
      const g = value(img.data[py * img.w + px]! / 255);
      if (c >= cosDisc) { ds += g; dn++; }
      else if (c >= cosOut && c < cosIn) { rs += g; rn++; }
    }
  }
  if (dn === 0 || rn === 0) throw new Error('empty disc or ring');
  return { disc: ds / dn, ring: rs / rn };
}

/** Angular radius of a feature in degrees, from its diameter and the body's equatorial radius. */
function angularRadiusDeg(body: Body, f: Feature): number {
  return ((f.diameterKm / 2) / radiiKm.get(body)!) * (180 / Math.PI);
}

function contrast(body: Body, g: Guard, lonMap: (lon: number) => number): number {
  const f = features.get(body)!.find((x) => x.name === g.name);
  if (!f) throw new Error(`${g.name} not found in ${body} details`);
  const a = angularRadiusDeg(body, { ...f, diameterKm: g.diameterKm ?? f.diameterKm });
  const m = measure(images.get(body)!, f.latDeg, lonMap(f.lonDegE), DISC_FRACTION * a, RING_INNER * a, RING_OUTER * a);
  return m.disc - m.ring;
}

function passes(g: Guard, c: number): boolean {
  return g.expect === 'darker' ? c <= -MIN_CONTRAST : c >= MIN_CONTRAST;
}

const BODIES = Object.keys(GUARDS) as (keyof typeof GUARDS)[];

beforeAll(async () => {
  for (const b of Object.keys(MAPS) as Body[]) {
    images.set(b, await loadGray(MAPS[b]));
    features.set(b, loadFeatures(b));
    radiiKm.set(b, bodyRadiusKm(b));
  }
});

/**
 * Earth has no Gazetteer sizes, so its guard uses a small fixed disc and a land-or-water prior instead of a size-scaled
 * contrast. On the 1k colour map open ocean and the Great Lakes are near black; land and ice are brighter. Each guard
 * states where the landmark is and what lies at its mirrored and half-turned longitudes. Measured (radius 0.4 degrees):
 * none of the United States or Antarctic landmarks has water at its half-turned longitude, so at first the half-turn was
 * caught by Lake Superior alone. With landmarks worldwide (Task 12), Hudson Bay (water, land at both transforms) and
 * Mount Fuji (land, open ocean at both transforms) catch the mirror and the half-turn as well. Task 13 added Uluru (land
 * 0.00 water; mirrored 1.00; half-turned 0.00), one more guard on the mirror, with its
 * mirrored point in the open South Pacific.
 */
const EARTH_MAP = 'public/textures/earth/color_1k.webp';
/** Disc radius in degrees (about 45 km): inside the Island of Hawaiʻi and inside Lake Superior. */
const EARTH_DISC_DEG = 0.4;
/** A pixel darker than this is water. */
const WATER_LUMINANCE = 0.08;
/** Water share of the disc: at least WATER_SHARE is water, at most 1 - WATER_SHARE is land. */
const WATER_SHARE = 0.75;
type EarthGuard = { name: string; expect: 'water' | 'land'; prior: string };
const EARTH_GUARDS: EarthGuard[] = [
  { name: 'Lake Superior', expect: 'water', prior: 'open water, the largest freshwater lake by area; its mirrored (87.8° E) and half-turned (92.2° E) longitudes at 47.5° N are inland Asia, dry land' },
  { name: 'McMurdo Dry Valleys', expect: 'land', prior: 'ice-free land in Victoria Land; its mirrored longitude (162° W at 77.5° S) is the open Ross Sea; its half-turn is the ice sheet' },
  { name: 'Mauna Loa', expect: 'land', prior: 'a volcano covering half the Island of Hawaiʻi; its mirrored longitude (155.6° E at 19.5° N) is open Pacific; its half-turn is the Sahara' },
  { name: 'Hudson Bay', expect: 'water', prior: 'an inland sea of more than 1.2 million square kilometres; its mirrored (86° E) and half-turned (94° E) longitudes at 60° N are central Siberia, dry land' },
  { name: 'Mount Fuji', expect: 'land', prior: 'a volcano on Honshu, about 110 km west-southwest of Tokyo; its mirrored longitude (138.7° W at 35.4° N) is the open North Pacific and its half-turn (41.3° W) the open North Atlantic' },
  { name: 'Uluru', expect: 'land', prior: 'a rock in the dry centre of the Australian continent, far from any coast; its mirrored longitude (131.0° W at 25.3° S) is the open South Pacific; its half-turn (49.0° W) is the coast of southern Brazil, land, so it catches the mirror only' },
];
let earthImage: Gray;
let earthLandmarks: Feature[];

function waterShare(g: EarthGuard, lonMap: (lon: number) => number): number {
  const f = earthLandmarks.find((x) => x.name === g.name);
  if (!f) throw new Error(`${g.name} not found in earth details`);
  const r = EARTH_DISC_DEG;
  return measure(earthImage, f.latDeg, lonMap(f.lonDegE), r, 2 * r, 3 * r, (lum) => (lum < WATER_LUMINANCE ? 1 : 0)).disc;
}
const earthPasses = (g: EarthGuard, share: number): boolean => (g.expect === 'water' ? share >= WATER_SHARE : share <= 1 - WATER_SHARE);

describe('Earth placement guards (land against water)', () => {
  beforeAll(async () => {
    earthImage = await loadGray(EARTH_MAP);
    earthLandmarks = (JSON.parse(readFileSync(resolve('public/data/solar-system/details/earth.json'), 'utf8')) as { landmarks: Feature[] }).landmarks;
  });
  it('earth: pins land on the picture', () => {
    for (const g of EARTH_GUARDS) {
      const s = waterShare(g, (lon) => lon);
      expect(earthPasses(g, s), `${g.name} should be ${g.expect}, water share ${s.toFixed(2)}`).toBe(true);
    }
  });
  // At least two guards catch each transform, so neither rests on one landmark.
  it('earth: a mirrored longitude would be caught', () => {
    expect(EARTH_GUARDS.filter((g) => !earthPasses(g, waterShare(g, (lon) => 360 - lon))).length).toBeGreaterThan(1);
  });
  it('earth: a half-turn shift would be caught', () => {
    expect(EARTH_GUARDS.filter((g) => !earthPasses(g, waterShare(g, (lon) => lon + 180))).length).toBeGreaterThan(1);
  });
});

describe('placement guards on the committed maps', () => {
  for (const body of BODIES) {
    it(`${body}: pins land on the picture`, () => {
      for (const g of GUARDS[body]) {
        const c = contrast(body, g, (lon) => lon);
        expect(passes(g, c), `${g.name} should be ${g.expect}, contrast ${c.toFixed(3)}`).toBe(true);
      }
    });
    it(`${body}: a mirrored longitude would be caught`, () => {
      const failing = GUARDS[body].filter((g) => !passes(g, contrast(body, g, (lon) => 360 - lon)));
      expect(failing.length).toBeGreaterThan(0);
    });
    it(`${body}: a half-turn shift would be caught`, () => {
      const failing = GUARDS[body].filter((g) => !passes(g, contrast(body, g, (lon) => lon + 180)));
      expect(failing.length).toBeGreaterThan(0);
    });
  }
});


// The plains are smooth relative to the highlands. Comparing two terrain types also works
// for hemisphere-scale regions whose Gazetteer record has no useful crater-like diameter.
it('places the radar-dark Venus plains below Maxwell Montes in brightness', () => {
  const brightness = (name: string) => {
    const f = features.get('venus')!.find((item) => item.name === name)!;
    return measure(images.get('venus')!, f.latDeg, f.lonDegE, 2, 3, 4).disc;
  };
  for (const plain of ['Niobe Planitia', 'Guinevere Planitia']) {
    expect(brightness('Maxwell Montes') - brightness(plain), plain).toBeGreaterThan(MIN_CONTRAST);
  }
});

it('places the dark Cassini Regio on the leading hemisphere of Iapetus', () => {
  const f = features.get('iapetus')!.find((item) => item.name === 'Cassini Regio')!;
  const brightness = (lon: number) => measure(images.get('iapetus')!, f.latDeg, lon, 10, 13, 20).disc;
  for (const other of [-f.lonDegE, f.lonDegE + 180]) {
    expect(brightness(other) - brightness(f.lonDegE)).toBeGreaterThan(MIN_CONTRAST);
  }
});

// Independently decoded official TIFFs, reduced to 360 x 180 by box averaging.
// The four New Horizons and Dawn grids use the labelled unsigned bytes directly, excluding zero fill.
// The fixture records a 5 x 5 grid around each named feature. Grid cells are one degree
// wide, ordered south to north, west to east. The step is smaller near the south pole.
const terrainSamples = JSON.parse(readFileSync(resolve('pipeline/fixtures/labels/terrain-samples.json'), 'utf8')) as
  Record<'mimas' | 'phobos' | 'enceladus' | 'triton' | 'pluto' | 'charon' | 'ceres' | 'vesta', { feature: string; stepDeg: number; gray: number[] }>;

for (const body of Object.keys(terrainSamples) as (keyof typeof terrainSamples)[]) {
  it(`${body}: preserves the source terrain around ${terrainSamples[body].feature} and rejects both longitude errors`, async () => {
    const sample = terrainSamples[body];
    const f = features.get(body)!.find((item) => item.name === sample.feature)!;
    const cells = await sharp(MAPS[body]).greyscale().resize(360, 180).raw().toBuffer();
    function error(mapLongitude: (cell: number) => number): number {
      let sum = 0;
      for (const [i, gray] of sample.gray.entries()) {
        const lon = Math.floor(f.lonDegE) + (i % 5 - 2) * sample.stepDeg;
        const lat = Math.floor(f.latDeg) + (Math.floor(i / 5) - 2) * sample.stepDeg;
        const column = ((mapLongitude(lon) + 180) % 360 + 360) % 360;
        sum += Math.abs(cells[(89 - lat) * 360 + column]! - gray);
      }
      return sum / (sample.gray.length * 255);
    }
    expect(sample.gray).toHaveLength(25);
    expect(error((lon) => lon)).toBeLessThan(MIN_CONTRAST);
    expect(error((lon) => -lon - 1)).toBeGreaterThan(MIN_CONTRAST);
    expect(error((lon) => lon + 180)).toBeGreaterThan(MIN_CONTRAST);
  });
}

for (const body of ['pluto', 'charon'] as const) {
  it(body + ': distinguishes the unseen south from mapped northern terrain at both resolutions', async () => {
    for (const tier of ['1k', '2k']) {
      const { data, w, h } = await loadGray(MAPS[body].replace('1k', tier));
      const row = (lat: number) => {
        const start = Math.floor((90 - lat) * h / 180) * w;
        return data.slice(start, start + w);
      };
      expect(row(-65).every(v => Math.abs(v - 74) <= 2)).toBe(true);
      expect(new Set(row(30)).size).toBeGreaterThan(40);
    }
  });
}
