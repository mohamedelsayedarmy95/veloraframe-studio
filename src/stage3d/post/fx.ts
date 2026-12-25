import * as THREE from "three";
import { BlendFunction, Effect, Pass } from "postprocessing";
import { FullScreenQuad } from "three/examples/jsm/postprocessing/Pass.js";

/** Marks materials of the fx scene, which are drawn over the picture and read its depth. */
export const PARTICLE_MATERIAL_FLAG = "isEngineParticles";

const QUAD_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

export interface SmearParams {
  intensity: number;
  threshold: number;
  /** Fraction of the frame the light is dragged across. */
  length: number;
  color: THREE.Color;
  /** Radial smears run away from this point (0..1, bottom left origin). */
  center: THREE.Vector2;
}

/**
 * Drags the bright parts of the picture out into light: away from a point (rays), or sideways like
 * an anamorphic lens (streaks). Three short passes, each three times longer than the last, reach
 * the quality of one pass with hundreds of samples.
 */
export class SmearPass extends Pass {
  params: SmearParams = {
    intensity: 0,
    threshold: 1,
    length: 0.3,
    color: new THREE.Color(1, 1, 1),
    center: new THREE.Vector2(0.5, 0.5),
  };
  private readonly targets = [0, 1].map(
    () => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false }),
  );
  private readonly quad = new FullScreenQuad();
  private readonly bright: THREE.ShaderMaterial;
  private readonly smear: THREE.ShaderMaterial;
  private readonly add: THREE.ShaderMaterial;

  constructor(kind: "rays" | "streaks") {
    super(`SmearPass.${kind}`);
    this.needsSwap = false;
    const make = (
      fragmentShader: string,
      uniforms: Record<string, THREE.IUniform>,
      extra: THREE.ShaderMaterialParameters = {},
    ) =>
      new THREE.ShaderMaterial({
        vertexShader: QUAD_VERTEX,
        fragmentShader,
        uniforms: { tMap: { value: null }, ...uniforms },
        depthTest: false,
        depthWrite: false,
        ...extra,
      });
    this.bright = make(
      /* glsl */ `
      uniform sampler2D tMap; uniform float uThreshold; uniform vec2 uTexel; varying vec2 vUv;
      vec3 pick(vec2 o) {
        vec3 c = min(texture2D(tMap, vUv + o * uTexel).rgb, vec3(24.0));
        float l = max(c.r, max(c.g, c.b));
        return c * smoothstep(uThreshold, uThreshold * 1.6 + 0.05, l) / (1.0 + l * 0.15);
      }
      void main() { gl_FragColor = vec4((pick(vec2(-0.5)) + pick(vec2(0.5, -0.5)) + pick(vec2(-0.5, 0.5)) + pick(vec2(0.5))) * 0.25, 1.0); }`,
      { uThreshold: { value: 1 }, uTexel: { value: new THREE.Vector2() } },
    );
    this.smear = make(
      kind === "rays"
        ? /* glsl */ `
          uniform sampler2D tMap; uniform vec2 uCenter; uniform float uStep; uniform float uDecay; varying vec2 vUv;
          void main() {
            // Each tap shrinks the picture by the same ratio, so the passes join without gaps.
            vec2 from = vUv - uCenter;
            vec3 sum = vec3(0.0); float w = 1.0, total = 0.0;
            for (int i = 0; i < 8; i++) { sum += texture2D(tMap, uCenter + from).rgb * w; total += w; w *= uDecay; from *= uStep; }
            gl_FragColor = vec4(sum / total, 1.0);
          }`
        : /* glsl */ `
          uniform sampler2D tMap; uniform float uStep; uniform float uDecay; varying vec2 vUv;
          void main() {
            vec3 sum = vec3(0.0); float total = 0.0;
            for (int i = -5; i <= 5; i++) {
              // Taps also scatter up and down: a large light gives a soft band, not a bar.
              float w = pow(uDecay, abs(float(i)));
              sum += texture2D(tMap, vUv + vec2(uStep * float(i), (mod(float(i + 5) * 3.0, 5.0) - 2.0) * 0.016)).rgb * w; total += w;
            }
            gl_FragColor = vec4(sum / total, 1.0);
          }`,
      { uCenter: { value: new THREE.Vector2(0.5, 0.5) }, uStep: { value: 0 }, uDecay: { value: 0.9 } },
    );
    this.add = make(
      `uniform sampler2D tMap; uniform vec3 uColor; varying vec2 vUv; void main() { gl_FragColor = vec4(texture2D(tMap, vUv).rgb * uColor, 1.0); }`,
      { uColor: { value: new THREE.Color() } },
      { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true },
    );
  }

  override setSize(width: number, height: number) {
    for (const t of this.targets) t.setSize(Math.ceil(width / 2), Math.ceil(height / 2));
  }

  private draw(
    renderer: THREE.WebGLRenderer,
    material: THREE.ShaderMaterial,
    map: THREE.Texture,
    to: THREE.WebGLRenderTarget,
  ) {
    material.uniforms.tMap.value = map;
    this.quad.material = material;
    renderer.setRenderTarget(to);
    this.quad.render(renderer);
  }

  override render(renderer: THREE.WebGLRenderer, inputBuffer: THREE.WebGLRenderTarget | null) {
    const { intensity, threshold, length, color, center } = this.params;
    if (!inputBuffer || intensity <= 0) return;
    const { autoClear } = renderer;
    renderer.autoClear = false;
    let [read, write] = this.targets;
    this.bright.uniforms.uThreshold.value = threshold;
    this.bright.uniforms.uTexel.value.set(1 / inputBuffer.width, 1 / inputBuffer.height);
    this.draw(renderer, this.bright, inputBuffer.texture, read);
    this.smear.uniforms.uCenter.value.copy(center);
    // Each pass fades at the rate of the last one over its own, shorter step. Any other rate shows as stairs.
    const rays = this.name.endsWith("rays");
    const [taps, decay] = rays ? [8, 0.74] : [6, 0.7];
    for (const share of [1 / taps ** 2, 1 / taps, 1]) {
      this.smear.uniforms.uDecay.value = decay ** share;
      this.smear.uniforms.uStep.value = rays ? (1 - Math.min(0.95, length)) ** (share / taps) : (length * share) / taps;
      this.draw(renderer, this.smear, read.texture, write);
      [read, write] = [write, read];
    }
    this.add.uniforms.uColor.value.copy(color).multiplyScalar(intensity);
    this.draw(renderer, this.add, read.texture, inputBuffer);
    renderer.autoClear = autoClear;
  }

  override dispose() {
    for (const t of this.targets) t.dispose();
    for (const m of [this.bright, this.smear, this.add]) m.dispose();
    this.quad.dispose();
    super.dispose();
  }
}

