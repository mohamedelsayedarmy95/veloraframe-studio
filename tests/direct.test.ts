import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";
import { compileFilm } from "../src/engine/compile/compile";
import {
  directFilm,
  pictureScore,
  withoutRepeats,
  type DirectedPicture,
  type DirectOptions,
} from "../src/engine/direct/direct";
import { aspectOfWindow, contain, grid, keptShare, split } from "../src/engine/direct/layout";
import { scrimGradient } from "../src/layer2d/Backing";
import { sideOf } from "../src/layer2d/layout";
import { letterClusters } from "../src/layer2d/text/arabic";
import { coverCrop } from "../src/stage3d/nodes/crop";
import { pinToFrame } from "../src/stage3d/nodes/frame";
import { problems, stretches, type FilmReport } from "../scripts/lib/film-check";

const near = (a: number, b: number, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} is not ${b}`);
const SHAPES: Array<[number, number]> = [
  [3000, 2000],
  [2000, 3000],
  [2400, 2400],
  [4000, 1800],
];
const picture = (i: number, [width, height] = SHAPES[i % SHAPES.length]): DirectedPicture => ({
  name: `${i}.jpg`,
  src: `photo-films/t/${i}.jpg`,
  soft: `photo-films/t/${i}-soft.jpg`,
  width,
  height,
  stats: {
    focus: [0.1 + ((i * 0.23) % 0.8), 0.1 + ((i * 0.37) % 0.8)],
    sharpness: 0.2 + (i % 5) * 0.03,
    brightness: 0.45,
    mean: [0.45, 0.45, 0.45],
    contrast: 0.7,
    palette: ["#808080"],
    calm: i % 2 ? "top" : "bottom",
    hash: (i * 2654435761).toString(16).padStart(16, "0").slice(-16),
  },
});
const options = (extra: Partial<DirectOptions> = {}): DirectOptions => ({
  id: "t",
  title: "Title",
  look: "keynote",
  energy: "driving",
  aspects: ["16x9", "9x16", "1x1"],
  audio: { grid: { bpm: 120 } },
  ...extra,
});
const set = (n: number) => Array.from({ length: n }, (_, i) => picture(i));

test("any number of pictures makes a film that compiles in every frame shape, as long as its music", () => {
  for (const energy of ["driving", "gentle"] as const)
    for (const n of [1, 2, 3, 4, 5, 7, 9, 13, 24, 40]) {
      const { film, bars, sections, dropped } = directFilm(set(n), options({ energy, subtitle: "Line" }));
      assert.deepEqual(dropped, []);
      assert.equal(
        sections.reduce((a, s) => a + s.bars, 0),
        bars,
      );
      for (const aspect of [undefined, "16x9", "9x16", "1x1"] as const) {
        const compiled = compileFilm(film, aspect);
        assert.equal(compiled.durationInFrames, bars * 2 * 30, `${n} pictures`);
        assert.deepEqual(compiled.snaps, []);
      }
      const used = JSON.stringify(film);
      for (const p of set(n)) assert.ok(used.includes(p.src), `${p.name} of ${n} is missing`);
    }
});

test("a length limit is kept, by denser cutting first and by leaving pictures out last", () => {
  const full = directFilm(set(20), options());
  const dense = directFilm(set(20), options({ maxBars: full.bars - 4 }));
  assert.ok(dense.bars <= full.bars - 4);
  assert.deepEqual(dense.dropped, []);
  const short = directFilm(set(20), options({ maxBars: 7 }));
  assert.ok(short.bars <= 7 && short.dropped.length > 0);
  compileFilm(short.film);
});

test("the same pictures always make the same film", () =>
  assert.deepEqual(directFilm(set(9), options()), directFilm(set(9), options())));

test("captions stay with their picture and Arabic ones sit on the right", () => {
  const { film } = directFilm(set(8), options({ captions: { "3.jpg": "أول الطريق" } }));
  const scenes = film.timeline.filter((s) => s.overlay?.some((e) => e.id === "caption"));
  assert.equal(scenes.length, 1);
  assert.ok(JSON.stringify(scenes[0].world).includes("t/3.jpg"));
  assert.match(scenes[0].overlay![0].anchor!, /Right$/);
});

test("a small picture never opens a film that has large ones", () => {
  const small = { ...picture(9, [480, 640]), stats: { ...picture(9).stats, sharpness: 0.9, contrast: 1 } };
  assert.ok(pictureScore(small, ["16x9"]) < pictureScore(picture(0), ["16x9"]));
});

test("of two near-identical pictures the better one stays", () => {
  const a = picture(1);
  const b = { ...picture(1), name: "better.jpg", stats: { ...a.stats, sharpness: 0.5 } };
  const { kept, repeats } = withoutRepeats([a, picture(2), b]);
  assert.deepEqual(
    kept.map((p) => p.name),
    ["better.jpg", "2.jpg"],
  );
  assert.deepEqual(repeats, [{ name: "1.jpg", like: "better.jpg" }]);
});

test("layouts stay inside the frame, never overlap, and suit the pictures", () => {
  for (const frame of [16 / 9, 9 / 16, 1])
    for (const pictures of [
      [1.5, 1.5],
      [0.67, 0.67],
      [1.5, 0.67, 1],
      [0.7, 0.7, 0.7],
    ]) {
      for (const windows of [split(pictures, frame).windows, grid(pictures, frame)]) {
        assert.equal(windows.length, pictures.length);
        windows.forEach((a, i) => {
          assert.ok(a.x >= -1e-9 && a.y >= -1e-9 && a.x + a.w <= 1 + 1e-9 && a.y + a.h <= 1 + 1e-9);
          for (const b of windows.slice(i + 1))
            assert.ok(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y);
        });
      }
    }
  assert.equal(split([0.67, 0.67], 16 / 9).flow, "row");
  assert.equal(split([1.5, 1.5], 9 / 16).flow, "column");
  near(aspectOfWindow(contain(1.5, { x: 0, y: 0, w: 1, h: 1 }, 9 / 16), 9 / 16), 1.5);
  near(keptShare(2, 1), 0.5);
});

test("a crop fills its window and never leaves the picture", () => {
  for (const aspect of [0.5, 1, 2])
    for (const focus of [-1, 0, 0.3, 1, 2])
      for (const zoom of [0.5, 1, 1.4]) {
        const { repeat, offset } = coverCrop(aspect, 1.5, [focus, focus], zoom);
        near((repeat[0] * 1.5) / repeat[1], aspect);
        for (const c of [0, 1]) assert.ok(offset[c] >= -1e-9 && offset[c] + repeat[c] <= 1 + 1e-9);
      }
});

test("a pinned picture keeps its place in the frame wherever the camera looks", () => {
  for (const [aspect, fov, eye] of [
    [16 / 9, 27, [3, 2, 5]],
    [9 / 16, 60, [-4, 1, -2]],
  ] as const) {
    const camera = new THREE.PerspectiveCamera(fov, aspect, 0.05, 200);
    camera.position.set(eye[0], eye[1], eye[2]);
    camera.lookAt(0.3, 0.2, 0);
    camera.rotateZ(0.2);
    camera.updateMatrixWorld(true);
    const frame = { x: 0.25, y: 0.1, w: 0.5, h: 0.4, distance: 12 };
    const matrix = pinToFrame(new THREE.Matrix4(), frame, camera);
    const corner = new THREE.Vector3((-frame.w * aspect) / 2, frame.h / 2, 0).applyMatrix4(matrix).project(camera);
    near((corner.x + 1) / 2, frame.x);
    near((1 - corner.y) / 2, frame.y);
  }
});

test("align follows the reading direction and an anchor does not", () => {
  assert.equal(sideOf("start", "center", "rtl"), "end");
  assert.equal(sideOf("end", "center", "rtl"), "start");
  assert.equal(sideOf("start", "center", "ltr"), "start");
  assert.equal(sideOf(undefined, "left", "rtl"), "start");
});

test("vowel marks are typed with their letter", () =>
  assert.deepEqual(letterClusters("مَدٌّ"), [
    { text: "مَ", start: 0 },
    { text: "دٌّ", start: 2 },
  ]));

test("a scrim comes from the element's side and ends clear", () => {
  const css = scrimGradient("bottomRight", "#000000", 0.6);
  assert.match(css, /^linear-gradient\(to top, #00000099 0\.0%/);
  assert.match(css, /#00000000 62\.0%\)$/);
});

test("film checks read ffmpeg's log and only report what a viewer would notice", () => {
  assert.deepEqual(stretches("black_start:0 black_end:1 black_duration:1\nblack_start:5.5", "black"), [
    [0, 1],
    [5.5, Infinity],
  ]);
  const good: FilmReport = {
    width: 1920,
    height: 1080,
    fps: 30,
    seconds: 20,
    black: [[0, 0.5]],
    frozen: [],
    silent: [[19, Infinity]],
    sound: { lufs: -14.2, peakDb: -1.6 },
  };
  assert.deepEqual(problems(good), []);
  const bad = problems({ ...good, black: [[8, 1]], frozen: [[3, 2]], sound: { lufs: -Infinity, peakDb: 0 } });
  assert.equal(bad.length, 4);
  assert.deepEqual(problems({ ...good, sound: null }), ["no sound track"]);
});

test("a title and its subtitle hang from one line, so a long title cannot cover the subtitle", () => {
  for (const shape of SHAPES)
    for (const title of ["Title", "عنوان"]) {
      const { film } = directFilm([picture(0, shape)], options({ title, subtitle: "Line" }));
      const base = film.timeline[0];
      for (const aspect of ["16x9", "9x16", "1x1"] as const) {
        const changed = base.adapt?.[aspect]?.overlay ?? {};
        const [first, second] = base.overlay!.map((e) => ({ ...e, ...changed[e.id!] }));
        assert.match(first.anchor!, /^bottom/);
        assert.match(second.anchor!, /^top/);
        assert.ok(1 + (first.offset as number[])[1] < (second.offset as number[])[1]);
      }
    }
});
