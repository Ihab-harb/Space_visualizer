import { Document, NodeIO, type Material, type Node, type vec3 } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { clearNodeTransform, dedup, flatten, join, meshopt, palette, prune, weld } from '@gltf-transform/functions';
import draco3d from 'draco3dgltf';
import { MeshoptEncoder } from 'meshoptimizer';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { BuiltModel, ModelSpec, ModelSpecs } from '../build/spacecraftModels';
import { sizeError } from '../build/spacecraftModels';
import { fetchCached } from '../lib/fetchCached';
import { withOutputLock } from '../lib/outputLock';
import { checkQuote, checkSources, pageText, type MissionsFile } from '../sources/quotedReference';

/**
 * `npm run spacecraft:models [-- --offline]`: NASA's spacecraft models as small files in metres, centred, with the antenna or the
 * Sun shield along +Z. Run `npm run spacecraft -- --offline` afterwards: it writes them into the spacecraft index.
 */
const args = process.argv.slice(2);
if (args.some(a => a !== '--offline')) throw new Error('Usage: npm run spacecraft:models -- [--offline]');
const offline = args.includes('--offline');
const RAW = path.resolve('pipeline/raw');
const DATA = 'public/data/';
const DIR = 'solar-system/spacecraft/models';
const digest = (data: string | Uint8Array): string => createHash('sha256').update(data).digest('hex');
const json = async <T>(file: string): Promise<T> => JSON.parse(await readFile(file, 'utf8')) as T;

/** Quarter and half turns about X that bring the model's front to +Z. */
const TO_FRONT = { '+y': [Math.SQRT1_2, 0, 0, Math.SQRT1_2], '-y': [-Math.SQRT1_2, 0, 0, Math.SQRT1_2], '-z': [1, 0, 0, 0] } as const;
/** New Horizons' printed parts are in inches at 1/20 scale: the dish measures 4.134 in. */
const PRINT_SCALE = 0.0254 * 20;

