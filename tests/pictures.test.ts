import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { probe } from "../scripts/lib/client-media";
import { preparePicture, readPicture } from "../scripts/lib/pictures";
import { analyzePicture, hashDistance, matchColors, type Pixels } from "../src/engine/pictures/analyze";

function draw(width: number, height: number, color: (x: number, y: number) => [number, number, number]): Pixels {
  const rgb = new Uint8Array(width * height * 3);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) rgb.set(color(x, y), (y * width + x) * 3);
  return { width, height, rgb };
}
const checker = (x: number, y: number, size: number) => (Math.floor(x / size) + Math.floor(y / size)) % 2 === 0;
/** A textured disc on a plain ground. */
const subject = (cx: number, cy: number) =>
  draw(300, 200, (x, y) =>
    Math.hypot(x - cx * 300, y - cy * 200) < 34 ? (checker(x, y, 4) ? [230, 120, 60] : [120, 40, 30]) : [70, 90, 110],
  );

test("the focus lands on the subject, wherever it stands", () => {
  for (const [cx, cy] of [
    [0.25, 0.4],
    [0.75, 0.6],
    [0.5, 0.25],
  ]) {
    const [x, y] = analyzePicture(subject(cx, cy)).focus;
    assert.ok(Math.hypot(x - cx, y - cy) < 0.12, `${x},${y} is far from ${cx},${cy}`);
  }
});

test("an empty picture has a centred focus and no sharpness", () => {
  const { focus, sharpness, contrast } = analyzePicture(draw(64, 64, () => [80, 80, 80]));
  assert.deepEqual(focus, [0.5, 0.5]);
  assert.equal(sharpness, 0);
  assert.equal(contrast, 0);
});

test("a blurred edge is less sharp than a hard one", () => {
  const hard = analyzePicture(draw(200, 100, (x) => (checker(x, 0, 20) ? [220, 220, 220] : [20, 20, 20])));
  const soft = analyzePicture(
    draw(200, 100, (x) => {
      const v = Math.round(120 + 100 * Math.sin(x / 7));
      return [v, v, v];
    }),
  );
  assert.ok(hard.sharpness > soft.sharpness * 5);
});

test("words go to the quiet edge", () => {
  const busyBelow = draw(120, 120, (x, y) => (y > 70 && checker(x, y, 3) ? [250, 250, 250] : [40, 40, 40]));
  assert.equal(analyzePicture(busyBelow).calm, "top");
  const busyAbove = draw(120, 120, (x, y) => (y < 50 && checker(x, y, 3) ? [250, 250, 250] : [40, 40, 40]));
  assert.equal(analyzePicture(busyAbove).calm, "bottom");
});

test("the palette lists the colours by area", () => {
  const { palette } = analyzePicture(draw(100, 100, (x) => (x < 70 ? [200, 30, 30] : [30, 30, 200])));
  assert.deepEqual(palette, ["#c81e1e", "#1e1ec8"]);
});

test("a brighter copy keeps its fingerprint and another picture does not", () => {
  const scene = (k: number, flip: boolean) =>
    analyzePicture(
      draw(180, 120, (x, y) => {
        const u = flip ? 180 - x : x;
        const v = Math.min(255, (80 + 60 * Math.sin(u / 25) + 40 * Math.cos(y / 17)) * k);
        return [v, v * 0.9, v * 0.8];
      }),
    ).hash;
  assert.ok(hashDistance(scene(1, false), scene(1.2, false)) <= 4);
  assert.ok(hashDistance(scene(1, false), scene(1, true)) > 16);
});

test("colour matching pulls a set together, within limits, and leaves a matched set alone", () => {
  const same = { brightness: 0.45, mean: [0.45, 0.45, 0.45] as [number, number, number] };
  assert.deepEqual(matchColors([same, same, same])[1], { gamma: 1, gain: [1, 1, 1] });
  const dark = { brightness: 0.1, mean: [0.14, 0.09, 0.07] as [number, number, number] };
  const [, , fix] = matchColors([same, same, dark]);
  assert.ok(fix.gamma < 1 && fix.gamma >= 0.74, `gamma ${fix.gamma}`);
  assert.ok(fix.gain[0] < 1 && fix.gain[2] > 1);
  assert.ok(fix.gain.every((g) => g > 0.85 && g < 1.18));
  assert.deepEqual(matchColors([]), []);
});

test("a picture turned by its camera is measured and prepared upright", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "pictures-"));
  try {
    const plain = path.join(dir, "plain.jpg");
    const args = ["-v", "error", "-f", "lavfi", "-i", "testsrc2=s=64x48", "-frames:v", "1", plain];
    assert.equal(spawnSync("ffmpeg", args, { windowsHide: true }).status, 0);
    // An EXIF block with one entry: Orientation (0x0112) = 6, a quarter turn.
    const exif = Buffer.from("ffe1002245786966000049492a0008000000010012010300010000000600000000000000", "hex");
    const jpeg = fs.readFileSync(plain);
    const turned = path.join(dir, "turned.jpg");
    fs.writeFileSync(turned, Buffer.concat([jpeg.subarray(0, 2), exif, jpeg.subarray(2)]));

    const scanned = probe(turned, "jpeg_pipe");
    assert.deepEqual([scanned.width, scanned.height], [64, 48]);
    assert.deepEqual([scanned.displayWidth, scanned.displayHeight], [48, 64]);
    const read = readPicture(turned);
    assert.deepEqual([read.width, read.height], [48, 64]);
    const ready = path.join(dir, "ready.jpg");
    preparePicture(read, ready, { gain: [1, 1, 1], gamma: 1 });
    const upright = probe(ready, "jpeg_pipe");
    assert.ok(upright.width < upright.height && upright.rotation === 0);
  } finally {
    fs.rmSync(dir, { recursive: true });
  }
});
