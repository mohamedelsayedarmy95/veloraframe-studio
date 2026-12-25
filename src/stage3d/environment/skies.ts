import { NOISE_GLSL } from "../shaders/glsl";

/**
 * Living backdrops: procedural pictures painted on a sphere around the scene, moving on the film's
 * clock. `aurora`, `nebula` and `studio` are places: they stay put while the camera turns and show
 * up in mirror floors. `liquid`, `sunburst`, `dots` and `warp` are graphics fixed to the frame.
 */
export const SKIES = ["aurora", "nebula", "studio", "liquid", "sunburst", "dots", "warp"] as const;
export type Sky = (typeof SKIES)[number];

/** Skies that surround the scene, as opposed to filling the frame. */
export const isPlace = (sky: Sky) => sky === "aurora" || sky === "nebula" || sky === "studio";

export const SKY_VERTEX = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const HEAD = /* glsl */ `
uniform vec3 uBase;
uniform vec3 uC1;
uniform vec3 uC2;
uniform vec3 uC3;
uniform float uTime;
uniform float uScale;
uniform float uEnergy;
uniform float uSeed;
uniform vec2 uResolution;
varying vec3 vDir;
${NOISE_GLSL}
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float fbm(vec3 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++) { v += a * ue_snoise(p); p = p * 2.02 + 3.1; a *= 0.5; }
  return v;
}
/** Position in the frame: 0 in the middle, 0.5 at the nearer edges. */
vec2 frame() { return (gl_FragCoord.xy - 0.5 * uResolution) / min(uResolution.x, uResolution.y); }
`;

