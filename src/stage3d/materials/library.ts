import * as THREE from "three";
import { evalNumber, type EvalContext } from "../../engine/time/animatable";
import { rng } from "../../engine/time/rng";
import { resolveColor } from "../plan";
import type { MaterialPreset, MaterialSpec, Palette } from "../schema";

/**
 * Material library. Every preset is a physically based MeshPhysicalMaterial (or, for wireGlow,
 * an unlit emissive wireframe) lit by the scene's studio environment — never a flat fake.
 */

export interface MaterialRecipe {
  kind: "physical" | "basic";
  params: THREE.MeshPhysicalMaterialParameters & THREE.MeshBasicMaterialParameters;
  /** Extra shading on top of the physical model. */
  finish?: "holographic";
}

/** Presets whose colour lives in more than the base colour take the spec's own colour themselves. */
const TINTED: ReadonlySet<MaterialPreset> = new Set(["velvet", "gel"]);

const PRESETS: Record<MaterialPreset, (palette: Palette, color?: THREE.Color) => MaterialRecipe> = {
  chrome: () => ({ kind: "physical", params: { color: 0xffffff, metalness: 1, roughness: 0.06 } }),
  liquidChrome: () => ({
    kind: "physical",
    params: {
      color: 0xf4f6f8,
      metalness: 1,
      roughness: 0.03,
      clearcoat: 1,
      clearcoatRoughness: 0.02,
      iridescence: 0.35,
      iridescenceIOR: 1.6,
      iridescenceThicknessRange: [180, 620],
    },
  }),
  brushedMetal: () => ({
    kind: "physical",
    params: { color: 0xc9ccd1, metalness: 1, roughness: 0.32, anisotropy: 0.85, anisotropyRotation: Math.PI / 2 },
  }),
  glass: () => ({
    kind: "physical",
    params: {
      color: 0xffffff,
      metalness: 0,
      roughness: 0.04,
      transmission: 1,
      thickness: 1.1,
      ior: 1.5,
      specularIntensity: 1,
      attenuationColor: new THREE.Color(0xdfefff),
      attenuationDistance: 2.5,
    },
  }),
  iridescentGlass: () => ({
    kind: "physical",
    params: {
      color: 0xffffff,
      metalness: 0,
      roughness: 0.05,
      transmission: 1,
      thickness: 1.4,
      ior: 1.45,
      iridescence: 1,
      iridescenceIOR: 1.33,
      iridescenceThicknessRange: [120, 820],
      dispersion: 0.25,
    },
  }),
  ceramic: () => ({
    kind: "physical",
    params: { color: 0xf2f1ee, metalness: 0, roughness: 0.38, clearcoat: 0.7, clearcoatRoughness: 0.18 },
  }),
  obsidian: () => ({
    kind: "physical",
    params: { color: 0x0b0c0e, metalness: 0.1, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05 },
  }),
  neonEmissive: (p) => ({
    kind: "physical",
    params: {
      color: 0x050505,
      metalness: 0,
      roughness: 0.4,
      emissive: resolveColor("palette.primary", p),
      emissiveIntensity: 4,
    },
  }),
  gold: () => ({ kind: "physical", params: { color: 0xffcb6b, metalness: 1, roughness: 0.17 } }),
  roseGold: () => ({ kind: "physical", params: { color: 0xf2b09a, metalness: 1, roughness: 0.18 } }),
  copper: () => ({ kind: "physical", params: { color: 0xe08a5e, metalness: 1, roughness: 0.24 } }),
  titanium: () => ({ kind: "physical", params: { color: 0x8f8b85, metalness: 1, roughness: 0.42 } }),
  blackChrome: () => ({
    kind: "physical",
    params: { color: 0x3a3d44, metalness: 1, roughness: 0.09, clearcoat: 1, clearcoatRoughness: 0.04 },
  }),
  carPaint: (p) => ({
    kind: "physical",
    // Metallic flake under a clear, wet coat.
    params: {
      color: resolveColor("palette.primary", p),
      metalness: 0.62,
      roughness: 0.38,
      clearcoat: 1,
      clearcoatRoughness: 0.03,
    },
  }),
  pearl: () => ({
    kind: "physical",
    params: {
      color: 0xf6efe9,
      metalness: 0.08,
      roughness: 0.26,
      clearcoat: 1,
      clearcoatRoughness: 0.08,
      iridescence: 0.75,
      iridescenceIOR: 1.55,
      iridescenceThicknessRange: [260, 460],
      sheen: 0.4,
      sheenColor: new THREE.Color(0xffd9ec),
      sheenRoughness: 0.4,
    },
  }),
  holographic: () => ({
    kind: "physical",
    params: { color: 0xf3f3f7, metalness: 1, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.05 },
    finish: "holographic",
  }),
  plastic: (p) => ({
    kind: "physical",
    params: {
      color: resolveColor("palette.primary", p),
      metalness: 0,
      roughness: 0.22,
      clearcoat: 0.6,
      clearcoatRoughness: 0.1,
    },
  }),
  softTouch: (p) => ({
    kind: "physical",
    params: {
      color: resolveColor("palette.surface", p),
      metalness: 0,
      roughness: 0.68,
      sheen: 0.5,
      sheenColor: new THREE.Color(0xffffff),
      sheenRoughness: 0.5,
    },
  }),
  rubber: () => ({ kind: "physical", params: { color: 0x17181b, metalness: 0, roughness: 0.82 } }),
  velvet: (p, color = resolveColor("palette.primary", p)) => ({
    kind: "physical",
    params: {
      color: color.clone().multiplyScalar(0.45),
      metalness: 0,
      roughness: 1,
      specularIntensity: 0.15,
      sheen: 0.7,
      sheenColor: color.clone().lerp(new THREE.Color(1, 1, 1), 0.12),
      sheenRoughness: 0.42,
    },
  }),
  frostedGlass: () => ({
    kind: "physical",
    params: {
      color: 0xffffff,
      metalness: 0,
      roughness: 0.42,
      transmission: 1,
      thickness: 1.2,
      ior: 1.45,
      attenuationColor: new THREE.Color(0xeaf3ff),
      attenuationDistance: 3,
    },
  }),
  gel: (p, color = resolveColor("palette.primary", p)) => ({
    kind: "physical",
    params: {
      color: 0xffffff,
      metalness: 0,
      roughness: 0.12,
      transmission: 1,
      thickness: 2,
      ior: 1.4,
      clearcoat: 1,
      clearcoatRoughness: 0.04,
      attenuationColor: color,
      attenuationDistance: 0.6,
    },
  }),
  wireGlow: (p) => ({
    kind: "basic",
    params: { color: resolveColor("palette.primary", p).multiplyScalar(3), wireframe: true },
  }),
};

