import {
  BufferAttribute, BufferGeometry, DirectionalLight, HemisphereLight, Mesh, MeshStandardMaterial,
  OrthographicCamera, Scene, WebGLRenderer, type Material,
} from 'three';
import { erosAlbedo } from './erosAlbedo';
import type { ShapeMesh } from '../core/catalog/missionShape';

export const shapeViews = ['Reset', 'Side', 'End', 'Top'] as const;
type View = typeof shapeViews[number];

/** Static studio lights. No scene clock, simulated orientation or continuous frame loop. */
export function mountShape(canvas: HTMLCanvasElement, data: ShapeMesh, designation: number) {
  // Start near Ryugu’s equator so its ridge is visible in silhouette.
  const pitch = designation === 162173 ? -1.38 : -.34;
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new Scene();
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 20);
  camera.position.z = 10;
  const geometry = new BufferGeometry();
  // Center only the display copy. Preserve the decoded model coordinates for re-opening.
  geometry.setAttribute('position', new BufferAttribute(data.positions.slice(), 3));
  geometry.setIndex(new BufferAttribute(data.indices, 1));
  geometry.center();
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  const radius = geometry.boundingSphere!.radius;
  const studio = new MeshStandardMaterial({ color: 0xbbb6ad, roughness: 1 });
  const rock = new Mesh<BufferGeometry, Material>(geometry, studio);
  let mapped: Material | undefined;
  rock.scale.setScalar(1 / radius);
  scene.add(rock, new HemisphereLight(0xc7ddff, 0xa59ab2, 0.48));
  const key = new DirectionalLight(0xfff0d7, 3.15);
  key.position.set(-4, 5, 2);
  const rim = new DirectionalLight(0xa1caff, 2.2);
  rim.position.set(4, 2, -3);
  scene.add(key, rim);

  // Dragging changes pitch and yaw. With YXZ rotation, yaw never changes
  // screen height. Bound every pitch for both starting rolls, so long bodies
  // can fill a landscape viewport without clipping when turned.
  const tilt = -.18;
  const xyz = geometry.getAttribute('position');
  let transverse = 0;
  for (let i = 0; i < xyz.count; i++) {
    const x = xyz.getX(i), y = xyz.getY(i), z = xyz.getZ(i);
    const tilted = Math.sin(tilt) * x + Math.cos(tilt) * y;
    transverse = Math.max(transverse, Math.hypot(y, z), Math.hypot(tilted, z));
  }
  let zoom = 1;
  const draw = () => renderer.render(scene, camera);
  function resize() {
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    const span = Math.min(width, height * radius / transverse) * .88;
    camera.left = -(camera.right = width / span);
    camera.bottom = -(camera.top = height / span);
    camera.updateProjectionMatrix();
    draw();
  }
  function magnify(factor: number) {
    zoom = Math.max(1, Math.min(4, zoom * factor));
    camera.zoom = zoom;
    camera.updateProjectionMatrix();
    draw();
  }
  function view(name: View) {
    // The archive's Z axis is up in side and end views. Top looks down +Z.
    const quarter = Math.PI / 2;
    if (name === 'Reset') rock.rotation.set(pitch, -.22, tilt, 'YXZ');
    else rock.rotation.set(name === 'Top' ? 0 : -quarter, name === 'End' ? -quarter : 0, 0, 'YXZ');
    magnify(1 / zoom);
  }
  function turn(dx: number, dy: number) {
    rock.rotation.y += dx;
    rock.rotation.x += dy;
    draw();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  view('Reset');
  resize();
  return {
    turn, view, magnify,
    albedo(values?: Uint8Array) {
      if (values && !mapped) {
        // Projection uses the DSK origin. geometry.center() moved the display copy.
        geometry.setAttribute('fixedPosition', new BufferAttribute(data.positions, 3));
        mapped = erosAlbedo(values);
      }
      rock.material = values && mapped ? mapped : studio;
      draw();
    },
    dispose() {
      observer.disconnect();
      geometry.dispose();
      studio.dispose();
      mapped?.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
