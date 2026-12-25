import React, { useEffect, useLayoutEffect, useMemo } from "react";
import * as THREE from "three";
import { evalNumber, evalVec3, type EvalContext } from "../../engine/time/animatable";
import { isTransmissive } from "../materials/library";
import { nodeMatrix } from "../nodes/transform";
import { resolveColor } from "../plan";
import { PARTICLE_MATERIAL_FLAG } from "../post/fx";
import { useSceneRuntime, useSceneUpdate } from "../runtime";
import type { LightSpec, NodeSpec } from "../schema";
import { NOISE_GLSL } from "../shaders/glsl";
import { goboTexture } from "./gobo";

/**
 * Real lights, added to the rig's environment light: spots, a sun and point lights, with shadows,
 * patterns to shine through and visible beams. Beams march through the light's own shadow map, so
 * objects cut real shafts out of the haze.
 */
type LightObject = THREE.SpotLight | THREE.DirectionalLight | THREE.PointLight;

/** One unit of `intensity` shows a white surface at its own colour (Lambert reflects 1/π). */
const FULL = Math.PI;

/** A gobo is projected through the shadow map's view, so it needs one even when shadows are off. */
export const castsShadow = (l: LightSpec) =>
  l.type !== "point" && (l.shadow !== false || (l.type === "spot" && l.gobo !== undefined));

function targetOf(spec: Exclude<LightSpec, { type: "point" }>, nodes: NodeSpec[], ctx: EvalContext): THREE.Vector3 {
  const { target } = spec;
  if ("node" in target) {
    const node = nodes.find((n) => n.id === target.node);
    if (!node) throw new Error(`Light target "${target.node}" is not in this scene.`);
    return new THREE.Vector3().setFromMatrixPosition(nodeMatrix(node, nodes, ctx).matrix);
  }
  return new THREE.Vector3(...evalVec3(target, ctx));
}

function createLight(spec: LightSpec): LightObject {
  const light =
    spec.type === "spot"
      ? new THREE.SpotLight()
      : spec.type === "sun"
        ? new THREE.DirectionalLight()
        : new THREE.PointLight();
  if (light instanceof THREE.PointLight || spec.type === "point") return light;
  if (castsShadow(spec)) {
    const { softness, strength } = spec.shadow || { softness: 0, strength: 0 };
    light.castShadow = true;
    light.shadow.mapSize.set(2048, 2048);
    light.shadow.bias = -0.0002;
    light.shadow.normalBias = 0.012;
    light.shadow.radius = 1 + softness * 9;
    light.shadow.intensity = strength;
  }
  if (light instanceof THREE.DirectionalLight && spec.type === "sun") {
    const camera = light.shadow.camera;
    [camera.left, camera.right, camera.top, camera.bottom] = [-spec.extent, spec.extent, spec.extent, -spec.extent];
    camera.near = 0.1;
    camera.far = 60;
  }
  if (light instanceof THREE.SpotLight && spec.type === "spot" && spec.gobo) light.map = goboTexture(spec.gobo);
  return light;
}

/** Sets a placed lamp's cone and brightness. `intensity` is what a white surface receives where the beam lands. */
export function setSpot(
  light: THREE.SpotLight,
  { angle, softness, intensity }: { angle: number; softness: number; intensity: number },
) {
  // Candela for the wanted brightness where the beam lands, however far the lamp stands.
  const reach = Math.max(0.1, light.position.distanceTo(light.target.position));
  light.intensity = intensity * reach * reach;
  light.angle = Math.min(1.5, (angle * Math.PI) / 360);
  light.penumbra = softness;
  light.shadow.camera.near = reach * 0.04;
  // three.js refreshes this only when the cone or range changes, so a moving lamp would keep an old near plane.
  light.shadow.camera.updateProjectionMatrix();
}