/** Static recipe for a material spec (structure + initial values). */
export function materialRecipe(spec: MaterialSpec, palette: Palette): MaterialRecipe {
  const preset = typeof spec === "string" ? spec : spec.preset;
  const color = typeof spec !== "string" && spec.color ? resolveColor(spec.color, palette) : undefined;
  const recipe = PRESETS[preset](palette, color);
  if (typeof spec !== "string") {
    if (spec.color && !TINTED.has(preset)) recipe.params.color = resolveColor(spec.color, palette);
    if (spec.emissive) recipe.params.emissive = resolveColor(spec.emissive, palette);
  }
  return recipe;
}

/**
 * Physical-material view of any material. Duck-typed on purpose: three-custom-shader-material
 * copies MeshPhysicalMaterial's properties onto a plain Material, so `instanceof` is false for
 * morphs even though they shade physically.
 */
export function asPhysical(material: THREE.Material): THREE.MeshPhysicalMaterial | null {
  return "transmission" in material && "iridescence" in material ? (material as THREE.MeshPhysicalMaterial) : null;
}

export const isTransmissive = (material: THREE.Material) => (asPhysical(material)?.transmission ?? 0) > 0;

/** Applies the animatable parts of a material spec at the current time. */
export function applyMaterialAnimation(target: THREE.Material, spec: MaterialSpec, ctx: EvalContext) {
  const material = asPhysical(target);
  if (typeof spec === "string" || !material) return;
  if (spec.roughness !== undefined) material.roughness = evalNumber(spec.roughness, ctx);
  if (spec.metalness !== undefined) material.metalness = evalNumber(spec.metalness, ctx);
  if (spec.emissiveIntensity !== undefined) material.emissiveIntensity = evalNumber(spec.emissiveIntensity, ctx);
  if (spec.iridescence !== undefined) material.iridescence = evalNumber(spec.iridescence, ctx);
}

