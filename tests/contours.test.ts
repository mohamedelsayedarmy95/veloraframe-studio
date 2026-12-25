import assert from "node:assert/strict";
import { describe, it } from "node:test";
import * as THREE from "three";
import {
  sharpenCorners,
  signedArea,
  simplifyLoop,
  toRegions,
  traceField,
  type Point,
} from "../src/stage3d/nodes/contours";
import { extrudeRegions } from "../src/stage3d/nodes/textGeometry";

const SIZE = 80;
/** Coverage of rectangles, drawn (1) or erased (0) in order. */
function draw(...rects: Array<[number, number, number, number, number]>) {
  const field = new Float32Array(SIZE * SIZE);
  for (const [x0, y0, x1, y1, v] of rects)
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) field[y * SIZE + x] = v;
  return field;
}
const trace = (field: Float32Array) =>
  toRegions(
    traceField(field, SIZE, SIZE).map((l) =>
      sharpenCorners(simplifyLoop(l, 0.14), 1.6).map(([x, y]): Point => [x, -y]),
    ),
  );

describe("Outlines from pixels", () => {
  it("restores the exact corners of a letter E", () => {
    const [e, ...rest] = trace(
      draw([10, 10, 20, 50, 1], [10, 10, 45, 18, 1], [10, 26, 40, 34, 1], [10, 42, 45, 50, 1]),
    );
    assert.equal(rest.length, 0);
    assert.equal(e.outline.length, 12);
    assert.ok(Math.abs(signedArea(e.outline) - 960) < 1e-3, String(signedArea(e.outline)));
  });
  it("finds holes, and islands inside holes", () => {
    const regions = trace(draw([5, 5, 75, 75, 1], [15, 15, 65, 65, 0], [30, 30, 50, 50, 1]));
    assert.deepEqual(regions.map((r) => r.holes.length).sort(), [0, 1]);
    const frame = regions.find((r) => r.holes.length)!;
    assert.ok(signedArea(frame.outline) > 0 && signedArea(frame.holes[0]) < 0);
  });
  it("follows a circle to a tenth of a pixel", () => {
    const field = new Float32Array(SIZE * SIZE);
    for (let y = 0; y < SIZE; y++)
      for (let x = 0; x < SIZE; x++) field[y * SIZE + x] = Math.min(1, Math.max(0, 25.5 - Math.hypot(x - 40, y - 40)));
    const [circle] = trace(field);
    const worst = Math.max(...circle.outline.map(([x, y]) => Math.abs(Math.hypot(x - 40, y + 40) - 25)));
    assert.ok(worst < 0.1, `${worst.toFixed(3)} px off, ${circle.outline.length} points`);
  });
  it("builds a closed solid of the right volume, with normals facing out", () => {
    const regions = trace(draw([10, 10, 20, 50, 1], [10, 10, 45, 18, 1], [10, 26, 40, 34, 1], [10, 42, 45, 50, 1]));
    for (const bevel of [0, 1.2]) {
      const g = extrudeRegions(regions, 10, bevel)!;
      const p = g.getAttribute("position");
      const n = g.getAttribute("normal");
      const index = g.getIndex()!;
      let volume = 0;
      for (let i = 0; i < index.count; i += 3) {
        const [a, b, c] = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(p, index.getX(i + k)));
        const face = b.clone().sub(a).cross(c.clone().sub(a));
        volume += a.dot(face) / 6;
        if (face.length() > 1e-6)
          assert.ok(face.dot(new THREE.Vector3().fromBufferAttribute(n, index.getX(i))) > 0, "a face points inward");
      }
      const full = 960 * 10;
      assert.ok(
        bevel === 0 ? Math.abs(volume - full) < 1 : volume < full && volume > full * 0.95,
        `${bevel}: ${volume}`,
      );
    }
  });
});
