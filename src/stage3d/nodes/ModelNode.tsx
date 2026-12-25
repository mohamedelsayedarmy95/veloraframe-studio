import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import { lengthToSeconds, resolveTimeRef } from "../../engine/time/timeRef";
import { useAsset } from "../assets";
import { applyMaterialAnimation, createMaterial, materialRecipe } from "../materials/library";
import { useSceneRuntime, useSceneUpdate } from "../runtime";
import type { ModelNodeSpec } from "../schema";
import { mediaUrl } from "./MediaNode";

/** glTF models (.glb/.gltf) with their own materials and animation clips, on the film's clock. */

async function loadModel(src: string): Promise<GLTF> {
  try {
    return await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(mediaUrl(src));
  } catch (cause) {
    throw new Error(
      `Model "${src}" failed to load: ${(cause as Error).message}. Put a .glb under public/ (Draco compression is not supported).`,
      { cause },
    );
  }
}

export const ModelNode: React.FC<{ spec: ModelNodeSpec }> = ({ spec }) => {
  const { palette } = useSceneRuntime();
  const gltf = useAsset<GLTF>(`model ${spec.src}`, () => loadModel(spec.src));
  const override = useMemo(
    () => (spec.material ? createMaterial(materialRecipe(spec.material, palette)) : null),
    [spec.material, palette],
  );
  useEffect(() => () => override?.dispose(), [override]);

  const model = useMemo(() => {
    if (!gltf) return null;
    const root = cloneSkinned(gltf.scene); // the loaded file is shared between scenes
    root.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.frustumCulled = false; // skinned bounds do not follow the animation
      if (override && (!spec.meshes || spec.meshes.includes(mesh.name))) mesh.material = override;
    });
    // Normalised like every other node: centred, largest side = 1, so `scale` means world units.
    const box = new THREE.Box3().setFromObject(root);
    const size = box.getSize(new THREE.Vector3());
    const fit = spec.normalize ? 1 / Math.max(size.x, size.y, size.z, 1e-6) : 1;
    const frame = new THREE.Group();
    frame.add(root);
    if (spec.normalize) {
      frame.scale.setScalar(fit);
      root.position.sub(box.getCenter(new THREE.Vector3()));
    }
    const mixer = new THREE.AnimationMixer(root);
    const clips = gltf.animations;
    const clip = spec.animation
      ? spec.animation.clip === undefined
        ? clips[0]
        : clips.find((c) => c.name === spec.animation!.clip)
      : null;
    if (spec.animation && !clip) {
      throw new Error(
        `Model "${spec.src}": no animation "${spec.animation.clip ?? "(first)"}". It has: ${clips.map((c) => c.name).join(", ") || "none"}.`,
      );
    }
    if (clip) mixer.clipAction(clip).play();
    return { frame, mixer, clip };
  }, [gltf, override, spec]);

  useSceneUpdate((ctx) => {
    if (override && spec.material) applyMaterialAnimation(override, spec.material, ctx);
    if (!model?.clip || !spec.animation) return;
    const { at, speed, loop, trim } = spec.animation;
    const local = Math.max(0, ctx.t - resolveTimeRef(at, ctx)) * speed + lengthToSeconds(trim, ctx.fps, ctx.grid);
    const { duration } = model.clip;
    model.mixer.setTime(loop ? local % duration : Math.min(local, duration - 1e-4));
  });

  return model ? <primitive object={model.frame} /> : null;
};
