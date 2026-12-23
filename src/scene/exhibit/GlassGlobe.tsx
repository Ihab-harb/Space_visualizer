import { useThree } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import type { ExhibitPreset } from '../../render/quality';
import { applyTransmissionScale, createGlassMesh } from './glass';

export function GlassGlobe({ glass, transmissionScale }: {
  glass: Exclude<ExhibitPreset['glass'], 'off'>; transmissionScale: number;
}) {
  const gl = useThree(s => s.gl);
  const mesh = useMemo(() => createGlassMesh(glass, glass === 'refract' ? 96 : 48), [glass]);
  useEffect(() => {
    if (glass === 'refract') return applyTransmissionScale(gl, transmissionScale);
  }, [gl, glass, transmissionScale]);
  useEffect(() => () => {
    mesh.geometry.dispose();
    mesh.material.dispose();
  }, [mesh]);
  return <primitive object={mesh} />;
}