const Light: React.FC<{ spec: LightSpec; index: number }> = ({ spec, index }) => {
  const { palette, nodes, lights } = useSceneRuntime();
  const light = useMemo(() => createLight(spec), [spec]);
  useLayoutEffect(() => {
    lights.set(index, light);
    return () => {
      lights.delete(index);
      light.dispose();
    };
  }, [light, lights, index]);

  useSceneUpdate((ctx) => {
    light.color.copy(resolveColor(spec.color, palette));
    light.position.set(...evalVec3(spec.position, ctx));
    const intensity = evalNumber(spec.intensity, ctx) * FULL;
    light.intensity = intensity;
    if (light instanceof THREE.PointLight || spec.type === "point") return;
    light.target.position.copy(targetOf(spec, nodes, ctx));
    light.target.updateMatrixWorld();
    if (light instanceof THREE.SpotLight && spec.type === "spot") {
      setSpot(light, { angle: evalNumber(spec.angle, ctx), softness: spec.softness, intensity });
    }
  });
  return (
    <>
      <primitive object={light} />
      {"target" in light ? <primitive object={light.target} /> : null}
    </>
  );
};

export const Lights: React.FC<{ specs: LightSpec[] }> = ({ specs }) => (
  <>
    {specs.map((spec, i) => (
      <Light key={i} spec={spec} index={i} />
    ))}
  </>
);

/** Bright enough to be a lamp. A light placed inside a lamp must shine through it. */
const isLamp = (m: THREE.Material) => {
  const { emissive, emissiveIntensity = 0 } = m as THREE.MeshStandardMaterial;
  return emissive !== undefined && Math.max(emissive.r, emissive.g, emissive.b) * emissiveIntensity > 1;
};

/** Everything solid casts and receives shadows; glass, lamps, wireframes and the backdrop do not cast. */
export function applyShadowFlags(scene: THREE.Scene) {
  scene.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || mesh.userData.unlit) return;
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    mesh.receiveShadow = true;
    mesh.castShadow =
      !mesh.userData.receiveOnly &&
      !materials.some(
        (m) =>
          isTransmissive(m) ||
          isLamp(m) ||
          (m as THREE.MeshBasicMaterial).wireframe ||
          m.blending === THREE.AdditiveBlending,
      );
  });
}

// ── Beams ────────────────────────────────────────────────────────────────────────────────────
const BEAM_VERTEX = /* glsl */ `
varying vec2 vNdc;
void main() { vNdc = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;
const BEAM_FRAGMENT = /* glsl */ `
#include <packing>
uniform mat4 uCameraWorld;
uniform mat4 uProjectionInverse;
uniform sampler2D uDepth;
uniform float uUseDepth;
uniform float uNear;
uniform float uFar;
uniform vec3 uApex;
uniform vec3 uAxis;
uniform vec3 uColor;
uniform float uCosOuter;
uniform float uCosInner;
uniform float uLength;
uniform float uReach;
uniform float uDust;
uniform float uDustScale;
uniform float uTime;
uniform float uFrame;
uniform mat4 uShadowMatrix;
#ifdef BEAM_SHADOW
uniform highp sampler2DShadow uShadow;
#endif
#ifdef BEAM_GOBO
uniform sampler2D uGobo;
#endif
varying vec2 vNdc;
${NOISE_GLSL}

/** The part of the ray inside the cone (apex, axis, half angle), or x > y when it misses. */
vec2 cone(vec3 ro, vec3 rd) {
  float c2 = uCosOuter * uCosOuter;
  vec3 co = ro - uApex;
  float dv = dot(rd, uAxis), cv = dot(co, uAxis);
  float a = dv * dv - c2;
  float b = dv * cv - dot(rd, co) * c2;
  float c = cv * cv - dot(co, co) * c2;
  float h = b * b - a * c;
  if (h < 0.0) return a > 0.0 && cv > 0.0 ? vec2(0.0, 1e6) : vec2(1.0, 0.0);
  h = sqrt(h);
  float t1 = (-b - h) / a, t2 = (-b + h) / a;
  float lo = min(t1, t2), hi = max(t1, t2);
  if (a > 0.0) return dv > 0.0 ? vec2(hi, 1e6) : vec2(-1e6, lo);
  return cv + dv * 0.5 * (lo + hi) > 0.0 ? vec2(lo, hi) : vec2(1.0, 0.0);
}

