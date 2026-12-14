import { useViewStore } from '../state/viewStore';
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import { BufferAttribute, BufferGeometry, Line, LineBasicMaterial } from 'three';
import type { EphemerisTable } from '../core/catalog/schema';
import { orbitPolylineInto } from '../core/ephemeris/conic';
import { solarOrbitAt, SOLAR_ORBIT_SEGMENTS as SEGMENTS, type SolarOrbitBody } from '../core/ephemeris/solarOrbit';
import { useFrameState } from './FrameStateContext';

/** Rebuilt every frame relative to the camera, so the line stays precise next to the planet. */
export function OrbitLine({ body, tables }: { body: SolarOrbitBody; tables: ReadonlyMap<string, EphemerisTable> }) {
  const frame = useFrameState();
  const top = useViewStore(s => s.view === 'top');
  const positions = useMemo(() => new Float32Array((SEGMENTS + 1) * 3), []);
  const line = useMemo(() => {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(positions, 3));
    const l = new Line(geometry, new LineBasicMaterial({ color: body.display.color, transparent: true, opacity: 0.45 }));
    l.name = `orbit-${body.id}`;
    l.frustumCulled = false;
    return l;
  }, [positions, body.id, body.display.color]);

  useEffect(() => () => { line.geometry.dispose(); line.material.dispose(); }, [line]);

  useFrame(() => {
    line.material.opacity = top ? 0.8 : 0.45;
    const at = frame.explore === null && !frame.bodyUnknown.has(body.id) ? solarOrbitAt(body, tables, frame.jdTdb) : null;
    line.visible = at !== null;
    if (!at) return;
    orbitPolylineInto(at.conic, at.eccentricAnomalyRad, SEGMENTS, positions, frame.cameraPositionKm);
    line.geometry.attributes.position!.needsUpdate = true;
  });

  return <primitive object={line} />;
}
