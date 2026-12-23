import { useEffect, useMemo } from 'react';
import { DataTexture, LinearFilter } from 'three';

/** Soft contact shadow in the local XZ plane. Radii and heights are in units of the drawn body. */
export function BlobShadow({ radius, height }: { radius: number; height: number }) {
  const texture = useMemo(() => {
    const size = 64;
    const pixels = new Uint8Array(size * size * 4);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const r2 = ((x + 0.5) / size * 2 - 1) ** 2 + ((y + 0.5) / size * 2 - 1) ** 2;
        pixels[(y * size + x) * 4 + 3] = Math.round(255 * Math.max(0, 1 - r2) ** 2);
      }
    }
    const result = new DataTexture(pixels, size, size);
    result.magFilter = result.minFilter = LinearFilter;
    result.needsUpdate = true;
    return result;
  }, []);
  useEffect(() => () => texture.dispose(), [texture]);
  return <mesh position-y={height} rotation-x={-Math.PI / 2} raycast={() => undefined} name="Exhibit contact shadow">
    <planeGeometry args={[2 * radius, 2 * radius]} />
    <meshBasicMaterial map={texture} transparent opacity={0.46} depthWrite={false} />
  </mesh>;
}
