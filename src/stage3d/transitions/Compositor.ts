import * as THREE from "three";
import { FullScreenQuad } from "three/examples/jsm/postprocessing/Pass.js";
import { DISPLAY_GLSL, NOISE_GLSL } from "../shaders/glsl";
import type { TransitionSpec } from "../schema";
import { DIRECTIONS, TRANSITION_MODES } from "./kinds";

/**
 * Final full-frame pass. Takes the tone-mapped linear output of up to two scenes, applies the
 * active GPU transition, encodes to sRGB, then adds seeded film grain and triangular dither
 * (which also prevents banding in dark gradients). Everything is a function of (progress, frame, seed).
 */
const MODE: Record<TransitionSpec["type"] | "single", number> = { single: 0, ...TRANSITION_MODES };

const FRAGMENT = /* glsl */ `
uniform sampler2D tA;
uniform sampler2D tB;
uniform int uMode;
uniform float uProgress;
uniform vec3 uColor;
uniform vec2 uResolution;
uniform float uFrame;
uniform float uSeed;
uniform float uGrain;
uniform float uWeight;
uniform vec2 uDir;
varying vec2 vUv;
${NOISE_GLSL}
${DISPLAY_GLSL}

vec3 A(vec2 uv) { return texture2D(tA, clamp(uv, 0.0, 1.0)).rgb; }
vec3 B(vec2 uv) { return texture2D(tB, clamp(uv, 0.0, 1.0)).rgb; }

float fbm(vec3 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++) { v += a * ue_snoise(p); p *= 2.03; a *= 0.5; }
  return v;
}

vec3 dissolve(vec2 uv, float p) { return mix(A(uv), B(uv), smoothstep(0.0, 1.0, p)); }

// Organic burn: fbm threshold sweeps through, with a hot emissive rim on the edge.
vec3 noiseDissolve(vec2 uv, float p) {
  float aspect = uResolution.x / uResolution.y;
  // Low-octave noise: a few large, smooth burn fronts rather than a busy "electric" web.
  vec3 q = vec3(uv * vec2(aspect, 1.0) * 1.6, uSeed);
  float n = (ue_snoise(q) * 0.65 + ue_snoise(q * 2.1) * 0.25 + ue_snoise(q * 4.3) * 0.1) * 0.5 + 0.5;
  float th = p * 1.3 - 0.15;
  float mask = 1.0 - smoothstep(th - 0.008, th + 0.008, n);
  float d = abs(n - th);
  float rim = exp(-d * 240.0) * sin(p * 3.14159);
  return mix(A(uv), B(uv), mask) + uColor * rim * 0.7;
}

// A bright diagonal light band sweeps across; scene B is revealed behind it, with a slight
// chromatic fringe where the band refracts the image.
vec3 lightSweep(vec2 uv, float p) {
  float aspect = uResolution.x / uResolution.y;
  vec2 q = (uv - 0.5) * vec2(aspect, 1.0);
  vec2 dir = normalize(vec2(1.0, 0.42));
  float s = dot(q, dir);
  float extent = 0.5 * (aspect * abs(dir.x) + abs(dir.y));
  float width = 0.065;
  float pos = mix(-extent - width, extent + width, smoothstep(0.0, 1.0, p));
  // GLSL smoothstep requires ascending edges. Reverse the result, not the edge order.
  float reveal = 1.0 - smoothstep(pos - width * 0.25, pos + width * 0.25, s);
  float x = (s - pos) / width;
  // Narrow specular core with a soft falloff, like a strip light passing over glass.
  float band = 0.75 * exp(-x * x * 9.0) + 0.2 * exp(-x * x * 1.2);
  vec2 fringe = dir * band * 0.004;
  vec3 a = vec3(A(uv + fringe).r, A(uv).g, A(uv - fringe).b);
  vec3 b = vec3(B(uv + fringe).r, B(uv).g, B(uv - fringe).b);
  return mix(a, b, reveal) + uColor * band * 0.45 * sin(p * 3.14159);
}

// Digital switch: horizontal slices jump between scenes at stepped, seeded times, displaced
// sideways with RGB separation; settles cleanly on B.
vec3 glitchSlice(vec2 uv, float p) {
  float steps = floor(p * 14.0);
  float rows = 18.0 + 30.0 * ue_hash12(vec2(steps, uSeed));
  float row = floor(uv.y * rows);
  float r = ue_hash12(vec2(row, steps + uSeed * 3.1));
  float energy = sin(p * 3.14159);
  float shift = (ue_hash12(vec2(row * 1.7, steps)) - 0.5) * 0.22 * energy * step(0.55, r);
  vec2 u = vec2(uv.x + shift, uv.y);
  float split = 0.012 * energy * (0.4 + r);
  bool useB = r < smoothstep(0.1, 0.9, p);
  vec3 c = useB
    ? vec3(B(u + vec2(split, 0.0)).r, B(u).g, B(u - vec2(split, 0.0)).b)
    : vec3(A(u + vec2(split, 0.0)).r, A(u).g, A(u - vec2(split, 0.0)).b);
  // Rare, partial-width flash slivers rather than solid bars.
  float flash = step(0.97, ue_hash12(vec2(row, steps * 7.0))) * energy
              * step(ue_hash12(vec2(row * 3.3, steps)), uv.x) * step(uv.x, 0.35 + ue_hash12(vec2(steps, row)));
  return c + uColor * flash * 0.22;
}

// Radial zoom blur pushing through A into B, with a light flash at the crossover.
vec3 zoomThrough(vec2 uv, float p) {
  vec2 c = vec2(0.5);
  float za = 1.0 + 1.8 * p * p;
  float zb = mix(0.55, 1.0, smoothstep(0.35, 1.0, p));
  vec3 a = vec3(0.0), b = vec3(0.0);
  for (int i = 0; i < 12; i++) {
    float k = float(i) / 11.0;
    float blur = 0.12 * sin(p * 3.14159) * k;
    a += A(c + (uv - c) / (za * (1.0 + blur)));
    b += B(c + (uv - c) / (zb * (1.0 - blur * 0.5)));
  }
  a /= 12.0; b /= 12.0;
  float x = smoothstep(0.38, 0.62, p);
  return mix(a, b, x) + uColor * exp(-pow((p - 0.5) / 0.08, 2.0)) * 0.9;
}

// Mirrored beyond its edges, so a moving picture never shows its border.
vec2 fold(vec2 uv) { return 1.0 - abs(mod(uv, 2.0) - 1.0); }
float easeInOut(float p) { return p < 0.5 ? 8.0 * p * p * p * p : 1.0 - pow(-2.0 * p + 2.0, 4.0) / 2.0; }
float easeOut(float p) { return 1.0 - pow(1.0 - p, 4.0); }
/** From the middle, in units of the frame's short side. */
vec2 centred(vec2 uv) { return (uv - 0.5) * uResolution / min(uResolution.x, uResolution.y); }
float corner() { return length(0.5 * uResolution) / min(uResolution.x, uResolution.y); }

vec3 whipPan(vec2 uv, float p) {
  float e = easeInOut(p);
  float speed = sin(p * 3.14159);
  vec3 sum = vec3(0.0); float total = 0.0;
  float jitter = ue_hash12(gl_FragCoord.xy + uFrame) - 0.5;
  for (int i = 0; i < 20; i++) {
    float k = (float(i) + 0.5 + jitter) / 20.0 - 0.5;
    // The pan travels three frames: the scenes, and one of pure smear between them.
    vec2 u = uv - uDir * (e * 3.0 + k * speed * speed * 0.7);
    vec2 aside = abs(uDir) * 1.0;
    float at = dot(u - 0.5, -uDir) + 0.5;
    vec3 c = at < 1.5 ? A(fold(u)) : B(fold(u + uDir * 3.0));
    float w = 1.0 - abs(k) * 1.2;
    sum += c * w; total += w;
  }
  return sum / total;
}

vec3 push(vec2 uv, float p) {
  float e = easeInOut(p);
  float speed = sin(p * 3.14159);
  vec3 sum = vec3(0.0);
  float jitter = ue_hash12(gl_FragCoord.xy + uFrame);
  for (int i = 0; i < 12; i++) {
    vec2 u = uv - uDir * (e + ((float(i) + jitter) / 12.0 - 0.5) * 0.06 * speed);
    float at = dot(u - 0.5, -uDir) + 0.5;
    sum += at < 1.0 ? A(u) : B(u + uDir);
  }
  return sum / 12.0;
}

vec3 iris(vec2 uv, float p) {
  vec2 q = centred(uv);
  float r = length(q), radius = easeInOut(p) * (corner() + 0.12);
  float px = 1.5 / min(uResolution.x, uResolution.y);
  float inside = 1.0 - smoothstep(radius - px, radius + px, r);
  // The next scene arrives slightly enlarged and settles.
  vec3 b = B(0.5 + (uv - 0.5) / mix(1.35, 1.0, easeOut(p)));
  float d = r - radius;
  float ring = (exp(-abs(d) * 90.0) + 0.35 * exp(-max(d, 0.0) * 14.0) * step(0.0, d)) * sin(p * 3.14159);
  return mix(A(0.5 + (uv - 0.5) / (1.0 + 0.12 * p)), b, inside) + uColor * ring * 0.9;
}

vec3 clockWipe(vec2 uv, float p) {
  vec2 q = centred(uv);
  float a = atan(q.x, q.y) / 6.2831853;
  a = a < 0.0 ? a + 1.0 : a;
  float e = smoothstep(0.0, 1.0, p);
  float r = max(length(q), 1e-3), px = 1.0 / (min(uResolution.x, uResolution.y) * r * 6.2831853);
  float inside = p >= 1.0 ? 1.0 : 1.0 - smoothstep(e - px, e + px, a);
  float hand = exp(-abs(a - e) * r * 500.0) + 0.3 * exp(-max(e - a, 0.0) * r * 26.0) * step(a, e);
  return mix(A(uv), B(uv), inside) + uColor * hand * sin(p * 3.14159) * 0.8;
}

vec3 blinds(vec2 uv, float p) {
  bool sideways = abs(uDir.x) > 0.5;
  float count = sideways ? floor(9.0 * uResolution.x / min(uResolution.x, uResolution.y)) : 9.0;
  float along = sideways ? uv.x : uv.y;
  float order = (sideways ? uDir.x : uDir.y) > 0.0 ? along : 1.0 - along;
  float slat = floor(along * count), f = fract(along * count) - 0.5;
  float when = (floor(order * count) + 0.5) / count;
  float turn = clamp((p * 1.9 - when * 0.9), 0.0, 1.0);
  turn = turn * turn * (3.0 - 2.0 * turn);
  float angle = turn * 3.14159265, open = max(1e-3, abs(cos(angle)));
  if (abs(f) > 0.5 * open) return uColor * 0.004;
  float g = f / open;
  vec2 u = uv;
  if (sideways) u.x = (slat + 0.5 + g) / count; else u.y = (slat + 0.5 + g) / count;
  // A turning slat loses the light, and catches it once on the way.
  float shade = mix(1.0, 0.35, sin(angle));
  float glint = exp(-pow((angle - 2.1 - g * 0.6) * 5.0, 2.0)) * sin(angle);
  return (turn < 0.5 ? A(u) : B(u)) * shade + uColor * glint * 0.35;
}

vec3 ripple(vec2 uv, float p) {
  vec2 q = centred(uv);
  float r = length(q), front = p * (corner() + 0.45);
  float d = r - front;
  float wave = sin(d * 42.0) * exp(-pow(d * 5.5, 2.0)) * sin(p * 3.14159);
  vec2 n = r > 1e-4 ? q / r : vec2(0.0);
  vec2 bend = n * wave * 0.045 * min(uResolution.x, uResolution.y) / uResolution;
  float inside = 1.0 - smoothstep(-0.13, 0.02, d);
  vec3 a = vec3(A(uv + bend * 1.15).r, A(uv + bend).g, A(uv + bend * 0.85).b);
  vec3 b = vec3(B(uv + bend * 1.15).r, B(uv + bend).g, B(uv + bend * 0.85).b);
  return mix(a, b, inside) + uColor * max(wave, 0.0) * 0.16;
}

vec3 flashCut(vec2 uv, float p) {
  // Up in an instant, down like a phosphor.
  float glow = p < 0.35 ? pow(p / 0.35, 3.0) : exp(-(p - 0.35) * 7.0) * (1.0 - smoothstep(0.85, 1.0, p));
  vec3 c = p < 0.35 ? A(0.5 + (uv - 0.5) * (1.0 - 0.03 * glow)) : B(0.5 + (uv - 0.5) * (1.0 - 0.05 * glow));
  float edge = 1.0 - 0.25 * dot(centred(uv), centred(uv));
  return mix(c, uColor * 1.05, clamp(glow * 1.1, 0.0, 1.0)) + c * glow * 1.5 * edge;
}

vec3 filmBurn(vec2 uv, float p) {
  vec2 q = centred(uv);
  float energy = pow(sin(p * 3.14159), 0.8);
  float side = dot(q, -uDir);
  float n = fbm(vec3(q * 1.1 + uDir * p * 1.6, uSeed + p * 1.4)) * 0.5 + 0.5;
  float n2 = fbm(vec3(q * 2.4 - uDir * p * 2.1, uSeed + 9.0 + p)) * 0.5 + 0.5;
  float leak = smoothstep(0.95 - energy * 0.6, 1.6 - energy * 0.6, n * 0.8 + n2 * 0.3 + side * 0.4 * cos(p * 3.14159));
  float x = smoothstep(0.42, 0.58, p + (n - 0.5) * 0.3);
  vec3 c = mix(A(uv + (n2 - 0.5) * 0.02 * energy), B(uv - (n2 - 0.5) * 0.02 * energy), p <= 0.0 ? 0.0 : p >= 1.0 ? 1.0 : x);
  // Deep red at the edge of the leak, through orange, to the colour asked for in its core.
  vec3 heat = mix(vec3(0.9, 0.06, 0.01), vec3(1.0, 0.42, 0.06), smoothstep(0.1, 0.55, leak));
  heat = mix(heat, uColor * 1.1, smoothstep(0.55, 1.0, leak));
  return c * (1.0 - 0.6 * leak * energy) + heat * leak * energy;
}

/** A sheet with a liquid front edge. Returns 1 where it has arrived. */
float sheet(vec2 uv, float t, float k) {
  float across = dot(uv - 0.5, vec2(-uDir.y, uDir.x)), along = dot(uv - 0.5, uDir) + 0.5;
  float swell = 0.10 * sin(across * 5.2 + k * 2.1 + uSeed + t * 2.6) + 0.05 * sin(across * 11.0 - k * 1.7 + t * 4.0);
  float front = mix(-0.2, 1.2, t) + swell * sin(clamp(t, 0.0, 1.0) * 3.14159);
  float px = 1.5 / min(uResolution.x, uResolution.y);
  return 1.0 - smoothstep(front - px, front + px, along);
}
vec3 inkWipe(vec2 uv, float p) {
  // Each layer leaves a little after the one before it: A, the colour in two tones, then B.
  float t1 = easeInOut(clamp(p / 0.72, 0.0, 1.0));
  float t2 = easeInOut(clamp((p - 0.13) / 0.72, 0.0, 1.0));
  float t3 = easeInOut(clamp((p - 0.28) / 0.72, 0.0, 1.0));
  vec3 c = A(uv - uDir * 0.08 * t1);
  c = mix(c, uColor * 0.42, sheet(uv, t1, 0.0));
  c = mix(c, uColor * 0.9, sheet(uv, t2, 1.0));
  return mix(c, B(uv + uDir * 0.08 * (1.0 - t3)), sheet(uv, t3, 2.0));
}

vec3 spin(vec2 uv, float p) {
  float e = easeInOut(p);
  float speed = sin(p * 3.14159);
  float turn = (uDir.x + uDir.y) * 2.2;
  bool second = p >= 0.5;
  float angle = second ? (e - 1.0) * turn : e * turn;
  float zoom = 1.0 + 0.55 * speed * speed;
  vec2 q = centred(uv);
  vec3 sum = vec3(0.0);
  float jitter = ue_hash12(gl_FragCoord.xy + uFrame * 3.0);
  for (int i = 0; i < 18; i++) {
    float a = angle + ((float(i) + jitter) / 18.0 - 0.5) * 0.55 * speed * speed;
    float s = sin(a), c = cos(a);
    vec2 u = fold((mat2(c, -s, s, c) * q / zoom) * min(uResolution.x, uResolution.y) / uResolution + 0.5);
    sum += second ? B(u) : A(u);
  }
  return sum / 18.0;
}

vec3 mosaic(vec2 uv, float p) {
  vec2 cells = floor(9.0 * uResolution / min(uResolution.x, uResolution.y));
  vec2 id = floor(uv * cells), f = fract(uv * cells) - 0.5;
  float order = dot((id + 0.5) / cells - 0.5, uDir) + 0.5;
  float when = order * 0.62 + ue_hash12(id + uSeed) * 0.38;
  float t = clamp(p * 2.0 - when, 0.0, 1.0);
  t = t * t * (3.0 - 2.0 * t);
  // Each tile shrinks a little, turns over around its upright axis, and grows back.
  float angle = t * 3.14159265, open = max(1e-3, abs(cos(angle)));
  float size = 1.0 - 0.14 * sin(angle);
  vec2 g = vec2(f.x / open, f.y * (1.0 + 0.25 * f.x * sin(angle * 2.0))) / size;
  if (max(abs(g.x), abs(g.y)) > 0.5) return uColor * 0.004;
  vec2 u = (id + 0.5 + g) / cells;
  float shade = mix(1.0, 0.4, sin(angle)), glint = exp(-pow((angle - 2.0 - g.x) * 4.0, 2.0)) * sin(angle);
  return (t < 0.5 ? A(u) : B(u)) * shade + uColor * glint * 0.3;
}

void main() {
  vec2 uv = vUv;
  float p = clamp(uProgress, 0.0, 1.0);
  vec3 col;
  if (uMode == 1) col = dissolve(uv, p);
  else if (uMode == 2) col = noiseDissolve(uv, p);
  else if (uMode == 3) col = lightSweep(uv, p);
  else if (uMode == 4) col = glitchSlice(uv, p);
  else if (uMode == 5) col = zoomThrough(uv, p);
  else if (uMode == 6) col = whipPan(uv, p);
  else if (uMode == 7) col = push(uv, p);
  else if (uMode == 8) col = iris(uv, p);
  else if (uMode == 9) col = clockWipe(uv, p);
  else if (uMode == 10) col = blinds(uv, p);
  else if (uMode == 11) col = ripple(uv, p);
  else if (uMode == 12) col = flashCut(uv, p);
  else if (uMode == 13) col = filmBurn(uv, p);
  else if (uMode == 14) col = inkWipe(uv, p);
  else if (uMode == 15) col = spin(uv, p);
  else if (uMode == 16) col = mosaic(uv, p);
  else col = A(uv);

#ifdef ACCUMULATE
  gl_FragColor = vec4(col * uWeight, 1.0);
#else
  vec3 srgb = ue_linearToSrgb(col);
  vec2 px = gl_FragCoord.xy;
  float grain = ue_hash12(px + vec2(uFrame * 37.13, uFrame * 17.71 + uSeed)) - 0.5;
  // Grain is strongest in the midtones, like film; fades in deep blacks and highlights.
  float lum = dot(srgb, vec3(0.2126, 0.7152, 0.0722));
  srgb += grain * uGrain * (0.35 + 0.65 * 4.0 * lum * (1.0 - lum));
  float dither = ue_hash12(px * 1.37 + uFrame) - ue_hash12(px * 0.91 - uFrame * 1.3);
  srgb += dither / 255.0;
  gl_FragColor = vec4(clamp(srgb, 0.0, 1.0), 1.0);
#endif
}
`;

