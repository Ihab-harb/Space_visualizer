import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import { BufferGeometry, InterleavedBuffer, InterleavedBufferAttribute, Points } from 'three';
import { FLOATS_PER_OBJECT } from '../../core/populations/orbit';
import { POPULATIONS, type PopulationId } from '../../core/populations/schema';
import { AU_KM } from '../../core/units';
import { useStage } from '../../state/exhibitStage';
import { inShownDates, usePopulations, type PopulationData } from '../../state/populationStore';
import { useViewStore } from '../../state/viewStore';
import { useFrameState } from '../FrameStateContext';
import { pixelsPerRadian } from '../scaleMode';
import { createPopulationMaterial, createPopulationUniforms, dotOpacity } from './populationMaterial';

/** Dot size in CSS pixels. */
const DOT_PX = 1.9;

/** Thousands of real small bodies, one dot each. Mounted only while a group is switched on and its data has arrived. */
export function PopulationPoints() {
  const data = usePopulations(s => s.data);
  const shown = usePopulations(s => s.shown);
  return data && shown.size ? <Dots data={data} shown={shown} /> : null;
}

function Dots({ data, shown }: { data: PopulationData; shown: ReadonlySet<PopulationId> }) {
  const frame = useFrameState();
  const stage = useStage();
  const ground = useViewStore(s => s.view === 'ground');
  const { index, orbits } = data;
  const uniforms = useMemo(createPopulationUniforms, []);
  const points = useMemo(() => {
    const geometry = new BufferGeometry();
    const buffer = new InterleavedBuffer(orbits, FLOATS_PER_OBJECT);
    geometry.setAttribute('position', new InterleavedBufferAttribute(buffer, 3, 0));
    geometry.setAttribute('angles', new InterleavedBufferAttribute(buffer, 3, 3));
    index.groups.forEach((g, i) => geometry.addGroup(g.first, g.count, i));
    const p = new Points(geometry, index.groups.map(g => createPopulationMaterial(uniforms, POPULATIONS[g.id].color)));
    p.name = 'populations';
    p.renderOrder = -1;
    // The positions exist only on the GPU, so there are no bounds to cull or pick by.
    p.frustumCulled = false;
    p.raycast = () => undefined;
    return p;
  }, [index, orbits, uniforms]);
  useEffect(() => () => {
    points.geometry.dispose();
    for (const material of points.material) material.dispose();
  }, [points]);

  useEffect(() => {
    index.groups.forEach((g, i) => { points.material[i]!.visible = shown.has(g.id); });
  }, [points, index, shown]);

  /** Half of each group orbits within this distance of the Sun (AU). */
  const extents = useMemo(() => index.groups.map(g => {
    const axes = Float32Array.from({ length: g.count }, (_, k) => orbits[(g.first + k) * FLOATS_PER_OBJECT]!).sort();
    return axes[g.count >> 1]!;
  }), [index, orbits]);

  useFrame(({ gl }) => {
    // On a body's surface the dots would pass for stars. Explore and the showroom show one body alone.
    points.visible = !ground && stage === null && frame.explore === null && inShownDates(index, frame.jdTdb);
    if (!points.visible) return;
    uniforms.uDays.value = frame.jdTdb - index.epochJdTdb;
    const [x, y, z] = frame.cameraPositionKm;
    uniforms.uCameraAu.value.set(x / AU_KM, y / AU_KM, z / AU_KM);
    uniforms.uSize.value = DOT_PX * gl.getPixelRatio();
    const pxPerRad = pixelsPerRadian(frame.viewportHeightPx, frame.fovRad);
    const sunAu = Math.max(Math.hypot(x, y, z) / AU_KM, 1e-3);
    index.groups.forEach((g, i) => {
      const depth = sunAu / extents[i]!;
      const radiusPx = pxPerRad / depth;
      points.material[i]!.uniforms.uOpacity!.value = dotOpacity((g.count * (DOT_PX / 2) ** 2) / radiusPx ** 2, depth);
    });
  });

  return <primitive object={points} />;
}
