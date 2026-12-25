import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";
import { compileFilm } from "../src/engine/compile/compile";
import type { FilmSpecInput } from "../src/engine/schema/film";
import type { EvalContext } from "../src/engine/time/animatable";
import { FILMS } from "../src/films";
import { LOOKS } from "../src/looks";
import { applyCamera, solveCamera } from "../src/stage3d/camera/rig";
import { applyShadowFlags, castsShadow, setSpot } from "../src/stage3d/lighting/Lights";
import { GOBOS, goboTexture } from "../src/stage3d/lighting/gobo";
import { CameraSchema, resolvePost, TransitionSchema, type NodeSpec } from "../src/stage3d/schema";
import { DIRECTIONS, TRANSITION_MODES, TRANSITIONS } from "../src/stage3d/transitions/kinds";

type World = NonNullable<FilmSpecInput["timeline"][number]["world"]>;
type Scene = Partial<FilmSpecInput["timeline"][number]>;
const film = (world: World, extra: Scene = {}): FilmSpecInput => ({
  schemaVersion: "1",
  id: "cine",
  seed: 1,
  look: "keynote",
  audio: { grid: { bpm: 120 } },
  timeline: [{ id: "one", length: "2 bars", world, ...extra }],
});
const ball = { id: "ball", type: "primitive", shape: "sphere", material: "ceramic" } as const;
const ctx = (t: number): EvalContext => ({
  t,
  fps: 60,
  grid: { bpm: 120, offset: 0, beatsPerBar: 4 },
  sceneStart: 0,
  sceneLength: 4,
  markers: {},
});

test("a world's lights, floor and fog reach the stage", () => {
  const { stage } = compileFilm(
    film({
      nodes: [ball],
      lights: [
        { type: "spot", position: [0, 3, 2], beam: {} },
        { type: "point", position: [1, 1, 1] },
      ],
      ground: { ripple: 0.2 },
      fog: {},
    }),
  );
  const { lights, ground, fog } = stage.scenes[0].spec.world;
  assert.deepEqual(
    lights.map((l) => l.type),
    ["spot", "point"],
  );
  assert.deepEqual(lights.map(castsShadow), [true, false]);
  assert.equal(ground?.ripple, 0.2);
  assert.ok(fog);
});

test("films without lights keep an empty list and no floor", () => {
  const { lights, ground, fog } = compileFilm(film({ nodes: [ball] })).stage.scenes[0].spec.world;
  assert.deepEqual([lights, ground, fog], [[], undefined, undefined]);
});

test("a wrong node name is reported wherever a light, the camera or the rays use it", () => {
  const wrong = film(
    { nodes: [ball], lights: [{ type: "sun", position: [1, 4, 1], target: { node: "bal" } }] },
    { camera: { distance: 4, target: { node: "bll" } }, post: { rays: { from: { node: "moon" } } } },
  );
  assert.throws(
    () => compileFilm(wrong),
    (e: Error) => {
      assert.match(e.message, /lights\.0\.target\.node: no node "bal" in this scene\. Did you mean "ball"\?/);
      assert.match(e.message, /camera\.target\.node: no node "bll"/);
      assert.match(e.message, /post\.rays\.from\.node: no node "moon"/);
      return true;
    },
  );
});

test("a patterned light keeps its shadow map even without shadows", () => {
  const { lights } = compileFilm(
    film({
      nodes: [],
      lights: [
        { type: "spot", position: [0, 3, 0], shadow: false, gobo: "window" },
        { type: "spot", position: [0, 3, 0], shadow: false },
      ],
    }),
  ).stage.scenes[0].spec.world;
  assert.deepEqual(lights.map(castsShadow), [true, false]);
});

test("light patterns let part of the light through, always the same part", () => {
  for (const kind of GOBOS) {
    const data = goboTexture(kind).image.data as Uint8Array;
    const mean = data.reduce((sum, v, i) => (i % 4 === 3 ? sum : sum + v), 0) / (data.length * 0.75) / 255;
    assert.ok(mean > 0.1 && mean < 0.9, `${kind}: ${mean.toFixed(2)} of the light passes`);
    assert.equal(goboTexture(kind), goboTexture(kind));
  }
});

const pose = (spec: object, t: number, nodes: NodeSpec[] = []) =>
  solveCamera(CameraSchema.parse(spec), ctx(t), 16 / 9, 1, "one", nodes);

test("the camera follows a moving node", () => {
  const { nodes } = compileFilm(
    film({
      nodes: [
        {
          ...ball,
          position: {
            keys: [
              { at: 0, value: [0, 0, 0] },
              { at: "100%", value: [3, 1, 0], ease: "linear" },
            ],
          },
        },
      ],
    }),
  ).stage.scenes[0].spec.world;
  const spec = { distance: 5, target: { node: "ball", offset: [0, 0.5, 0] } };
  assert.deepEqual(pose(spec, 0, nodes).target.toArray(), [0, 0.5, 0]);
  const end = pose(spec, 4, nodes);
  assert.ok(end.target.distanceTo(new THREE.Vector3(3, 1.5, 0)) < 1e-6);
  assert.ok(Math.abs(end.position.distanceTo(end.target) - 5) < 1e-6);
});

test("a camera path starts and ends on its points and still takes other moves", () => {
  const path = {
    points: [
      [4, 1, 4],
      [0, 2, 6],
      [-4, 1, 3],
    ],
    ease: "linear",
  };
  assert.ok(pose({ distance: 1, path }, 0).position.distanceTo(new THREE.Vector3(4, 1, 4)) < 1e-6);
  assert.ok(pose({ distance: 1, path }, 4).position.distanceTo(new THREE.Vector3(-4, 1, 3)) < 1e-6);
  const pushed = pose({ distance: 1, path, moves: [{ rig: "pushIn", amount: 0.5, ease: "linear" }] }, 4);
  assert.ok(Math.abs(pushed.position.length() - Math.hypot(4, 1, 3) / 2) < 1e-6);
});

