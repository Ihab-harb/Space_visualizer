import { BufferAttribute, BufferGeometry, Sphere, Vector3 } from 'three';
import type { MeshArrays } from '../core/exhibit/mesh';
import type { ExhibitEntry } from '../state/exhibitStore';
import type { BodyStyle } from '../state/viewStore';

export function bodyGeometryChoice(style: BodyStyle, entry: ExhibitEntry | undefined) {
  if (style === 'realistic') return 'sphere';
  return entry?.status === 'ready' ? 'model' : 'placeholder';
}

export function exhibitGeometry({ positions, colours }: MeshArrays): BufferGeometry {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setAttribute('aColor', new BufferAttribute(colours, 3));
  let maxRadiusSquared = 0;
  for (let i = 0; i < positions.length; i += 3) {
    const x = positions[i]!, y = positions[i + 1]!, z = positions[i + 2]!;
    maxRadiusSquared = Math.max(maxRadiusSquared, x * x + y * y + z * z);
  }
  geometry.boundingSphere = new Sphere(new Vector3(), Math.sqrt(maxRadiusSquared));
  return geometry;
}
