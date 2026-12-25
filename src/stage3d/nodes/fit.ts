import * as THREE from "three";
import type { EvalContext } from "../../engine/time/animatable";
import type { CameraState } from "../camera/rig";
import type { NodeSpec } from "../schema";
import { nodeMatrix } from "./transform";

/** Moments of the scene at which the framing is measured, as shares of its length. */
const SAMPLES = [0.1, 0.3, 0.5, 0.7, 0.9];

/**
 * How much a node `width` wide (in its own units) must shrink to span at most `share` of the
 * picture's width. Measured with the scene's typical framing, the median over its length: a camera
 * that dives through a word does not make the word tiny, and the size never changes during a shot.
 */
export function fitScale(
  node: NodeSpec,
  width: number,
  share: number,
  nodes: NodeSpec[],
  cameraAt: (ctx: EvalContext) => CameraState,
  aspect: number,
  base: Omit<EvalContext, "t">,
): number {
  const spans = SAMPLES.flatMap((s) => {
    const ctx = { ...base, t: base.sceneLength * s };
    const { matrix, visible } = nodeMatrix(node, nodes, ctx);
    if (!visible) return [];
    const camera = cameraAt(ctx);
    const depth = new THREE.Vector3()
      .setFromMatrixPosition(matrix)
      .sub(camera.position)
      .dot(camera.target.clone().sub(camera.position).normalize());
    if (depth <= 0) return [];
    const frame = 2 * depth * Math.tan((camera.vfov * Math.PI) / 360) * aspect;
    return [(width * new THREE.Vector3().setFromMatrixColumn(matrix, 0).length()) / frame];
  }).sort((a, b) => a - b);
  if (!spans.length) return 1;
  return Math.min(1, share / spans[Math.floor(spans.length / 2)]);
}