test("a dolly zoom changes the lens and not the subject's size", () => {
  const spec = { distance: 5, lens: 35, elevation: 0, moves: [{ rig: "dollyZoom", lens: 120, ease: "linear" }] };
  const size = (t: number) => {
    const camera = new THREE.PerspectiveCamera();
    applyCamera(camera, pose(spec, t), 16 / 9);
    return new THREE.Vector3(0, 0.5, 0).project(camera).y;
  };
  const [first, middle, last] = [0, 2, 4].map(size);
  assert.ok(Math.abs(first - middle) < 1e-6 && Math.abs(first - last) < 1e-6);
  assert.ok(pose(spec, 0).vfov > pose(spec, 4).vfov * 2.5);
});

test("the horizon tilts by the asked angle", () => {
  assert.ok(Math.abs(pose({ distance: 5, roll: 12 }, 0).roll - (12 * Math.PI) / 180) < 1e-9);
  assert.equal(pose({ distance: 5 }, 0).roll, 0);
});

test("every transition has its own shader branch and a direction to go in", () => {
  const modes = TRANSITIONS.map((t) => TRANSITION_MODES[t]);
  assert.equal(new Set(modes).size, modes.length);
  for (const type of TRANSITIONS) assert.ok(TransitionSchema.parse({ type }).direction in DIRECTIONS);
});

test("rays, streaks and grade are off unless asked for, and scenes change only what they name", () => {
  assert.deepEqual([resolvePost().rays, resolvePost().streaks, resolvePost().grade], [false, false, false]);
  const post = resolvePost(
    { grade: { contrast: 0.3, split: 0.4 } },
    { rays: { length: 0.6 } },
    { grade: { contrast: 0.1 } },
  );
  assert.ok(post.grade && post.rays);
  assert.deepEqual([post.grade.contrast, post.grade.split, post.grade.saturation], [0.1, 0.4, 1]);
  assert.equal(post.rays.length, 0.6);
  assert.equal(resolvePost({ grade: { contrast: 0.3 } }, { grade: false }).grade, false);
});

test("every look compiles with the look's own defaults", () => {
  for (const look of Object.keys(LOOKS) as Array<keyof typeof LOOKS>) {
    const spec = film({ nodes: [ball] });
    const { stage } = compileFilm({ ...spec, look, timeline: [...spec.timeline, { id: "two", length: "1 bars" }] });
    assert.equal(stage.scenes[1].spec.transitionIn?.type, LOOKS[look].transition);
    assert.equal(stage.scenes[0].spec.world.lighting.rig, LOOKS[look].lighting);
  }
});

test("every registered film compiles", () => {
  for (const spec of FILMS) assert.doesNotThrow(() => compileFilm(spec), spec.id);
});

test("a scene is recomposed for the frame shape that asks for it, and only there", () => {
  const spec = film(
    { nodes: [ball] },
    {
      camera: { distance: 4, lens: 35 },
      adapt: { "9x16": { camera: { distance: 7 }, nodes: { ball: { position: [0, 1, 0] } } } },
    },
  );
  const scene = (aspect?: "16x9" | "9x16") => compileFilm(spec, aspect).stage.scenes[0].spec;
  assert.deepEqual([scene().camera.distance, scene("16x9").camera.distance, scene("9x16").camera.distance], [4, 4, 7]);
  assert.equal(scene("9x16").camera.lens, 35);
  assert.deepEqual(
    [scene("16x9").world.nodes[0].position, scene("9x16").world.nodes[0].position],
    [
      [0, 0, 0],
      [0, 1, 0],
    ],
  );
});

test("mistakes in a recomposition are found without rendering it", () => {
  assert.throws(
    () => compileFilm(film({ nodes: [ball] }, { adapt: { "1x1": { nodes: { bal: { scale: 2 } } } } })),
    /timeline\.0\.adapt\.1x1\.nodes\.bal: nothing in this scene/,
  );
  assert.throws(
    () => compileFilm(film({ nodes: [ball] }, { adapt: { "1x1": { nodes: { ball: { shape: "blob" } } } } })),
    /world\.nodes\.0\.shape/,
  );
});

test("solid things cast shadows; lamps, glass and the floor do not", () => {
  const scene = new THREE.Scene();
  const add = (material: THREE.Material, userData = {}) => {
    const mesh = new THREE.Mesh(new THREE.BufferGeometry(), material);
    mesh.userData = userData;
    scene.add(mesh);
    return mesh;
  };
  const solid = add(new THREE.MeshPhysicalMaterial());
  const lamp = add(new THREE.MeshPhysicalMaterial({ emissive: "#ff8040", emissiveIntensity: 4 }));
  const glass = add(new THREE.MeshPhysicalMaterial({ transmission: 1 }));
  const floor = add(new THREE.MeshPhysicalMaterial(), { receiveOnly: true });
  applyShadowFlags(scene);
  assert.deepEqual(
    [solid, lamp, glass, floor].map((m) => m.castShadow),
    [true, false, false, false],
  );
  assert.equal(floor.receiveShadow, true);
});

test("a moving lamp's shadow depends only on where the lamp is now", () => {
  const shadowView = (...path: number[]) => {
    const light = new THREE.SpotLight();
    for (const x of path) {
      light.position.set(x, 1.4, -3.4);
      setSpot(light, { angle: 56, softness: 0.5, intensity: 1 });
      light.shadow.updateMatrices(light);
    }
    return light.shadow.camera.projectionMatrix.toArray();
  };
  assert.deepEqual(shadowView(-2, 0.5, 2.5), shadowView(2.5));
});
