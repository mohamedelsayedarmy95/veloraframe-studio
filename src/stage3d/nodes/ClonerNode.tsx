import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { applyMaterialAnimation, createMaterial, materialRecipe } from "../materials/library";
import { resolveColor } from "../plan";
import { useSceneRuntime, useSceneUpdate } from "../runtime";
import type { ClonerNodeSpec } from "../schema";
import { layoutClones, solveClones } from "./cloner";
import { useLogoGeometry } from "./logoGeometry";
import { primitiveGeometry } from "./PrimitiveNode";

/** Hundreds of copies of one shape, drawn in a single call and driven by effectors. */

const DEG = Math.PI / 180;

/** Copies are small and many: the shared shapes get a lighter mesh than a hero object. */
function cloneGeometry(source: Exclude<ClonerNodeSpec["source"], { logo: string }>): THREE.BufferGeometry {
  let g: THREE.BufferGeometry;
  if (source.shape === "sphere") g = new THREE.SphereGeometry(1, 40, 20);
  else if (source.shape === "cylinder") g = new THREE.CylinderGeometry(0.7, 0.7, 1.4, 48, 1);
  else if (source.shape === "torus") g = new THREE.TorusGeometry(0.68, 0.3, 24, 64).rotateX(Math.PI / 2);
  else g = primitiveGeometry(source.shape);
  return source.dimensions ? g.scale(...source.dimensions) : g;
}

export const ClonerNode: React.FC<{ spec: ClonerNodeSpec }> = ({ spec }) => {
  const { palette, seed, sceneId } = useSceneRuntime();
  const logo = "logo" in spec.source ? spec.source : null;
  const logoGeometry = useLogoGeometry(logo?.logo ?? null, logo?.depth ?? 0, logo?.bevel ?? 0);
  const ownGeometry = useMemo(() => {
    if ("logo" in spec.source) return null;
    const g = cloneGeometry(spec.source);
    // Bars grow from their base instead of from the middle.
    if (spec.pivot === "bottom") {
      g.computeBoundingBox();
      g.translate(0, -g.boundingBox!.min.y, 0);
    }
    return g;
  }, [spec.source, spec.pivot]);
  const geometry = ownGeometry ?? logoGeometry;
  useEffect(() => () => ownGeometry?.dispose(), [ownGeometry]);

  const slots = useMemo(
    () => layoutClones(spec.layout, seed, `${sceneId}/${spec.id}`),
    [spec.layout, spec.id, seed, sceneId],
  );
  const material = useMemo(() => {
    const m = createMaterial(materialRecipe(spec.material, palette));
    // Light given off by a copy takes its own colour, so an equalizer can glow bar by bar.
    m.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nattribute float aGlow;\nvarying float vGlow;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvGlow = aGlow;");
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying float vGlow;")
        .replace(
          "#include <emissivemap_fragment>",
          "#include <emissivemap_fragment>\ntotalEmissiveRadiance += vColor.rgb * vGlow;",
        );
    };
    return m;
  }, [spec.material, palette]);
  useEffect(() => () => material.dispose(), [material]);

  const mesh = useMemo(() => {
    if (!geometry) return null;
    const instanced = new THREE.InstancedMesh(geometry.clone(), material, slots.length);
    instanced.geometry.setAttribute("aGlow", new THREE.InstancedBufferAttribute(new Float32Array(slots.length), 1));
    instanced.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(slots.length * 3).fill(1), 3);
    instanced.frustumCulled = false;
    instanced.castShadow = true;
    instanced.receiveShadow = true;
    return instanced;
  }, [geometry, material, slots]);
  useEffect(
    () => () => {
      mesh?.geometry.dispose();
      mesh?.dispose();
    },
    [mesh],
  );

  useSceneUpdate((ctx) => {
    applyMaterialAnimation(material, spec.material, ctx);
    if (!mesh) return;
    const base = resolveColor(spec.color, palette);
    const colorB = resolveColor(spec.colorB ?? spec.color, palette);
    const tint = resolveColor(spec.tint, palette);
    const matrix = new THREE.Matrix4();
    const position = new THREE.Vector3();
    const layoutTurn = new THREE.Quaternion();
    const ownTurn = new THREE.Quaternion();
    const euler = new THREE.Euler();
    const scale = new THREE.Vector3();
    const color = new THREE.Color();
    const offset = new THREE.Vector3();
    const glow = mesh.geometry.getAttribute("aGlow") as THREE.InstancedBufferAttribute;
    solveClones(spec, slots, ctx).forEach((s, i) => {
      const slot = slots[i];
      layoutTurn.setFromEuler(euler.set(slot.rotation[0] * DEG, slot.rotation[1] * DEG, slot.rotation[2] * DEG));
      ownTurn.setFromEuler(euler.set(s.turn[0] * DEG, s.turn[1] * DEG, s.turn[2] * DEG));
      // Movement follows the copy's own axes: on a ring or a sphere, +Y is outward.
      offset.set(...s.move).applyQuaternion(layoutTurn);
      position.set(...slot.position).add(offset);
      scale.set(...s.scale).multiplyScalar(spec.cloneScale);
      mesh.setMatrixAt(i, matrix.compose(position, layoutTurn.multiply(ownTurn), scale));
      const along = spec.colorAlong === "radius" ? slot.radius : slot.k;
      color
        .copy(base)
        .lerp(colorB, along)
        .lerp(tint, Math.min(1, Math.max(0, s.tint)));
      mesh.setColorAt(i, color);
      glow.setX(i, Math.max(0, s.glow));
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor!.needsUpdate = true;
    glow.needsUpdate = true;
  });

  return mesh ? <primitive object={mesh} /> : null;
};
