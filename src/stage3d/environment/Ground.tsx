import React, { useEffect, useLayoutEffect, useMemo } from "react";
import * as THREE from "three";
import { evalNumber } from "../../engine/time/animatable";
import { resolveColor } from "../plan";
import { useSceneRuntime, useSceneUpdate } from "../runtime";
import type { GroundSpec } from "../schema";
import { NOISE_GLSL } from "../shaders/glsl";

/**
 * A floor that mirrors the scene. The scene is drawn once more from below the floor; the floor then
 * blurs that picture by its own roughness and by how far the reflected thing stands from it, so
 * reflections are sharp where an object touches the ground and soften with height, as in life.
 * It takes light and shadow like any other surface and melts into the backdrop at its edge.
 */
const SCALE = 0.5;

const PARS = /* glsl */ `
uniform sampler2D uUeMirror;
uniform sampler2D uUeMirrorDepth;
uniform mat4 uUeMirrorMatrix;
uniform mat4 uUeMirrorInverse;
uniform vec3 uUeEye;
uniform vec2 uUeMirrorSize;
uniform float uUeReflect;
uniform float uUeBlur;
uniform float uUeFocal;
uniform float uUeRipple;
uniform float uUeRippleScale;
uniform float uUeTime;
uniform vec4 uUeFade;
varying vec3 vUeWorld;
${NOISE_GLSL}
vec2 ueRipple(vec2 p) {
  if (uUeRipple <= 0.0) return vec2(0.0);
  vec3 q = vec3(p * uUeRippleScale, uUeTime);
  const float e = 0.05;
  float h = ue_snoise(q) + 0.5 * ue_snoise(q * vec3(2.3, 2.3, 1.4) + 7.0);
  float hx = ue_snoise(q + vec3(e, 0.0, 0.0)) + 0.5 * ue_snoise((q + vec3(e, 0.0, 0.0)) * vec3(2.3, 2.3, 1.4) + 7.0);
  float hz = ue_snoise(q + vec3(0.0, e, 0.0)) + 0.5 * ue_snoise((q + vec3(0.0, e, 0.0)) * vec3(2.3, 2.3, 1.4) + 7.0);
  // Waves smaller than a pixel would only sparkle.
  float detail = length(fwidth(p)) * uUeRippleScale;
  return vec2(hx - h, hz - h) / e * uUeRipple * (1.0 - smoothstep(0.05, 0.6, detail));
}
/** How far beyond the floor the mirrored thing at uv lies, in world units. Sky and empty space are far away. */
float ueTravel(vec2 uv, float ground) {
  float d = textureLod(uUeMirrorDepth, uv, 0.0).r;
  if (d >= 1.0) return 1000.0;
  vec4 w = uUeMirrorInverse * vec4(uv, d, 1.0);
  return max(0.0, distance(w.xyz / w.w, uUeEye) - ground);
}
const int UE_TAPS = 36;
vec4 ueReflection(vec2 slope) {
  vec4 clip = uUeMirrorMatrix * vec4(vUeWorld, 1.0);
  vec2 uv = clip.xy / clip.w + slope * 0.02;
  float ground = distance(vUeWorld, uUeEye);
  float spin = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2831853;
  float aspect = uUeMirrorSize.x / uUeMirrorSize.y;
  // Everything mirrored here spreads by its own distance from the floor. Taps sit closer together
  // towards the middle, so the same few find both a sharp contact and a wide haze.
  float widest = clamp(uUeBlur * uUeFocal, 1e-5, 0.16);
  float own = ueTravel(uv, ground);
  vec4 sum = vec4(0.0);
  float total = 0.0;
  for (int i = 0; i < UE_TAPS; i++) {
    float inner = pow(float(i) / float(UE_TAPS), 1.5), outer = pow(float(i + 1) / float(UE_TAPS), 1.5);
    float r = i == 0 ? 0.0 : 0.5 * (inner + outer), area = outer * outer - inner * inner;
    float a = float(i) * 2.3999632 + spin;
    vec2 at = uv + r * widest * vec2(cos(a) / aspect, sin(a));
    // What lies behind the thing seen here cannot spread over it.
    float travel = min(ueTravel(at, ground), own);
    float spread = max(travel / (ground + travel), 0.012);
    float reach = r / spread, w = max(0.0, 1.0 - reach * reach) * area / (spread * spread);
    if (w <= 0.0) continue;
    sum += textureLod(uUeMirror, at, max(0.0, log2(sqrt(area) * widest * uUeMirrorSize.y))) * w;
    total += w;
  }
  return sum / total;
}
`;

