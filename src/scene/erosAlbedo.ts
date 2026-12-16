import { DataTexture, NearestFilter, RedFormat, ShaderMaterial } from 'three';
import { ALBEDO_HEIGHT, ALBEDO_WIDTH } from '../core/catalog/missionShape';

/** Reflectance is already photometrically corrected. Keep studio lights out of this view. */
export function erosAlbedo(values: Uint8Array) {
  const grid = new DataTexture(values, ALBEDO_WIDTH, ALBEDO_HEIGHT, RedFormat);
  grid.minFilter = grid.magFilter = NearestFilter;
  grid.generateMipmaps = false;
  grid.flipY = false;
  grid.needsUpdate = true;
  const material = new ShaderMaterial({
    uniforms: { grid: { value: grid } },
    vertexShader: `
      #include <common>
      #include <logdepthbuf_pars_vertex>
      attribute vec3 fixedPosition;
      varying vec3 pointKm;
      void main() {
        pointKm = fixedPosition;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        #include <logdepthbuf_vertex>
      }
    `,
    fragmentShader: `
      #include <common>
      #include <logdepthbuf_pars_fragment>
      uniform sampler2D grid;
      varying vec3 pointKm;
      float lookup(vec3 p) {
        // Evaluate after interpolation so a plate crossing zero longitude
        // never samples the opposite hemisphere. Row zero is north.
        float east = abs(p.x) < 1e-7 ? sign(p.y) * PI * 0.5 : atan(p.y, p.x);
        float z = clamp(p.z / max(length(p), 1e-7), -1.0, 1.0);
        return texture2D(grid, vec2(fract(east / (2.0 * PI)), acos(z) / PI)).r;
      }
      void main() {
        #include <logdepthbuf_fragment>
        // Reduce aliasing where many cells fit in a screen pixel. Sample in
        // body space to avoid longitude jumps. Keep a hard edge at every gap.
        vec3 dx = dFdx(pointKm), dy = dFdy(pointKm);
        vec3 a = 0.36 * dx + 0.18 * dy;
        vec3 b = 0.36 * dy - 0.18 * dx;
        float sampleValue = lookup(pointKm);
        vec4 taps = vec4(lookup(pointKm + a), lookup(pointKm - a),
                         lookup(pointKm + b), lookup(pointKm - b));
        if (sampleValue > 0.0 && all(greaterThan(taps, vec4(0.0)))) {
          sampleValue = 0.2 * (sampleValue + dot(taps, vec4(1.0)));
        }
        vec3 color = sampleValue < 0.5 / 255.0 ? vec3(0.01, 0.48, 0.72)
          : vec3(0.012 + 0.94 * sampleValue * sampleValue);
        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
  material.addEventListener('dispose', () => grid.dispose());
  return material;
}
