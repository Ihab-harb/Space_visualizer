import { BlobShadow } from './BlobShadow';
import { STAGE_SIZES } from './staging';

export function StudioFloor({ blob }: { blob: boolean }) {
  return <group position-y={-STAGE_SIZES.floorDepth} name="Exhibit studio floor">
    {blob
      ? <BlobShadow height={0} radius={1.6} />
      : <mesh rotation-x={-Math.PI / 2} receiveShadow raycast={() => undefined}>
        <circleGeometry args={[6, 80]} />
        <shadowMaterial opacity={0.35} depthWrite={false} />
      </mesh>}
  </group>;
}