export interface GradeParams {
  temperature: number;
  tint: number;
  contrast: number;
  saturation: number;
  fade: number;
  shadows: THREE.Color;
  highlights: THREE.Color;
  /** Strength of the shadow and highlight colours. */
  split: number;
}

/** The colourist's pass, on the finished exposure: balance, contrast, saturation and split toning. */
export class GradeEffect extends Effect {
  constructor() {
    super(
      "GradeEffect",
      /* glsl */ `
      uniform vec3 uBalance; uniform float uContrast; uniform float uSaturation; uniform float uFade; uniform vec3 uShadows; uniform vec3 uHighlights; uniform float uSplit;
      void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
        // Work on display-like values, where the controls feel even from dark to light.
        vec3 c = pow(clamp(inputColor.rgb * uBalance, 0.0, 1.0), vec3(1.0 / 2.2));
        c = mix(c, c * c * (3.0 - 2.0 * c), clamp(uContrast, -1.0, 1.0));
        float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
        c = max(vec3(0.0), mix(vec3(l), c, uSaturation));
        c += uShadows * uSplit * (1.0 - l) * (1.0 - l) * l * 2.2 + uHighlights * uSplit * l * l * 0.5;
        c = c * (1.0 - uFade * 0.16) + uFade * 0.055;
        outputColor = vec4(pow(clamp(c, 0.0, 1.0), vec3(2.2)), inputColor.a);
      }`,
      {
        blendFunction: BlendFunction.NORMAL,
        uniforms: new Map<string, THREE.Uniform>([
          ["uBalance", new THREE.Uniform(new THREE.Vector3(1, 1, 1))],
          ["uContrast", new THREE.Uniform(0)],
          ["uSaturation", new THREE.Uniform(1)],
          ["uFade", new THREE.Uniform(0)],
          ["uShadows", new THREE.Uniform(new THREE.Vector3())],
          ["uHighlights", new THREE.Uniform(new THREE.Vector3())],
          ["uSplit", new THREE.Uniform(0)],
        ]),
      },
    );
  }

  set(p: GradeParams) {
    const u = (name: string) => this.uniforms.get(name)!;
    // Warm lifts red and lowers blue; tint moves between green (−) and magenta (+).
    const balance = new THREE.Vector3(
      1 + p.temperature * 0.22 + p.tint * 0.06,
      1 - p.tint * 0.14,
      1 - p.temperature * 0.28 + p.tint * 0.06,
    );
    u("uBalance").value.copy(balance.divideScalar(balance.dot(new THREE.Vector3(0.2126, 0.7152, 0.0722))));
    u("uContrast").value = p.contrast;
    u("uSaturation").value = p.saturation;
    u("uFade").value = p.fade;
    // Only the hue matters: each colour is taken relative to its own brightness.
    const hue = (c: THREE.Color) => new THREE.Vector3(c.r, c.g, c.b).subScalar((c.r + c.g + c.b) / 3);
    u("uShadows").value.copy(hue(p.shadows));
    u("uHighlights").value.copy(hue(p.highlights));
    u("uSplit").value = p.split;
  }
}
