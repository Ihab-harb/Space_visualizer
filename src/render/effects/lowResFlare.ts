import type { LensFlareEffect } from '@react-three/postprocessing';
import { BlendFunction, ClearPass, Effect, ShaderPass } from 'postprocessing';
import { Color, HalfFloatType, NoBlending, ShaderMaterial, Uniform, WebGLRenderTarget, type WebGLRenderer } from 'three';

const composite = /* glsl */ `
uniform mediump sampler2D flareMap;
void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  outputColor = vec4(inputColor.rgb + texture2D(flareMap, uv).rgb, inputColor.a);
}`;

class FlarePass extends ShaderPass {
  compile(renderer: WebGLRenderer): void {
    renderer.compile(this.scene, this.camera);
  }
}

/** Render the procedural flare into an HDR texture; its existing composer pass adds it before tone mapping. */
export class LowResFlareEffect extends Effect {
  private readonly target: WebGLRenderTarget;
  private readonly flarePass: FlarePass;
  private readonly clearPass = new ClearPass(true, false, false);
  private cleared = false;

  constructor(private readonly source: LensFlareEffect, private readonly scale: number) {
    const target = new WebGLRenderTarget(1, 1, { type: HalfFloatType, depthBuffer: false });
    super('LowResFlareEffect', composite, {
      blendFunction: BlendFunction.NORMAL,
      uniforms: new Map([['flareMap', new Uniform(target.texture)]]),
    });
    this.target = target;
    this.clearPass.overrideClearColor = new Color(0);
    this.flarePass = new FlarePass(new ShaderMaterial({
      uniforms: Object.fromEntries(source.uniforms),
      vertexShader: `
        varying vec2 flareUv;
        void main() {
          flareUv = uv;
          gl_Position = vec4(position.xy, 0.0, 1.0);
        }`,
      fragmentShader: `
        varying vec2 flareUv;
        ${source.getFragmentShader()}
        void main() { mainImage(vec4(0.0), flareUv, gl_FragColor); }`,
      depthTest: false,
      depthWrite: false,
      blending: NoBlending,
      toneMapped: false,
    }));
  }

  override initialize(renderer: WebGLRenderer): void {
    // Three chooses its shader variant from the current target's color space.
    const previous = renderer.getRenderTarget();
    try {
      renderer.setRenderTarget(this.target);
      this.flarePass.compile(renderer);
    } finally {
      renderer.setRenderTarget(previous);
    }
  }

  override setSize(width: number, height: number): void {
    const w = Math.max(1, Math.round(width * this.scale));
    const h = Math.max(1, Math.round(height * this.scale));
    if (w === this.target.width && h === this.target.height) return;
    this.target.setSize(w, h);
    this.cleared = false;
  }

  override update(renderer: WebGLRenderer, input: WebGLRenderTarget, deltaTime = 0): void {
    this.source.update(renderer, input, deltaTime);
    const hidden = this.source.opacity >= 0.999;
    if (hidden && this.cleared) return;
    const previous = renderer.getRenderTarget();
    try {
      if (hidden) this.clearPass.render(renderer, this.target, null);
      else this.flarePass.render(renderer, null, this.target);
      this.cleared = hidden;
    } finally {
      renderer.setRenderTarget(previous);
    }
  }
}
