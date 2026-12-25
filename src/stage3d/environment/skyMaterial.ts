import * as THREE from "three";
import { evalNumber, type EvalContext } from "../../engine/time/animatable";
import { resolveColor } from "../plan";
import type { BackdropSpec, Palette } from "../schema";
import { skyFragment, SKY_VERTEX, type Sky } from "./skies";

export type SkySpec = Extract<BackdropSpec, { type: Sky }>;

export function createSkyMaterial(spec: SkySpec, palette: Palette, seed: number): THREE.ShaderMaterial {
  // Fewer than three colours are repeated in turn.
  const color = (i: number) => ({ value: resolveColor(spec.colors[i % spec.colors.length], palette) });
  return new THREE.ShaderMaterial({
    vertexShader: SKY_VERTEX,
    fragmentShader: skyFragment(spec.type),
    uniforms: {
      uBase: { value: resolveColor(spec.base, palette) },
      uC1: color(0),
      uC2: color(1),
      uC3: color(2),
      uTime: { value: 0 },
      uScale: { value: spec.scale },
      uEnergy: { value: 1 },
      uSeed: { value: (seed % 89) * 0.37 },
      uResolution: { value: new THREE.Vector2(256, 256) },
    },
    side: THREE.BackSide,
    depthWrite: false,
  });
}

export function updateSkyMaterial(
  material: THREE.ShaderMaterial,
  spec: SkySpec,
  ctx: EvalContext,
  resolution: THREE.Vector2,
) {
  material.uniforms.uTime.value = (ctx.sceneStart + ctx.t) * spec.speed;
  material.uniforms.uEnergy.value = evalNumber(spec.energy, ctx);
  material.uniforms.uResolution.value.copy(resolution);
}
