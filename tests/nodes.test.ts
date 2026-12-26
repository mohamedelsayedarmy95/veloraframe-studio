import assert from "node:assert/strict";
import { describe, it } from "node:test";
import * as THREE from "three";
import type { EvalContext } from "../src/engine/time/animatable";
import { compileFilm, FilmSpecError } from "../src/engine/compile/compile";
import type { FilmSpecInput } from "../src/engine/schema/film";
import { m5Objects } from "../src/films/m5-objects";
import { LOOKS } from "../src/looks";
import { createMaterial, materialRecipe } from "../src/stage3d/materials/library";
import { cardGeometry } from "../src/stage3d/nodes/cardGeometry";
import { fieldWeights, layoutClones, solveClones } from "../src/stage3d/nodes/cloner";
import { solveCamera } from "../src/stage3d/camera/rig";
import { fitScale } from "../src/stage3d/nodes/fit";
import { nodeMatrix } from "../src/stage3d/nodes/transform";
import { CameraSchema, ClonerNodeSchema, NodeSchema, type NodeSpec } from "../src/stage3d/schema";

const ctx: EvalContext = {
  fps: 60,
  grid: { bpm: 120, offset: 0, beatsPerBar: 4 },
  sceneStart: 0,
  sceneLength: 4,
  markers: {},
  t: 1,
};
const close = (a: number, b: number, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} ≉ ${b}`);
const node = (n: object) => NodeSchema.parse(n);
const cloner = (extra: object) =>
  ClonerNodeSchema.parse({ id: "c", type: "cloner", source: { shape: "sphere" }, material: "chrome", ...extra });

const film = (nodes: unknown[]) =>
  ({
    schemaVersion: "1",
    id: "t",
    seed: 1,
    look: "keynote",
    output: { fps: 60, aspects: ["16x9"] },
    audio: { grid: { bpm: 120 } },
    timeline: [{ id: "a", length: "2 bars", world: { lighting: { rig: "stripRim" }, nodes }, camera: { distance: 5 } }],
  }) as FilmSpecInput;
const issuesOf = (nodes: unknown[]) => {
  try {
    compileFilm(film(nodes));
    return "";
  } catch (e) {
    assert.ok(e instanceof FilmSpecError, String(e));
    return e.message;
  }
};

describe("parents", () => {
  const group = (extra: object): NodeSpec => node({ type: "group", ...extra });
  it("carries position, rotation and scale down the chain", () => {
    const nodes = [
      group({ id: "a", position: [1, 0, 0], rotation: [0, 0, 90] }),
      group({ id: "b", parent: "a", position: [2, 0, 0], scale: 2 }),
      group({ id: "c", parent: "b", position: [0.5, 0, 0] }),
    ];
    const p = new THREE.Vector3().setFromMatrixPosition(nodeMatrix(nodes[2], nodes, ctx).matrix);
    close(p.x, 1);
    close(p.y, 3);
    close(p.z, 0);
  });
  it("hides children with their parent", () => {
    const nodes = [group({ id: "a", scale: 0 }), group({ id: "b", parent: "a" })];
    assert.equal(nodeMatrix(nodes[1], nodes, ctx).visible, false);
  });
  it("names a missing parent, with a suggestion, and refuses circles", () => {
    assert.match(
      issuesOf([
        { id: "pivot", type: "group" },
        { id: "x", type: "group", parent: "pivto" },
      ]),
      /no node "pivto".*pivot/s,
    );
    assert.match(
      issuesOf([
        { id: "a", type: "group", parent: "b" },
        { id: "b", type: "group", parent: "a" },
      ]),
      /goes in a circle/,
    );
  });
});

describe("cloner", () => {
  it("lays out grids, rings, spheres and helixes around the origin", () => {
    const count = { grid: 3 * 2 * 4, ring: 9, sphere: 50, helix: 20 };
    const layouts = [
      { type: "grid", count: [3, 2, 4], gap: [1, 1, 1] },
      { type: "ring", count: 9, radius: 2 },
      { type: "sphere", count: 50, radius: 2 },
      { type: "helix", count: 20, radius: 1, height: 3, turns: 2 },
    ];
    for (const layout of layouts) {
      const slots = layoutClones(cloner({ layout }).layout, 1, "k");
      assert.equal(slots.length, count[layout.type as keyof typeof count]);
      const mean = slots
        .reduce((m, s) => m.add(new THREE.Vector3(...s.position)), new THREE.Vector3())
        .divideScalar(slots.length);
      assert.ok(mean.length() < 0.2, `${layout.type} is off centre by ${mean.length()}`);
      assert.equal(slots[0].k, 0);
      assert.equal(slots.at(-1)!.k, 1);
    }
  });
  it("turns every copy on a sphere to face outward", () => {
    for (const s of layoutClones(cloner({ layout: { type: "sphere", count: 80, radius: 2 } }).layout, 1, "k")) {
      const [x, y, z] = s.rotation.map((d) => (d * Math.PI) / 180);
      const up = new THREE.Vector3(0, 1, 0).applyEuler(new THREE.Euler(x, y, z, "XYZ"));
      assert.ok(up.distanceTo(new THREE.Vector3(...s.position).normalize()) < 1e-6);
    }
  });
  it("is the same on every run, and differs by seed", () => {
    const layout = cloner({ layout: { type: "ring", count: 5, radius: 1 } }).layout;
    assert.deepEqual(layoutClones(layout, 1, "k"), layoutClones(layout, 1, "k"));
    assert.notDeepEqual(layoutClones(layout, 1, "k")[0].random, layoutClones(layout, 2, "k")[0].random);
  });
  it("hides copies before their turn and leaves them at rest afterwards", () => {
    const spec = cloner({
      layout: { type: "ring", count: 6, radius: 1 },
      effectors: [{ field: { type: "progress", spread: 1 }, scale: -1 }],
    });
    const slots = layoutClones(spec.layout, 1, "k");
    const at = (t: number) => solveClones(spec, slots, { ...ctx, t }).map((s) => s.scale[0]);
    assert.deepEqual(at(0), [0, 0, 0, 0, 0, 0]);
    const mid = at(0.6);
    assert.ok(mid[0] > 0.5 && mid[5] === 0, String(mid));
    at(3.9).forEach((s) => close(s, 1, 1e-2));
  });
  it("sends a pulse out from the centre on each beat, never before the music starts", () => {
    const spec = cloner({
      layout: { type: "grid", count: [21, 1, 1], gap: [0.2, 1, 1] },
      effectors: [{ field: { type: "pulse", on: "beat", speed: 2, width: 0.2 }, glow: 1 }],
    });
    const slots = layoutClones(spec.layout, 1, "k");
    const peak = (t: number) => {
      const w = fieldWeights(spec.effectors[0].field, slots, { ...ctx, t });
      return Math.abs(slots[w.indexOf(Math.max(...w))].position[0]);
    };
    assert.ok(peak(0.3) > peak(0.05));
    const early = fieldWeights(spec.effectors[0].field, slots, { ...ctx, grid: { ...ctx.grid, offset: 2 }, t: 1 });
    assert.ok(early.every((w) => w === 0));
  });
  it("asks for a music analysis before using the spectrum", () => {
    const spectrum = {
      id: "c",
      type: "cloner",
      source: { shape: "sphere" },
      material: "chrome",
      layout: { type: "ring", count: 5, radius: 1 },
      effectors: [{ field: { type: "spectrum" }, scale: 1 }],
    };
    assert.match(issuesOf([spectrum]), /"spectrum" needs audio\.music\.analysis/);
  });
});

describe("cards", () => {
  it("keeps its size, and its width along the bend", () => {
    const shape = {
      width: 2,
      height: 1,
      radius: 0.1,
      thickness: 0.05,
      curve: 0,
      segments: [40, 1] as [number, number],
    };
    const flat = cardGeometry(shape);
    flat.computeBoundingBox();
    close(flat.boundingBox!.max.x - flat.boundingBox!.min.x, 2, 1e-4);
    close(flat.boundingBox!.max.y - flat.boundingBox!.min.y, 1, 1e-4);
    const bent = cardGeometry({ ...shape, curve: 90 });
    bent.computeBoundingBox();
    // The chord of a quarter circle whose arc is 2 long.
    close(bent.boundingBox!.max.x - bent.boundingBox!.min.x, (4 / Math.PI) * Math.SQRT2, 0.08);
  });
  it("maps the picture once over the front face", () => {
    const g = cardGeometry({ width: 2, height: 1, radius: 0.1, thickness: 0.05, curve: 30, segments: [20, 8] });
    const [front] = g.groups;
    const uv = g.getAttribute("uv");
    const index = g.getIndex()!;
    const box = new THREE.Box2();
    let area = 0;
    for (let i = front.start; i < front.start + front.count; i += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => new THREE.Vector2(uv.getX(index.getX(i + k)), uv.getY(index.getX(i + k))));
      [a, b, c].forEach((p) => box.expandByPoint(p));
      area += Math.abs((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)) / 2;
    }
    close(box.min.x, 0, 1e-5);
    close(box.max.y, 1, 1e-5);
    assert.ok(area > 0.98 && area < 1, String(area));
  });
  it("spreads a texture over the edge, so brushed metal has a direction there", () => {
    const g = cardGeometry({ width: 2, height: 1, radius: 0.1, thickness: 0.05, curve: 30, segments: [20, 8] });
    const uv = g.getAttribute("uv");
    const index = g.getIndex()!;
    const { start, count } = g.groups[1];
    for (let i = start; i < start + count; i += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => new THREE.Vector2(uv.getX(index.getX(i + k)), uv.getY(index.getX(i + k))));
      assert.ok(Math.abs(b.sub(a).cross(c.sub(a))) > 1e-7, `triangle ${i / 3} has no area in the texture`);
    }
  });
});

it("gives brushed metal a direction on surfaces without texture coordinates", () => {
  const compile = (preset: "brushedMetal" | "chrome") => {
    const material = createMaterial(materialRecipe(preset, LOOKS.keynote.palette));
    const shader = { fragmentShader: "#include <normal_fragment_begin>", vertexShader: "", uniforms: {} };
    material.onBeforeCompile(shader as THREE.WebGLProgramParametersWithUniforms, null as never);
    return { source: shader.fragmentShader, key: material.customProgramCacheKey() };
  };
  assert.match(compile("brushedMetal").source, /cross\(tbn\[0\], tbn\[1\]\)/);
  assert.equal(compile("chrome").source, "#include <normal_fragment_begin>");
  assert.notEqual(compile("brushedMetal").key, compile("chrome").key);
});

it("compiles the film that uses every new kind of node", () => {
  assert.equal(compileFilm(m5Objects).durationInFrames, 960);
});

describe("text that fits the frame", () => {
  const text = node({ id: "w", type: "text3d", content: "word", material: "chrome" });
  const scale = (width: number, aspect: number, camera: object = { distance: 5 }) => {
    const spec = CameraSchema.parse(camera);
    return fitScale(text, width, 0.8, [text], (c) => solveCamera(spec, c, aspect, 1, "a"), aspect, ctx);
  };
  const frameWidth = (aspect: number) => 2 * 5 * Math.tan(Math.atan(24 / (2 * 50))) * Math.max(1, aspect);
  it("shrinks only what is too wide", () => {
    assert.equal(scale(0.5, 9 / 16), 1);
    close(scale(4, 9 / 16) * 4, frameWidth(9 / 16) * 0.8);
    assert.ok(scale(4, 16 / 9) > scale(4, 9 / 16));
  });
  it("keeps its size when the camera flies through it", () => {
    const dive = { distance: 5, moves: [{ rig: "pushIn", amount: 0.95, from: "90%", to: "100%" }] };
    close(scale(4, 1, dive), scale(4, 1));
  });
});
