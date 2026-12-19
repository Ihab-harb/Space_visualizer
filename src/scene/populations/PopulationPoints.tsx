import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, type RefObject } from 'react';
import { BufferGeometry, InterleavedBuffer, InterleavedBufferAttribute, Matrix4, Points } from 'three';
import { FLOATS_PER_OBJECT } from '../../core/populations/orbit';
import { nearestObject } from '../../core/populations/pick';
import { groupAt, POPULATIONS, type PopulationId } from '../../core/populations/schema';
import { AU_KM } from '../../core/units';
import { useStage } from '../../state/exhibitStage';
import { inShownDates, pickObject, usePopulations, type PopulationData } from '../../state/populationStore';
import { useViewStore } from '../../state/viewStore';
import { useFrameState } from '../FrameStateContext';
import { pixelsPerRadian } from '../scaleMode';
import { ObjectMarker } from './ObjectMarker';
import { createPopulationMaterial, createPopulationUniforms, dotOpacity } from './populationMaterial';

/** Dot size in CSS pixels. */
const DOT_PX = 1.9;
/** How far from a dot a click still counts, in CSS pixels. A fingertip is less exact than a mouse. */
const REACH_PX = { mouse: 8, touch: 18 } as const;

/** Set while dots are mounted: handles a click on the canvas that hit no body. */
export type DotClick = RefObject<((event: MouseEvent) => void) | null>;

/** Thousands of real small bodies, one dot each. Mounted only while a group is switched on and its data has arrived. */
export function PopulationPoints({ onClick }: { onClick: DotClick }) {
  const data = usePopulations(s => s.data);
  const shown = usePopulations(s => s.shown);
  return data && shown.size ? <><Dots data={data} shown={shown} onClick={onClick} /><ObjectMarker data={data} /></> : null;
}

function Dots({ data, shown, onClick }: { data: PopulationData; shown: ReadonlySet<PopulationId>; onClick: DotClick }) {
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
    const [x, y, z] = frame.cameraPositionKm;
    uniforms.uCameraAu.value.set(x / AU_KM, y / AU_KM, z / AU_KM);
    uniforms.uSize.value = DOT_PX * gl.getPixelRatio();
    const pxPerRad = pixelsPerRadian(frame.viewportHeightPx, frame.fovRad);
    const sunAu = Math.max(Math.hypot(x, y, z) / AU_KM, 1e-3);
    index.groups.forEach((g, i) => {
      const { first, epochJdTdb } = groupAt(index, g, frame.jdTdb);
      points.geometry.groups[i]!.start = first;
      points.material[i]!.uniforms.uDays!.value = frame.jdTdb - epochJdTdb;
      const depth = sunAu / extents[i]!;
      const radiusPx = pxPerRad / depth;
      points.material[i]!.uniforms.uOpacity!.value = dotOpacity((g.count * (DOT_PX / 2) ** 2) / radiusPx ** 2, depth);
    });
  });

  const camera = useThree(s => s.camera);
  const canvas = useThree(s => s.gl.domElement);
  useEffect(() => {
    onClick.current = event => {
      // R3F also reports double and right clicks that hit nothing.
      if (event.type !== 'click' || !points.visible) return;
      const [x, y, z] = frame.cameraPositionKm;
      const rect = canvas.getBoundingClientRect();
      const screens = [...frame.bodyPositionsKm].flatMap(([id, p]) => {
        const radius = frame.bodyRenderRadiusKm.get(id);
        if (!radius || frame.bodyHidden.has(id) || frame.bodyUnknown.has(id)) return [];
        return [{ centreAu: [(p[0] - x) / AU_KM, (p[1] - y) / AU_KM, (p[2] - z) / AU_KM] as const, radiusAu: radius / AU_KM }];
      });
      const touch = (event as PointerEvent).pointerType === 'touch';
      const object = nearestObject(index, orbits, shown, frame.jdTdb, { x: event.clientX - rect.left, y: event.clientY - rect.top }, {
        cameraAu: [x / AU_KM, y / AU_KM, z / AU_KM],
        // The camera sits at the origin of the scene, so this takes points relative to the camera.
        matrix: new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).elements,
        widthPx: rect.width, heightPx: rect.height, screens,
      }, touch ? REACH_PX.touch : REACH_PX.mouse);
      if (object !== null) pickObject(object);
    };
    return () => { onClick.current = null; };
  }, [onClick, points, frame, canvas, camera, index, orbits, shown]);

  return <primitive object={points} />;
}
