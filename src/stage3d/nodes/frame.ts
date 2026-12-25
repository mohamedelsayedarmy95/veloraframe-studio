import * as THREE from "three";
import type { ImageNodeSpec } from "../schema";

export type FrameWindow = NonNullable<ImageNodeSpec["frame"]>;

/** Size of a pinned card in frame heights, the unit its geometry is built in. */
export const frameCardSize = (frame: FrameWindow, viewportAspect: number) => ({
  width: frame.w * viewportAspect,
  height: frame.h,
});

/**
 * Turns a node's own matrix, in frame heights, into a world matrix that holds it at a fixed place in
 * front of the camera. The camera must already be posed for the moment that is drawn.
 */
export function pinToFrame(matrix: THREE.Matrix4, frame: FrameWindow, camera: THREE.PerspectiveCamera): THREE.Matrix4 {
  const height = 2 * frame.distance * Math.tan((camera.fov * Math.PI) / 360);
  const x = (frame.x + frame.w / 2 - 0.5) * camera.aspect;
  const y = 0.5 - (frame.y + frame.h / 2);
  return matrix
    .premultiply(new THREE.Matrix4().makeTranslation(x, y, 0))
    .premultiply(new THREE.Matrix4().makeScale(height, height, height))
    .premultiply(new THREE.Matrix4().makeTranslation(0, 0, -frame.distance))
    .premultiply(camera.matrixWorld);
}