/** The file at the pinned commit. Its digest must match, from the cache or the network. */
async function nasaFile({ path: name, sha256 }: ModelSpec['files'][number], commit: string): Promise<Uint8Array> {
  const cached = path.join(RAW, 'spacecraft-models', `${sha256.slice(0, 16)}${path.extname(name)}`);
  let data: Uint8Array | null = await readFile(cached).catch(() => null);
  if (!data) {
    if (offline) throw new Error(`Not in the cache: ${name}`);
    const url = `https://raw.githubusercontent.com/nasa/NASA-3D-Resources/${commit}/${name.split('/').map(encodeURIComponent).join('/')}`;
    const response = await fetch(url, { signal: AbortSignal.timeout(180_000) });
    if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`);
    data = new Uint8Array(await response.arrayBuffer());
  }
  if (digest(data) !== sha256) throw new Error(`${name} is not the file that was reviewed`);
  await mkdir(path.dirname(cached), { recursive: true });
  await writeFile(cached, data);
  return data;
}

const at = (m: ArrayLike<number>, v: ArrayLike<number>): vec3 =>
  [0, 1, 2].map(a => m[a]! * v[0]! + m[4 + a]! * v[1]! + m[8 + a]! * v[2]! + m[12 + a]!) as vec3;
function* points(nodes: Iterable<Node>): Generator<vec3> {
  for (const node of nodes) for (const p of node.getMesh()?.listPrimitives() ?? []) {
    const positions = p.getAttribute('POSITION')!, m = node.getWorldMatrix(), v: number[] = [];
    for (let i = 0; i < positions.getCount(); i++) yield at(m, positions.getElement(i, v));
  }
}
const named = (doc: Document, pattern: RegExp) => doc.getRoot().listNodes().filter(n => pattern.test(n.getName()));
const span = (vs: Iterable<vec3>, axis: 0 | 1 | 2) => { let lo = Infinity, hi = -Infinity; for (const v of vs) { lo = Math.min(lo, v[axis]); hi = Math.max(hi, v[axis]); } return hi - lo; };

/** The part of each model whose size NASA publishes, in the model's own units. */
const MEASURE: Record<string, (doc: Document) => number> = {
  voyager: doc => span(points(named(doc, /^tex_02_AO$/)), 0),
  cassini: doc => span(points(named(doc, /^dish$/)), 0),
  'new-horizons': doc => span(points(named(doc, /^antenna$/)), 0),
  // Two wings end in panels, the third in the magnetometer. Twice the reach of a plain wing is the circle they sweep.
  juno: doc => { let reach = 0; for (const v of points(named(doc, /^solar_panels/))) if (v[0] < 0) reach = Math.max(reach, Math.hypot(v[0], v[2])); return 2 * reach; },
  'parker-solar-probe': doc => span([...points(doc.getRoot().listNodes())].filter(v => v[2] < -1.38 && Math.hypot(v[0], v[1]) < 2), 0),
  webb: doc => span(points(doc.getRoot().listNodes()), 2),
};

/** An STL part, with edges sharper than 30 degrees kept hard. */
function addPart(doc: Document, name: string, stl: Uint8Array, material: Material, translation: vec3, rotation: [number, number, number, number]): Node {
  const view = new DataView(stl.buffer, stl.byteOffset, stl.byteLength), count = view.getUint32(80, true);
  if (stl.byteLength !== 84 + 50 * count) throw new Error(`${name} is not a binary STL`);
  const position = new Float32Array(count * 9), normal = new Float32Array(count * 9), face = new Float32Array(count * 3);
  const around = new Map<string, number[]>();
  const key = (corner: number) => [0, 1, 2].map(a => Math.round(position[corner * 3 + a]! * 1e4)).join();
  for (let f = 0; f < count; f++) {
    for (let k = 0; k < 9; k++) position[f * 9 + k] = view.getFloat32(84 + 50 * f + 12 + 4 * k, true);
    const [a, b, c] = [0, 3, 6].map(o => position.subarray(f * 9 + o, f * 9 + o + 3)) as [Float32Array, Float32Array, Float32Array];
    const u = [b[0]! - a[0]!, b[1]! - a[1]!, b[2]! - a[2]!], w = [c[0]! - a[0]!, c[1]! - a[1]!, c[2]! - a[2]!];
    // Not normalized: a larger face counts for more.
    face.set([u[1]! * w[2]! - u[2]! * w[1]!, u[2]! * w[0]! - u[0]! * w[2]!, u[0]! * w[1]! - u[1]! * w[0]!], f * 3);
    for (let k = 0; k < 3; k++) { const id = key(f * 3 + k); (around.get(id) ?? around.set(id, []).get(id)!).push(f); }
  }
  const size = (f: number) => Math.hypot(face[f * 3]!, face[f * 3 + 1]!, face[f * 3 + 2]!) || 1;
  for (let f = 0; f < count; f++) for (let k = 0; k < 3; k++) {
    const sum = [0, 0, 0];
    for (const g of around.get(key(f * 3 + k))!) {
      const cos = (face[f * 3]! * face[g * 3]! + face[f * 3 + 1]! * face[g * 3 + 1]! + face[f * 3 + 2]! * face[g * 3 + 2]!) / size(f) / size(g);
      if (g === f || cos > Math.cos(Math.PI / 6)) for (let a = 0; a < 3; a++) sum[a]! += face[g * 3 + a]!;
    }
    const length = Math.hypot(...sum) || 1;
    normal.set(sum.map(x => x / length), f * 9 + k * 3);
  }
  const buffer = doc.getRoot().listBuffers()[0] ?? doc.createBuffer();
  const attribute = (array: Float32Array<ArrayBuffer>) => doc.createAccessor().setType('VEC3').setArray(array).setBuffer(buffer);
  const primitive = doc.createPrimitive().setAttribute('POSITION', attribute(position)).setAttribute('NORMAL', attribute(normal)).setMaterial(material);
  return doc.createNode(name).setMesh(doc.createMesh().addPrimitive(primitive)).setTranslation(translation).setRotation(rotation);
}

/** NASA's assembly sheet: the antenna stands on the top deck, the power source on the dowel hole at the narrow end. */
function assembleNewHorizons([body, rtg, antenna]: Uint8Array[]): Document {
  const doc = new Document();
  const material = (name: string, color: [number, number, number], metal: number, rough: number) =>
    doc.createMaterial(name).setBaseColorFactor([...color, 1]).setMetallicFactor(metal).setRoughnessFactor(rough);
  const scene = doc.createScene();
  scene.addChild(addPart(doc, 'body', body!, material('gold foil', [0.83, 0.55, 0.2], 0.75, 0.42), [0, 0, 0], [0, 0, 0, 1]));
  scene.addChild(addPart(doc, 'rtg', rtg!, material('black', [0.05, 0.05, 0.055], 0.2, 0.6), [0, 0.823, -1.847], [-Math.SQRT1_2, 0, 0, Math.SQRT1_2]));
  scene.addChild(addPart(doc, 'antenna', antenna!, material('white', [0.82, 0.82, 0.8], 0, 0.6), [0, 1.7, 0], [0, 0, 0, 1]));
  return doc;
}

await withOutputLock(path.resolve(DATA + DIR), 'spacecraft models', async () => {
  const specs = await json<ModelSpecs>('pipeline/reference/spacecraft-models.json');
  const shared = [...(await json<MissionsFile>('pipeline/reference/missions.json')).sources, ...(await json<ModelSpecs>('pipeline/reference/spacecraft.json')).sources];
  const sources = new Map([...shared, ...specs.sources].map(s => [s.id, s]));
  const errors: string[] = [];
  const page = async (sourceId: string) => {
    const source = sources.get(sourceId);
    if (!source) throw new Error(`No source ${sourceId}`);
    checkSources([source], errors);
    return pageText((await fetchCached(source.url, `ref-${sourceId}.html`, { offline, rawDir: RAW, log: m => console.warn(m) })).text);
  };
  const quote = async (sourceId: string, text: string, where: string) => {
    checkQuote(text, await page(sourceId), sourceId, where, errors);
  };
  for (const { id, sourceId, size, released } of specs.models) {
    const name = sources.get(sourceId)?.title.split(',')[0] ?? '';
    if (!(await page(sourceId)).includes(name)) errors.push(`${id}: the page does not name ${name}`);
    // The press kit is a PDF, which the check cannot read.
    if (!size.readByHand) await quote(size.sourceId, size.quote, `${id} size`);
    if (released) await quote(released.sourceId, released.quote, `${id} release`);
  }
  if (errors.length) throw new Error(errors.join('\n'));

  await MeshoptEncoder.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'draco3d.decoder': await draco3d.createDecoderModule(), 'meshopt.encoder': MeshoptEncoder });
  await mkdir(DATA + DIR, { recursive: true });
  const built: Record<string, BuiltModel> = {};
  for (const spec of specs.models) {
    const files = await Promise.all(spec.files.map(f => nasaFile(f, specs.commit)));
    const printed = spec.files.length > 1;
    const doc = printed ? assembleNewHorizons(files) : await io.readBinary(files[0]!);
    const root = doc.getRoot(), scene = root.getDefaultScene() ?? root.listScenes()[0]!;
    const unit = printed ? PRINT_SCALE : 1;
    const measuredM = MEASURE[spec.id]!(doc) * unit;
    if (sizeError(measuredM, spec.size.metres) > 0.05) throw new Error(`${spec.id}: ${spec.size.part} is ${measuredM.toFixed(2)} m, published ${spec.size.metres} m`);

    // Metres, front along +Z.
    const turned = doc.createNode().setRotation([...TO_FRONT[spec.front]]).setScale([unit, unit, unit]);
    for (const child of scene.listChildren()) turned.addChild(child);
    scene.addChild(turned);
    // Only a part that leaves keeps its name, so that everything else can be joined.
    for (const node of root.listNodes()) {
      node.setName(spec.released && node.getMesh() && /_h$/.test(node.getName()) ? spec.released.part : '');
      node.getMesh()?.setName(node.getName());
    }
    for (const animation of root.listAnimations()) animation.dispose();
    // The files are packed again below, in a form that needs a much smaller decoder.
    for (const extension of root.listExtensionsUsed()) if (extension.extensionName === 'KHR_draco_mesh_compression') extension.dispose();
    await doc.transform(flatten(), dedup());
    for (const node of root.listNodes()) clearNodeTransform(node);
    await doc.transform(weld(), palette({ min: 3 }), join({ keepNamed: true }), prune());

    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    const nodes = scene.listChildren();
    for (const v of points(nodes)) v.forEach((x, a) => { lo[a] = Math.min(lo[a]!, x); hi[a] = Math.max(hi[a]!, x); });
    const centre = lo.map((x, a) => (x + hi[a]!) / 2) as vec3;
    for (const node of nodes) node.setTranslation(centre.map(x => -x) as vec3);
    let radiusM = 0;
    for (const v of points(nodes)) radiusM = Math.max(radiusM, Math.hypot(...v));
    let triangles = 0;
    for (const mesh of root.listMeshes()) for (const p of mesh.listPrimitives()) triangles += (p.getIndices() ?? p.getAttribute('POSITION')!).getCount() / 3;
    await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
    const data = await io.writeBinary(doc), file = `${DIR}/${spec.id}.glb`;
    await writeFile(DATA + file, data);
    built[spec.id] = { file, sha256: digest(data), bytes: data.byteLength, triangles, radiusM: Number(radiusM.toFixed(2)), measuredM: Number(measuredM.toFixed(3)) };
    console.log(`${spec.id}: ${(data.byteLength / 1024).toFixed(0)} KB, ${triangles} triangles, ${root.listMeshes().reduce((n, m) => n + m.listPrimitives().length, 0)} draws, reach ${radiusM.toFixed(1)} m, ${spec.size.part} ${measuredM.toFixed(2)} m (published ${spec.size.metres} m)`);
  }
  await writeFile('pipeline/reference/spacecraft-models-built.json', JSON.stringify(built, null, 2) + '\n');
  console.log(`Wrote ${Object.keys(built).length} models, ${Object.values(built).reduce((n, b) => n + b.bytes, 0)} bytes.`);
});
