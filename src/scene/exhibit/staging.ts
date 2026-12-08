import { DirectionalLight, Group, type Texture } from 'three';
import { add, cross, length, normalize, scale, type Vec3 } from '../../core/math/vec3';
import type { Stage } from '../../state/exhibitStage';

export const STAGE_SIZES = {
  globeRadius: 1.12, standClearance: 1.12, pedestalHeight: 0.55, topRadius: 0.5, baseRadius: 0.85,
  cradleRadius: 0.62, floorDepth: 1.6, shadowExtent: 2.2, lightDistance: 6, shadowNear: 1, shadowFar: 12,
} as const;

export const BACKDROP = { top: '#2a2622', bottom: '#07070a' } as const;
export const STUDIO_LIGHTS = {
  key: { yaw: -40, pitch: 35, intensity: 1 },
  fill: { yaw: 40, pitch: 10, intensity: 0.35 },
  rim: { yaw: 180, pitch: 20, intensity: 0.6 },
} as const;

export function studioLightDirs(toCameraWorld: Vec3, upWorld: Vec3) {
  const forward = normalize(toCameraWorld);
  let right = cross(upWorld, forward);
  if (length(right) < 1e-8) right = cross(Math.abs(forward[2]) < 0.9 ? [0, 0, 1] : [0, 1, 0], forward);
  right = normalize(right);
  const up = cross(forward, right);
  function direction(light: { yaw: number; pitch: number }): Vec3 {
    const yaw = light.yaw * Math.PI / 180, pitch = light.pitch * Math.PI / 180;
    return add(scale(up, Math.sin(pitch)), scale(add(scale(forward, Math.cos(yaw)), scale(right, Math.sin(yaw))), Math.cos(pitch)));
  }
  return { key: direction(STUDIO_LIGHTS.key), fill: direction(STUDIO_LIGHTS.fill), rim: direction(STUDIO_LIGHTS.rim) };
}

export function stagedHides(stage: Stage | null, bodyId: string, exploredId: string | null) {
  return stage !== null && bodyId !== exploredId;
}

export function createStudioRig() {
  const group = new Group();
  const key = new DirectionalLight(0xffffff, STUDIO_LIGHTS.key.intensity);
  key.name = 'Exhibit key light';
  const fill = new DirectionalLight(0xffffff, STUDIO_LIGHTS.fill.intensity);
  const rim = new DirectionalLight(0xffffff, STUDIO_LIGHTS.rim.intensity);
  key.castShadow = true;
  fill.target = rim.target = key.target;
  group.add(key.target, key, fill, rim);
  return { group, key, fill, rim };
}

export function placeStudioRig(rig: ReturnType<typeof createStudioRig>, bodyRelKm: Vec3,
  dirs: ReturnType<typeof studioLightDirs>, radiusKm: number): void {
  rig.key.target.position.set(...bodyRelKm);
  for (const light of ['key', 'fill', 'rim'] as const) {
    rig[light].position.set(...add(bodyRelKm, scale(dirs[light], radiusKm * STAGE_SIZES.lightDistance)));
  }
}

export function applyStageEnvironment(scene: { environment: Texture | null }, canvas: EventTarget,
  make: () => { texture: Texture; dispose(): void }) {
  const previous = scene.environment;
  let resource = make();
  scene.environment = resource.texture;
  const regenerate = () => {
    const next = make();
    scene.environment = next.texture;
    resource.dispose();
    resource = next;
  };
  canvas.addEventListener('webglcontextrestored', regenerate);
  let active = true;
  return () => {
    if (!active) return;
    active = false;
    canvas.removeEventListener('webglcontextrestored', regenerate);
    scene.environment = previous;
    resource.dispose();
  };
}