export const Ground: React.FC<{ spec: GroundSpec }> = ({ spec }) => {
  const { palette, resolution, prepasses, camera } = useSceneRuntime();

  const uniforms = useMemo(
    () => ({
      uUeMirror: { value: null as THREE.Texture | null },
      uUeMirrorDepth: { value: null as THREE.Texture | null },
      uUeMirrorMatrix: { value: new THREE.Matrix4() },
      uUeMirrorInverse: { value: new THREE.Matrix4() },
      uUeEye: { value: new THREE.Vector3() },
      uUeMirrorSize: { value: new THREE.Vector2(1, 1) },
      uUeReflect: { value: 0 },
      uUeBlur: { value: 0 },
      uUeFocal: { value: 1 },
      uUeRipple: { value: 0 },
      uUeRippleScale: { value: 1 },
      uUeTime: { value: 0 },
      uUeFade: { value: new THREE.Vector4() },
    }),
    [],
  );

  const mesh = useMemo(() => {
    const material = new THREE.MeshPhysicalMaterial({ transparent: true });
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vUeWorld;")
        .replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nvUeWorld = (modelMatrix * vec4(position, 1.0)).xyz;",
        );
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", `#include <common>\n${PARS}`)
        .replace(
          "#include <normal_fragment_maps>",
          "#include <normal_fragment_maps>\nvec2 ueSlope = ueRipple(vUeWorld.xz);\nnormal = normalize(normal - (viewMatrix * vec4(ueSlope.x, 0.0, ueSlope.y, 0.0)).xyz * 0.25);",
        )
        .replace(
          "#include <opaque_fragment>",
          /* glsl */ `
          vec4 ueMirrored = ueReflection(ueSlope);
          float ueFacing = clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0);
          float ueStrength = clamp(uUeReflect * mix(0.45, 1.0, pow(1.0 - ueFacing, 3.0)), 0.0, 1.0);
          // The mirror shows this scene, so it takes the place of the studio panels' own reflections.
          // Waves face every way and still catch a little of their light.
          outgoingLight -= reflectedLight.indirectSpecular * min(1.0, uUeReflect * 1.6) * (uUeRipple > 0.0 ? 0.85 : 1.0);
          outgoingLight = outgoingLight * (1.0 - ueMirrored.a * ueStrength) + ueMirrored.rgb * ueStrength;
          diffuseColor.a = 1.0 - smoothstep(uUeFade.z, uUeFade.w, distance(vUeWorld.xz, uUeFade.xy));
          #include <opaque_fragment>`,
        );
    };
    material.customProgramCacheKey = () => "ue-ground";
    const plane = new THREE.Mesh(new THREE.CircleGeometry(1, 128), material);
    plane.rotation.x = -Math.PI / 2;
    plane.renderOrder = -5; // under other see-through things
    plane.userData.receiveOnly = true;
    return plane;
  }, [uniforms]);
  const material = mesh.material as THREE.MeshPhysicalMaterial;
  useEffect(
    () => () => {
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
    },
    [mesh],
  );

  const target = useMemo(() => {
    const [w, h] = [Math.max(1, Math.round(resolution.x * SCALE)), Math.max(1, Math.round(resolution.y * SCALE))];
    const rt = new THREE.WebGLRenderTarget(w, h, {
      type: THREE.HalfFloatType,
      samples: 4,
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
      depthTexture: new THREE.DepthTexture(w, h, THREE.FloatType),
    });
    return rt;
  }, [resolution]);
  useEffect(
    () => () => {
      target.depthTexture?.dispose();
      target.dispose();
    },
    [target],
  );

  useSceneUpdate((ctx) => {
    material.color.copy(resolveColor(spec.color, palette));
    material.roughness = spec.roughness;
    material.metalness = spec.metalness;
    mesh.position.set(spec.center[0], evalNumber(spec.height, ctx), spec.center[1]);
    mesh.scale.setScalar(spec.radius);
    uniforms.uUeReflect.value = evalNumber(spec.reflect, ctx);
    uniforms.uUeBlur.value = spec.roughness ** 1.5 * 0.9;
    uniforms.uUeRipple.value = evalNumber(spec.ripple, ctx);
    uniforms.uUeRippleScale.value = spec.rippleScale;
    uniforms.uUeTime.value = (ctx.sceneStart + ctx.t) * 0.35;
    uniforms.uUeFade.value.set(spec.center[0], spec.center[1], spec.radius * 0.3, spec.radius * 0.97);
  });

  useLayoutEffect(() => {
    const eye = new THREE.PerspectiveCamera();
    const pass = {
      run: (gl: THREE.WebGLRenderer, scene: THREE.Scene) => {
        const height = mesh.position.y;
        // From below the floor there is nothing to mirror.
        if (uniforms.uUeReflect.value <= 0 || camera.position.y <= height) {
          uniforms.uUeReflect.value = 0;
          return;
        }
        // The camera mirrored in the floor. The floor looks its picture up through the same matrix.
        const flip = (v: THREE.Vector3) => v.setY(2 * height - v.y);
        const forward = new THREE.Vector3(0, 0, -1).transformDirection(camera.matrixWorld);
        const up = new THREE.Vector3(0, 1, 0).transformDirection(camera.matrixWorld);
        eye.position.copy(flip(camera.position.clone()));
        eye.up.set(up.x, -up.y, up.z);
        eye.lookAt(flip(camera.position.clone().add(forward)));
        eye.projectionMatrix.copy(camera.projectionMatrix);
        eye.near = camera.near;
        eye.far = camera.far;
        eye.updateMatrixWorld(true);

        const toTexture = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
        uniforms.uUeMirrorMatrix.value.copy(toTexture).multiply(eye.projectionMatrix).multiply(eye.matrixWorldInverse);
        uniforms.uUeMirrorInverse.value.copy(uniforms.uUeMirrorMatrix.value).invert();
        uniforms.uUeEye.value.copy(eye.position);
        uniforms.uUeFocal.value = 0.5 / Math.tan((camera.fov * Math.PI) / 360);

        // Nothing under the floor may show up in the mirror.
        const clip = [new THREE.Plane(new THREE.Vector3(0, 1, 0), -height + 0.001)];
        const hidden: THREE.Object3D[] = [mesh];
        scene.traverse((o) => o.userData.unlit && !o.userData.mirrored && o.visible && hidden.push(o));
        hidden.forEach((o) => (o.visible = false));
        const { background } = scene;
        scene.background = null;
        const [clearColor, clearAlpha] = [gl.getClearColor(new THREE.Color()), gl.getClearAlpha()];
        const { clippingPlanes, autoClear } = gl;
        gl.setClearColor(0x000000, 0);
        gl.clippingPlanes = clip;
        gl.autoClear = true;
        gl.setRenderTarget(target);
        gl.render(scene, eye);
        gl.setRenderTarget(null);
        gl.clippingPlanes = clippingPlanes;
        gl.autoClear = autoClear;
        gl.setClearColor(clearColor, clearAlpha);
        scene.background = background;
        hidden.forEach((o) => (o.visible = true));
        uniforms.uUeMirror.value = target.texture;
        uniforms.uUeMirrorDepth.value = target.depthTexture;
        uniforms.uUeMirrorSize.value.set(target.width, target.height);
      },
    };
    prepasses.add(pass);
    return () => void prepasses.delete(pass);
  }, [mesh, target, uniforms, camera, prepasses]);

  return <primitive object={mesh} />;
};
