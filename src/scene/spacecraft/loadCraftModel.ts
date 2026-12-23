import type { Group } from 'three';

const files = new Map<string, Promise<Group>>();

/** One download for each file, shared by the two Voyagers. The loader itself comes with the first model. A failure can be tried again. */
export function loadCraftModel(file: string): Promise<Group> {
  const known = files.get(file);
  if (known) return known;
  const loading = (async () => {
    const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([
      import('three/addons/loaders/GLTFLoader.js'), import('three/addons/libs/meshopt_decoder.module.js'),
    ]);
    const { scene } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`${import.meta.env.BASE_URL}data/${file}`);
    return scene;
  })();
  files.set(file, loading);
  loading.catch(() => files.delete(file));
  return loading;
}