/** Creates a plain (non-morphing) material from a recipe. */
export function createMaterial(recipe: MaterialRecipe): THREE.Material {
  if (recipe.kind === "basic") return new THREE.MeshBasicMaterial(recipe.params);
  const material = new THREE.MeshPhysicalMaterial(recipe.params);
  if (recipe.params.anisotropy) material.roughnessMap = brushedRoughnessMap();
  applyFinish(material, recipe);
  return material;
}

/** Edits the fragment shader. `name` keeps programs with different edits apart in the renderer's cache. */
function patchFragment(material: THREE.Material, name: string, chunk: string, glsl: string) {
  const { onBeforeCompile } = material;
  material.onBeforeCompile = (shader, renderer) => {
    shader.fragmentShader = shader.fragmentShader.replace(`#include <${chunk}>`, glsl);
    onBeforeCompile.call(material, shader, renderer);
  };
  const key = material.customProgramCacheKey();
  material.customProgramCacheKey = () => `${key}-${name}`;
}

/** Shader parts of a finish that the material's own parameters cannot express. */
export function applyFinish(material: THREE.Material, recipe: MaterialRecipe) {
  // Brushed metal takes its direction from the texture coordinates. Where they are missing or do not
  // change, the direction is zero and direct light divides by zero: one such pixel, spread by bloom,
  // blacks out the frame. Any direction along the surface is valid there.
  if (recipe.params.anisotropy) {
    patchFragment(
      material,
      "brushed",
      "normal_fragment_begin",
      /* glsl */ `#include <normal_fragment_begin>
      if (!(length(cross(tbn[0], tbn[1])) > 1e-4)) {
        tbn[0] = normalize(cross(abs(normal.y) < 0.99 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0), normal));
        tbn[1] = cross(normal, tbn[0]);
      }`,
    );
  }
  // Holographic foil: the metal's own colour runs through the spectrum as the viewing angle changes.
  if (recipe.finish === "holographic") {
    patchFragment(
      material,
      "holographic",
      "lights_physical_fragment",
      /* glsl */ `
      float ueFoil = dot(normalize(vViewPosition), normal) * 2.4 + dot(normal, vec3(0.5, 0.75, 0.0));
      vec3 ueSpectrum = 0.5 + 0.5 * cos(6.2831853 * (ueFoil + vec3(0.0, 0.33, 0.67)));
      diffuseColor.rgb *= mix(vec3(1.0), 0.18 + 1.1 * ueSpectrum, 0.85);
      #include <lights_physical_fragment>`,
    );
  }
}

let brushedMap: THREE.DataTexture | null = null;

/**
 * Seeded brushed-metal roughness texture: fine directional streaks (long along U, thin along V).
 * Generated once on the CPU from a fixed seed, so every frame and every render tab gets the same map.
 */
export function brushedRoughnessMap(): THREE.DataTexture {
  if (brushedMap) return brushedMap;
  const w = 1024;
  const h = 1024;
  const data = new Uint8Array(w * h * 4);
  const r = rng(1, "brushed-metal-roughness");
  const rows = new Float32Array(h);
  for (let y = 0; y < h; y++) rows[y] = r();
  for (let y = 0; y < h; y++) {
    // Each row is one "brush stroke": a base value plus slow variation along its length.
    const base = 0.75 + 0.25 * (0.6 * rows[y] + 0.4 * rows[(y + 1) % h]);
    const phase = rows[(y * 7) % h] * 6.283;
    for (let x = 0; x < w; x++) {
      const v = base * (0.92 + 0.08 * Math.sin(phase + x * 0.004));
      const g = Math.round(Math.min(1, v) * 255);
      const i = (y * w + x) * 4;
      data[i] = g;
      data[i + 1] = g; // roughnessMap reads the green channel
      data[i + 2] = g;
      data[i + 3] = 255;
    }
  }
  brushedMap = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  brushedMap.wrapS = THREE.RepeatWrapping;
  brushedMap.wrapT = THREE.RepeatWrapping;
  brushedMap.repeat.set(1, 3);
  brushedMap.anisotropy = 8;
  brushedMap.magFilter = THREE.LinearFilter;
  brushedMap.minFilter = THREE.LinearMipmapLinearFilter;
  brushedMap.generateMipmaps = true;
  brushedMap.needsUpdate = true;
  return brushedMap;
}
