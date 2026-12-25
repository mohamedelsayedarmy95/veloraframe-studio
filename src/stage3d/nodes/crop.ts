/** Texture window of a cover crop: the picture fills `aspect` undistorted, magnified by `zoom`. */
export function coverCrop(
  aspect: number,
  pictureAspect: number,
  focus: readonly [number, number],
  zoom = 1,
): { repeat: [number, number]; offset: [number, number] } {
  const z = Math.max(1, zoom);
  const [x, y] = aspect > pictureAspect ? [1, pictureAspect / aspect] : [aspect / pictureAspect, 1];
  const repeat: [number, number] = [x / z, y / z];
  const unit = (v: number) => Math.min(1, Math.max(0, v));
  // Picture coordinates run down from the top left; texture coordinates run up.
  return { repeat, offset: [(1 - repeat[0]) * unit(focus[0]), (1 - repeat[1]) * (1 - unit(focus[1]))] };
}