const BODY: Record<Sky, string> = {
  // Hanging curtains: bright at the hem, streaked by fine vertical rays, dissolving upward.
  aurora: /* glsl */ `
  vec3 col = uBase * (1.0 + 0.6 * smoothstep(0.5, -0.1, d.y));
  float a = atan(d.x, -d.z);
  for (int i = 0; i < 4; i++) {
    float k = float(i), t = uTime * (0.09 + 0.02 * k);
    float bend = 0.16 * ue_snoise(vec3(a * 1.1 * uScale + k * 3.7, t, uSeed)) + 0.06 * ue_snoise(vec3(a * 3.3 * uScale - t, k * 5.1, uSeed));
    float h = d.y - (0.07 + 0.085 * k + bend);
    float rays = 0.55 + 0.45 * ue_snoise(vec3(a * 26.0 * uScale + bend * 30.0, t * 2.4 + k * 9.0, uSeed));
    rays *= rays;
    float reach = 0.05 + 0.13 * rays;
    float curtain = smoothstep(-0.02, 0.014, h) * exp(-max(h, 0.0) / reach) * (0.12 + 0.88 * rays);
    float patchy = smoothstep(-0.25, 0.7, ue_snoise(vec3(a * 1.3 + k * 1.9, t * 0.7, uSeed + 4.0)));
    vec3 tint = mix(uC1, mix(uC2, uC3, clamp(k - 1.6, 0.0, 1.0)), smoothstep(0.0, 0.2, h + 0.035 * k));
    col += tint * curtain * patchy * 0.9 * uEnergy;
  }`,
  nebula: /* glsl */ `
  vec3 p = d * 1.7 * uScale + vec3(0.0, uTime * 0.012, uSeed);
  vec3 q = vec3(fbm(p), fbm(p + 5.2), fbm(p + 9.7));
  float cloud = fbm(p + 1.4 * q + vec3(uTime * 0.02));
  float dense = smoothstep(-0.25, 0.85, cloud);
  vec3 gas = mix(uC1, uC2, smoothstep(-0.4, 0.5, q.x));
  gas = mix(gas, uC3, smoothstep(0.25, 0.8, q.y) * 0.7);
  float dust = smoothstep(0.1, 0.65, fbm(p * 2.3 + q * 0.8 + 2.0));
  vec3 col = uBase + gas * (dense * dense * 0.9 + 0.04) * (1.0 - 0.7 * dust) * uEnergy;
  // Stars, two sizes, each in its own cell of a cube map.
  vec3 ad = abs(d);
  float m = max(ad.x, max(ad.y, ad.z));
  vec2 face = m == ad.x ? d.yz / d.x + 10.0 : m == ad.y ? d.xz / d.y + 30.0 : d.xy / d.z + 50.0;
  for (int i = 0; i < 2; i++) {
    float cells = i == 0 ? 46.0 : 120.0;
    vec2 id = floor(face * cells), f = fract(face * cells) - 0.5;
    float r = hash(id + uSeed);
    vec2 at = (vec2(hash(id + 7.0), hash(id + 13.0)) - 0.5) * 0.7;
    float px = cells * fwidth(face.x) + cells * fwidth(face.y);
    float star = 1.0 - smoothstep(0.0, max(0.045, px * 0.8), length(f - at));
    float twinkle = 0.7 + 0.3 * sin(uTime * (1.5 + 4.0 * r) + r * 60.0);
    col += vec3(1.0, 0.96, 0.92) * star * step(i == 0 ? 0.93 : 0.86, r) * twinkle * (i == 0 ? 1.5 : 0.5) * (1.0 - 0.6 * dense);
  }`,
  // A photographer's sweep: no horizon line, a pool of light behind the subject.
  studio: /* glsl */ `
  float floorward = smoothstep(0.25, -0.55, d.y);
  float pool = exp(-pow(length((frame() - vec2(0.0, 0.04)) * vec2(0.85, 1.1)) * 1.75 / uScale, 2.0));
  vec3 col = mix(uBase, uC1, 0.22 + 0.78 * pool * uEnergy);
  col = mix(col, uBase * 0.72 + uC1 * 0.12, floorward * 0.45);`,
  // Slow paint: noise bent by noise, so colours fold into each other and never repeat.
  liquid: /* glsl */ `
  vec2 p = frame() * 1.15 * uScale;
  float t = uTime * 0.11;
  vec2 q = vec2(ue_snoise(vec3(p, t + uSeed)), ue_snoise(vec3(p + 4.3, t * 0.9 + uSeed)));
  vec2 r = vec2(ue_snoise(vec3(p * 0.9 + q * 0.9, t * 1.2)), ue_snoise(vec3(p * 0.9 + q * 0.9 + 8.1, t)));
  float n = ue_snoise(vec3(p * 0.7 + r * 0.8 * uEnergy, t));
  vec3 col = mix(uBase, uC1, smoothstep(-0.75, 0.55, n));
  col = mix(col, uC2, smoothstep(-0.05, 0.95, r.x) * 0.9);
  col = mix(col, uC3, smoothstep(0.25, 1.05, q.y) * 0.8);
  // The folds catch a little light.
  col *= 0.88 + 0.24 * smoothstep(-0.8, 0.9, r.y + n * 0.5);`,
  sunburst: /* glsl */ `
  vec2 p = frame();
  float rays = floor(14.0 * uScale + 0.5);
  float a = atan(p.y, p.x) / 6.2831853 * rays + uTime * 0.35;
  float w = fwidth(a);
  // Hide the seam where the angle wraps around.
  w = min(w, rays / max(1.0, length(p) * min(uResolution.x, uResolution.y)));
  float s = abs(fract(a) - 0.5) * 2.0;
  float ray = smoothstep(0.5 - w, 0.5 + w, s);
  float r = length(p);
  vec3 col = mix(uBase, uC1, ray * (0.55 + 0.45 * uEnergy) * smoothstep(0.0, 0.12, r));
  col += uC2 * exp(-r * r * 7.0) * 0.55 * uEnergy;
  col *= 1.0 - 0.35 * smoothstep(0.35, 1.1, r);`,
  dots: /* glsl */ `
  vec2 p = frame();
  float cells = 22.0 * uScale;
  mat2 turn = mat2(0.966, -0.259, 0.259, 0.966);
  vec2 g = turn * p * cells;
  vec2 id = floor(g) + 0.5, f = fract(g) - 0.5;
  vec2 at = (id * turn) / cells;
  float wave = 0.5 + 0.5 * sin(length(at - 0.35 * vec2(cos(uTime * 0.3), sin(uTime * 0.37))) * 9.0 - uTime * 1.6);
  float n = 0.5 + 0.5 * ue_snoise(vec3(at * 2.1, uTime * 0.18 + uSeed));
  float size = mix(0.04, 0.46, wave * n) * (0.45 + 0.55 * uEnergy);
  float w = fwidth(g.x) + fwidth(g.y);
  float dotMask = 1.0 - smoothstep(size - w * 0.5, size + w * 0.5, length(f));
  vec3 col = mix(uBase, mix(uC1, uC2, n), dotMask);`,
  // Flying through stars. Each ring of streaks starts far away and rushes past the lens.
  warp: /* glsl */ `
  vec2 p = frame();
  float r = length(p), a = atan(p.y, p.x) / 6.2831853 + 0.5;
  vec3 col = uBase + uC1 * exp(-r * 5.5) * 0.45 * uEnergy;
  for (int i = 0; i < 4; i++) {
    float k = float(i), spokes = (70.0 + 40.0 * k) * uScale;
    float id = floor(a * spokes);
    float h = hash(vec2(id, k * 17.0 + uSeed)), h2 = hash(vec2(id * 1.7, k + 3.0));
    float across = abs(fract(a * spokes) - 0.5) / spokes * 6.2831853 * r;
    float depth = fract(h + uTime * (0.22 + 0.3 * h2));
    float head = 0.03 + depth * depth * 1.5, tail = head * (1.0 - 0.34 * uEnergy * (0.4 + h2));
    float along = smoothstep(tail, head, r) * (1.0 - smoothstep(head, head + 0.006, r));
    float wide = (0.0007 + 0.0022 * depth) * (0.6 + h2);
    float px = 1.0 / min(uResolution.x, uResolution.y);
    float streak = along * (1.0 - smoothstep(wide, wide + px * 1.5, across)) * smoothstep(0.0, 0.25, depth);
    col += mix(uC3, h2 > 0.5 ? uC1 : uC2, 0.55) * streak * step(0.35, h) * 1.7;
  }`,
};

export const skyFragment = (sky: Sky) => /* glsl */ `${HEAD}
void main() {
  vec3 d = normalize(vDir);
  ${BODY[sky]}
  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
}
`;