void main() {
  vec4 farPoint = uProjectionInverse * vec4(vNdc, 1.0, 1.0);
  vec3 viewDir = normalize(farPoint.xyz / farPoint.w);
  vec3 ro = uCameraWorld[3].xyz;
  vec3 rd = normalize(mat3(uCameraWorld) * viewDir);
  vec2 span = cone(ro, rd);
  // Keep to the lit length of the cone.
  float dv = dot(rd, uAxis), cv = dot(ro - uApex, uAxis);
  if (abs(dv) > 1e-5) {
    vec2 slab = vec2(-cv / dv, (uLength - cv) / dv);
    span = vec2(max(span.x, min(slab.x, slab.y)), min(span.y, max(slab.x, slab.y)));
  } else if (cv < 0.0 || cv > uLength) discard;
  span.x = max(span.x, 0.0);
  if (uUseDepth > 0.5) {
    float depth = texture2D(uDepth, vNdc * 0.5 + 0.5).r;
    if (depth < 1.0) span.y = min(span.y, -perspectiveDepthToViewZ(depth, uNear, uFar) / -viewDir.z);
  }
  if (span.y <= span.x) discard;

  const int STEPS = 40;
  float stepLength = (span.y - span.x) / float(STEPS);
  // Interleaved gradient noise, moved every frame: banding becomes fine grain.
  float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy + 5.588238 * mod(uFrame, 64.0), vec2(0.06711056, 0.00583715))));
  vec3 light = vec3(0.0);
  for (int i = 0; i < STEPS; i++) {
    vec3 p = ro + rd * (span.x + (float(i) + jitter) * stepLength);
    vec3 v = p - uApex;
    float along = dot(v, uAxis);
    float edge = smoothstep(uCosOuter, uCosInner, along / max(1e-4, length(v)));
    // Thinner than inverse square, or the lamp end would burn out.
    float falloff = pow(uReach / (along + uReach * 0.18), 1.3) * (1.0 - smoothstep(0.55, 1.0, along / uLength));
    float lit = edge * falloff;
    if (lit < 0.001) continue;
    vec4 s = uShadowMatrix * vec4(p, 1.0);
    s.xyz /= s.w;
#ifdef BEAM_SHADOW
    lit *= texture(uShadow, vec3(s.xy, s.z - 0.0003));
#endif
    vec3 tint = vec3(1.0);
#ifdef BEAM_GOBO
    tint = texture2D(uGobo, s.xy).rgb;
#endif
    if (uDust > 0.0) {
      vec3 q = p * uDustScale + vec3(uTime * 0.11, -uTime * 0.05, uTime * 0.07);
      lit *= max(0.0, 1.0 + uDust * (0.7 * ue_snoise(q) + 0.4 * ue_snoise(q * 2.7 + 9.0)));
    }
    light += tint * lit;
  }
  // Haze scatters forward: a beam glows more when it points toward the camera.
  float c = dot(rd, uAxis);
  float phase = mix(1.0, 0.75 / pow(1.25 + c, 1.5), 0.5);
  gl_FragColor = vec4(uColor * light * stepLength * phase, 1.0);
}
`;

type SpotSpec = Extract<LightSpec, { type: "spot" }>;

const Beam: React.FC<{ spec: SpotSpec; index: number }> = ({ spec, index }) => {
  const runtime = useSceneRuntime();
  const { palette, camera, lights } = runtime;
  const beam = spec.beam!;
  const { mesh, uniforms } = useMemo(() => {
    const u = {
      // Shared with every material drawn over the picture; filled in by the pass that draws it.
      uFocus: { value: 0 },
      uDepth: { value: null as THREE.Texture | null },
      uUseDepth: { value: 0 },
      uResolution: { value: new THREE.Vector2() },
      uViewportH: { value: 0 },
      uNear: { value: 0.1 },
      uFar: { value: 100 },
      uCameraWorld: { value: new THREE.Matrix4() },
      uProjectionInverse: { value: new THREE.Matrix4() },
      uApex: { value: new THREE.Vector3() },
      uAxis: { value: new THREE.Vector3() },
      uColor: { value: new THREE.Color() },
      uCosOuter: { value: 0.9 },
      uCosInner: { value: 0.95 },
      uLength: { value: 10 },
      uReach: { value: 5 },
      uDust: { value: 0 },
      uDustScale: { value: 1 },
      uTime: { value: 0 },
      uFrame: { value: 0 },
      uShadowMatrix: { value: new THREE.Matrix4() },
      uShadow: { value: null as THREE.Texture | null },
      uGobo: { value: null as THREE.Texture | null },
    };
    const material = new THREE.ShaderMaterial({
      vertexShader: BEAM_VERTEX,
      fragmentShader: BEAM_FRAGMENT,
      uniforms: u,
      defines: { ...(spec.shadow !== false ? { BEAM_SHADOW: 1 } : {}), ...(spec.gobo ? { BEAM_GOBO: 1 } : {}) },
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });
    material.userData[PARTICLE_MATERIAL_FLAG] = true;
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
    quad.frustumCulled = false;
    return { mesh: quad, uniforms: u };
  }, [spec]);
  useEffect(
    () => () => {
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
    },
    [mesh],
  );
  useLayoutEffect(() => {
    // The shadow map exists only once the scene has been drawn, so it is picked up at the last moment.
    mesh.onBeforeRender = () => {
      const light = lights.get(index);
      if (!(light instanceof THREE.SpotLight)) return;
      uniforms.uShadow.value = light.shadow.map?.depthTexture ?? null;
      uniforms.uShadowMatrix.value.copy(light.shadow.matrix);
      uniforms.uCameraWorld.value.copy(camera.matrixWorld);
      uniforms.uProjectionInverse.value.copy(camera.projectionMatrixInverse);
    };
  }, [mesh, uniforms, lights, index, camera]);

  useSceneUpdate((ctx) => {
    const position = new THREE.Vector3(...evalVec3(spec.position, ctx));
    const target = targetOf(spec, runtime.nodes, ctx);
    const reach = Math.max(0.1, position.distanceTo(target));
    const half = Math.min(1.5, (evalNumber(spec.angle, ctx) * Math.PI) / 360);
    const strength = evalNumber(beam.strength, ctx) * evalNumber(spec.intensity, ctx);
    uniforms.uApex.value.copy(position);
    uniforms.uAxis.value.copy(target).sub(position).normalize();
    uniforms.uColor.value.copy(resolveColor(spec.color, palette)).multiplyScalar(strength * 0.09);
    uniforms.uCosOuter.value = Math.cos(half);
    uniforms.uCosInner.value = Math.cos(half * (1 - Math.max(0.08, spec.softness)));
    uniforms.uReach.value = reach;
    uniforms.uLength.value = reach * beam.length;
    uniforms.uDust.value = beam.dust;
    uniforms.uDustScale.value = beam.dustScale;
    uniforms.uTime.value = ctx.sceneStart + ctx.t;
    uniforms.uFrame.value = Math.round((ctx.sceneStart + ctx.t) * ctx.fps);
    uniforms.uGobo.value = spec.gobo ? goboTexture(spec.gobo) : null;
    mesh.visible = strength > 0;
  });
  return <primitive object={mesh} />;
};

export const Beams: React.FC<{ specs: LightSpec[] }> = ({ specs }) => (
  <>{specs.map((spec, i) => (spec.type === "spot" && spec.beam ? <Beam key={i} spec={spec} index={i} /> : null))}</>
);