const VERTEX = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

export interface CompositeFrame {
  a: THREE.Texture;
  b: THREE.Texture | null;
  mode: TransitionSpec["type"] | "single";
  progress: number;
  color: THREE.Color;
  direction?: TransitionSpec["direction"];
  frame: number;
  grain: number;
}

export class Compositor {
  private readonly quad: FullScreenQuad;
  private readonly material: THREE.ShaderMaterial;
  /** Same transitions, but adds its share of light to `sum` instead of encoding a finished frame. */
  private readonly additive: THREE.ShaderMaterial;
  private sum: THREE.WebGLRenderTarget | null = null;
  /** Stand-in for "the previous scene" when scene 0 fades in from black. */
  readonly black: THREE.DataTexture;

  constructor(seed: number) {
    this.material = new THREE.ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      uniforms: {
        tA: { value: null },
        tB: { value: null },
        uMode: { value: 0 },
        uProgress: { value: 0 },
        uColor: { value: new THREE.Color() },
        uResolution: { value: new THREE.Vector2(1, 1) },
        uFrame: { value: 0 },
        uSeed: { value: (seed % 997) + 0.5 },
        uGrain: { value: 0 },
        uWeight: { value: 1 },
        uDir: { value: new THREE.Vector2(-1, 0) },
      },
      depthTest: false,
      depthWrite: false,
    });
    this.additive = this.material.clone();
    this.additive.defines = { ACCUMULATE: 1 };
    this.additive.uniforms = this.material.uniforms;
    this.additive.blending = THREE.CustomBlending;
    this.additive.blendSrc = THREE.OneFactor;
    this.additive.blendDst = THREE.OneFactor;
    this.additive.transparent = true;
    this.quad = new FullScreenQuad(this.material);
    this.black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
    this.black.needsUpdate = true;
  }

  render(renderer: THREE.WebGLRenderer, f: CompositeFrame) {
    this.set(renderer, f);
    renderer.setRenderTarget(null);
    this.quad.material = this.material;
    this.quad.render(renderer);
  }

  /** Motion blur: adds sample `index` of `count` to the running average, in linear light. */
  accumulate(renderer: THREE.WebGLRenderer, f: CompositeFrame, index: number, count: number) {
    this.set(renderer, f);
    const u = this.material.uniforms;
    const { x, y } = u.uResolution.value as THREE.Vector2;
    if (!this.sum) this.sum = new THREE.WebGLRenderTarget(x, y, { type: THREE.HalfFloatType, depthBuffer: false });
    this.sum.setSize(x, y);
    u.uWeight.value = 1 / count;
    const { autoClear } = renderer;
    renderer.autoClear = false;
    renderer.setRenderTarget(this.sum);
    if (index === 0) renderer.clear(true, false, false);
    this.quad.material = this.additive;
    this.quad.render(renderer);
    renderer.autoClear = autoClear;
  }

  /** Encodes the average: grain belongs to the finished frame, so it is not blurred. */
  renderAccumulated(renderer: THREE.WebGLRenderer, f: Pick<CompositeFrame, "frame" | "grain">) {
    this.render(renderer, {
      a: this.sum!.texture,
      b: null,
      mode: "single",
      progress: 0,
      color: new THREE.Color(),
      ...f,
    });
  }

  private set(renderer: THREE.WebGLRenderer, f: CompositeFrame) {
    const u = this.material.uniforms;
    u.tA.value = f.a;
    u.tB.value = f.b ?? f.a;
    u.uMode.value = f.b ? MODE[f.mode] : 0;
    u.uProgress.value = f.progress;
    u.uColor.value.copy(f.color);
    u.uDir.value.set(...DIRECTIONS[f.direction ?? "left"]);
    u.uFrame.value = f.frame;
    u.uGrain.value = f.grain;
    renderer.getDrawingBufferSize(u.uResolution.value);
  }

  dispose() {
    this.quad.dispose();
    this.material.dispose();
    this.additive.dispose();
    this.sum?.dispose();
    this.black.dispose();
  }
}
