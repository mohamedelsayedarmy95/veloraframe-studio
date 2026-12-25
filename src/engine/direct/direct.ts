import { directionOf } from "../../layer2d/text/arabic";
import { LOOKS } from "../../looks";
import { ASPECTS, type AspectId } from "../../stage3d/schema";
import { hashDistance, type PictureStats } from "../pictures/analyze";
import type { FilmSpecInput } from "../schema/film";
import { aspectOfWindow, contain, FILL_LIMIT, grid, keptShare, split, type Window } from "./layout";

/**
 * The director: turns a set of pictures into a FilmSpec. It picks an opening picture, groups the rest
 * into shots that suit their shapes, moves each one toward its subject, places words where the
 * picture is quiet, and cuts on the beat. The result is ordinary data, to render as it is or to edit.
 */

export interface DirectedPicture {
  /** The picture's name, for captions and messages. */
  name: string;
  /** File under public/. */
  src: string;
  /** Blurred copy under public/, shown behind a picture that does not fill the frame. */
  soft: string;
  /** Depth map under public/, if there is one: the picture then moves in depth. */
  depth?: string;
  width: number;
  height: number;
  stats: PictureStats;
}

export type Energy = "gentle" | "driving";

export interface DirectOptions {
  id: string;
  title: string;
  subtitle?: string;
  /** Closing words. Default: the title again. */
  outro?: string;
  /** By picture name. */
  captions?: Record<string, string>;
  look: FilmSpecInput["look"];
  energy: Energy;
  aspects: AspectId[];
  fps?: number;
  seed?: number;
  /** The film may not be longer than this many bars. */
  maxBars?: number;
  audio: FilmSpecInput["audio"];
  /** Effects under public/, by what they do. Missing ones are left out. */
  effects?: Partial<Record<"whoosh" | "shimmer", string>>;
}

/** Part of the film, for music written to its length. */
export interface Section {
  kind: "intro" | "groove" | "breakdown" | "full" | "tail";
  bars: number;
}

export interface DirectedFilm {
  film: FilmSpecInput;
  sections: Section[];
  bars: number;
  /** Names of pictures left out because the film would be too long. */
  dropped: string[];
}

type Scene = FilmSpecInput["timeline"][number];
type Node = NonNullable<NonNullable<Scene["world"]>["nodes"]>[number];
type ImageNode = Extract<Node, { type: "image" }>;
type Overlay = NonNullable<Scene["overlay"]>[number];
type Keys = Extract<NonNullable<ImageNode["position"]>, { keys: unknown }>["keys"];

const BEATS = 4;
const OPENING_BARS = 2;
const ENDING_BARS = 2;
const shape = (p: { width: number; height: number }) => p.width / p.height;
const frameShape = (a: AspectId) => ASPECTS[a].width / ASPECTS[a].height;
const round = (v: number) => Math.round(v * 1e4) / 1e4;

// ── Choosing ─────────────────────────────────────────────────────────────────────────────────

/** How well a picture can carry a whole screen. */
export function pictureScore(p: Pick<DirectedPicture, "width" | "height" | "stats">, aspects: AspectId[]): number {
  const { sharpness, contrast, brightness, focus } = p.stats;
  const fits = aspects.reduce((a, id) => a + keptShare(shape(p), frameShape(id)), 0) / aspects.length;
  const exposed = 1 - Math.min(1, Math.abs(brightness - 0.45) / 0.45);
  const central = 1 - Math.min(1, Math.hypot(focus[0] - 0.5, focus[1] - 0.5) * 1.6);
  // Too few pixels cannot be made up for by anything else.
  const pixels = Math.min(1, Math.max(p.width, p.height) / 1920);
  const quality =
    Math.min(1, sharpness / 0.35) * 1.2 + Math.min(1, contrast / 0.8) + exposed + fits * 0.8 + central * 0.4;
  return quality * pixels;
}

/** Keeps the best of each run of near-identical pictures. Returns the names that were left out. */
export function withoutRepeats<T extends Pick<DirectedPicture, "name" | "width" | "height" | "stats">>(
  pictures: T[],
): { kept: T[]; repeats: Array<{ name: string; like: string }> } {
  const kept: T[] = [];
  const repeats: Array<{ name: string; like: string }> = [];
  const quality = (p: T) => p.stats.sharpness * Math.sqrt(p.width * p.height);
  for (const p of pictures) {
    const tint = (o: T) => Math.hypot(...o.stats.mean.map((v, c) => v - p.stats.mean[c]));
    const i = kept.findIndex(
      (k) =>
        hashDistance(k.stats.hash, p.stats.hash) <= 5 &&
        Math.abs(Math.log(shape(k) / shape(p))) < 0.1 &&
        tint(k) < 0.15,
    );
    if (i < 0) kept.push(p);
    else if (quality(p) > quality(kept[i])) {
      repeats.push({ name: kept[i].name, like: p.name });
      kept[i] = p;
    } else repeats.push({ name: p.name, like: kept[i].name });
  }
  return { kept, repeats };
}

interface Shot {
  layout: "full" | "split" | "cards";
  pictures: DirectedPicture[];
  beats: number;
}

/** Shot rhythms, from roomy to dense. A number is how many pictures share the screen. */
const RHYTHMS: Array<{ order: Array<1 | 2 | 3 | "cards">; single: number[] }> = [
  { order: [1, 1, 2, 1, "cards", 1, 3, 1, 1, 2], single: [4] },
  { order: [1, 1, 3, 1, 1, "cards", 2, 1, 1, 3], single: [2] },
  { order: [3, 2, 3, "cards", 3, 3], single: [2] },
];

function shootingPlan(pictures: DirectedPicture[], rhythm: (typeof RHYTHMS)[number]): Shot[] {
  const shots: Shot[] = [];
  let left = pictures;
  for (let i = 0; left.length; i++) {
    const want = rhythm.order[i % rhythm.order.length];
    const cards = want === "cards" && left.length >= 3;
    const count = cards ? Math.min(4, left.length) : Math.min(left.length, want === "cards" ? 1 : want);
    const shot: Shot = {
      layout: cards ? "cards" : count > 1 ? "split" : "full",
      pictures: left.slice(0, count),
      beats: cards ? 2 * BEATS : count > 1 ? BEATS : rhythm.single[0],
    };
    left = left.slice(count);
    // A shot in depth starts on a downbeat: the one before it holds until then.
    const beat = shots.reduce((a, s) => a + s.beats, 0) % BEATS;
    if (beat && shot.beats >= BEATS) shots[shots.length - 1].beats += BEATS - beat;
    shots.push(shot);
  }
  const over = shots.reduce((a, s) => a + s.beats, 0) % BEATS;
  if (over) shots[shots.length - 1].beats += BEATS - over;
  return shots;
}

const barsOf = (shots: Shot[]) => shots.reduce((a, s) => a + s.beats, 0) / BEATS;

// ── Moving ───────────────────────────────────────────────────────────────────────────────────

/** Movement runs past both cuts, so a picture never stands still inside a transition. */
const across = <T>(from: T, to: T) => ({
  keys: [
    { at: "-20%" as const, value: from },
    { at: "120%" as const, value: to, ease: "linear" as const },
  ],
});

type Move = "in" | "out" | "right" | "left" | "down" | "up";
const MOVES: Move[] = ["in", "right", "out", "down", "in", "left", "out", "up"];

/** Zoom and slide for a picture in a window. Slides cover the same distance on screen, whatever the shape. */
function motion(
  move: Move,
  picture: DirectedPicture,
  windowAspect: number,
  strength: number,
): Required<Pick<ImageNode, "zoom" | "pan">> {
  // Both fields are always given, so one frame shape can replace another's.
  if (move === "in") return { zoom: across(1.02, 1.02 + strength), pan: [0, 0] };
  if (move === "out") return { zoom: across(1.02 + strength, 1.02), pan: [0, 0] };
  const zoom = 1 + strength;
  const pa = shape(picture);
  const [x, y] = picture.stats.focus;
  const slide = (focus: number, share: number, sign: number) => {
    const reach = Math.min(0.5, (strength * 0.45) / Math.max(0.02, 1 - share));
    const from = Math.min(1 - reach, Math.max(reach, focus)) - reach * sign;
    return across(round(from - focus), round(from + 2 * reach * sign - focus));
  };
  const seenX = Math.min(1, windowAspect / pa) / zoom;
  const seenY = Math.min(1, pa / windowAspect) / zoom;
  if (move === "right" || move === "left") return { zoom, pan: [slide(x, seenX, move === "right" ? 1 : -1), 0] };
  return { zoom, pan: [0, slide(y, seenY, move === "down" ? 1 : -1)] };
}

const inDepth = (picture: DirectedPicture, sign: number): Partial<ImageNode> =>
  picture.depth
    ? { depthMap: picture.depth, relief: 0.07, sway: [across(-0.45 * sign, 0.45 * sign), across(-0.1, 0.1)] }
    : {};

// ── Composing ────────────────────────────────────────────────────────────────────────────────

interface Composition {
  nodes: Node[];
  overlay?: Overlay[];
  camera?: Scene["camera"];
}

/** Composes a scene once per frame shape: the first is the scene itself, the others are its `adapt`. */
function compose(aspects: AspectId[], scene: Scene, forFrame: (frame: number) => Composition): Scene {
  const [main, ...others] = aspects.map((a) => forFrame(frameShape(a)));
  const byId = (items: Array<{ id?: string }>, base: Array<{ id?: string }>) =>
    Object.fromEntries(
      items.map((item, i) => {
        const changed = Object.entries(item).filter(
          ([k, v]) => JSON.stringify(v) !== JSON.stringify((base[i] as Record<string, unknown>)[k]),
        );
        return [item.id!, Object.fromEntries(changed)];
      }),
    );
  return {
    ...scene,
    world: { ...scene.world, nodes: main.nodes },
    camera: main.camera ?? { distance: 5 },
    overlay: main.overlay ?? [],
    adapt: Object.fromEntries(
      others.map((c, i) => [
        aspects[i + 1],
        {
          nodes: byId(c.nodes, main.nodes),
          overlay: byId(c.overlay ?? [], main.overlay ?? []),
          ...(c.camera ? { camera: c.camera } : {}),
        },
      ]),
    ),
  };
}

const tidy = (w: Window) => ({ x: round(w.x), y: round(w.y), w: round(w.w), h: round(w.h) });

/** The soft copy that fills the frame behind everything else. */
const softBehind = (p: DirectedPicture, distance = 16): ImageNode => ({
  id: "soft",
  type: "image",
  src: p.soft,
  finish: "flat",
  radius: 0,
  thickness: 0,
  intensity: 0.75,
  frame: { distance },
  zoom: across(1.1, 1.25),
});

function panel(id: string, p: DirectedPicture, w: Window, frame: number, move: Move, strength: number): ImageNode {
  return {
    id,
    type: "image",
    src: p.src,
    finish: "flat",
    radius: 0,
    thickness: 0,
    focusPoint: p.stats.focus,
    frame: tidy(w),
    ...motion(move, p, aspectOfWindow(w, frame), strength),
    ...inDepth(p, move === "left" || move === "out" ? -1 : 1),
  };
}

const WHOLE: Window = { x: 0, y: 0, w: 1, h: 1 };

/** One picture: filling the frame when its shape allows, otherwise whole, over its soft copy. */
function single(p: DirectedPicture, frame: number, move: Move, strength: number, area?: Window): Node[] {
  const fills = keptShare(shape(p), frame) >= FILL_LIMIT;
  // A picture that is shown whole still gives up a little of its long side, to stand larger.
  const trimmed = shape(p) > frame ? Math.max(frame, shape(p) * 0.8) : Math.min(frame, shape(p) / 0.8);
  const window = fills ? WHOLE : contain(trimmed, area ?? { x: 0.05, y: 0.06, w: 0.9, h: 0.88 }, frame);
  const drift = fills ? 0 : 0.012;
  return [
    softBehind(p),
    {
      ...panel("picture", p, window, frame, move, fills ? strength : strength * 0.6),
      radius: fills ? 0 : 0.025,
      position: across([0, -drift, 0], [0, drift, 0]),
    },
  ];
}

/** Panels sweep in one after another from alternating sides, then keep moving inside their windows. */
function panels(shot: Shot, frame: number, strength: number): Node[] {
  const { windows, flow } = split(shot.pictures.map(shape), frame);
  return [
    softBehind(shot.pictures[0]),
    ...shot.pictures.map((p, i): Node => {
      const sign = i % 2 ? -1 : 1;
      const from: [number, number, number] = flow === "row" ? [0, 1.05 * sign, 0] : [1.05 * frame * sign, 0, 0];
      const keys: Keys = [
        { at: `${i * 0.5}b`, value: from },
        { at: `${i * 0.5 + 1.25}b`, value: [0, 0, 0], ease: "expoOut" },
      ];
      return { ...panel(`panel-${i + 1}`, p, windows[i], frame, i % 2 ? "out" : "in", strength), position: { keys } };
    }),
  ];
}

/** Pictures standing on a dark mirror while the camera travels past them. */
function cards(shot: Shot, frame: number): Composition {
  const wide = frame >= 1.2;
  const high = wide ? 1.35 : 1.6;
  const broad = wide ? 1.9 : 1.75;
  let x = 0;
  const places = shot.pictures.map((p, i) => {
    const width = Math.min(broad, high * shape(p));
    const height = width / shape(p);
    const at = x + width / 2;
    x += width + 0.42;
    return { p, width, height, at, sign: i % 2 ? -1 : 1 };
  });
  const first = places[0].at;
  const last = places[places.length - 1].at;
  const eye = 0.62;
  const away = wide ? 3.5 : 4.2;
  return {
    camera: {
      distance: away,
      lens: 40,
      target: across([first + 0.25, eye, 0], [last - 0.25, eye, 0]),
      path: {
        points: [
          [first - 0.9, eye + 0.28, away],
          [(first + last) / 2, eye + 0.12, away * 0.94],
          [last + 0.9, eye + 0.24, away],
        ],
        from: "-20%",
        to: "120%",
        ease: "linear",
      },
    },
    nodes: [
      { ...softBehind(shot.pictures[0], 60), intensity: 0.4 },
      ...places.map(
        ({ p, width, height, at, sign }, i): Node => ({
          id: `card-${i + 1}`,
          type: "image",
          src: p.src,
          finish: "flat",
          width: round(width),
          radius: 0.03,
          thickness: 0.03,
          edge: "obsidian",
          position: [round(at), round(height / 2 + 0.02), sign * 0.14],
          rotation: across([0, sign * 13, 0], [0, sign * 5, 0]),
          focusPoint: p.stats.focus,
        }),
      ),
    ],
  };
}

/** Largest grid that divides evenly in every frame shape. */
const WALLS = [12, 9, 8, 6];

// ── Words ────────────────────────────────────────────────────────────────────────────────────

const scrim = (strength: number) => ({ style: "scrim" as const, strength });

function titles(o: DirectOptions, calm: "top" | "bottom", beside: boolean): Overlay[] {
  const rtl = directionOf(o.title) === "rtl";
  const edge = rtl ? "Right" : "Left";
  const side = beside ? (rtl ? "right" : "left") : calm;
  const title = {
    id: "title",
    kind: "text" as const,
    role: "display" as const,
    size: beside ? 1.25 : 1.6,
    content: o.title,
    at: "1b" as const,
    width: beside ? 0.46 : 0.92,
    backdrop: { ...scrim(0.72), side } as const,
  };
  if (!o.subtitle) return [{ ...title, anchor: side, offset: [0, 0] }];
  // The title grows upward from a line and the subtitle downward, so they never meet, however long they are.
  const line = beside ? 0.54 : calm === "top" ? 0.3 : 0.86;
  return [
    { ...title, anchor: beside ? `bottom${edge}` : "bottom", offset: [0, line - 1] },
    {
      id: "subtitle",
      kind: "text",
      role: "title",
      content: o.subtitle,
      at: "2.5b",
      width: title.width,
      anchor: beside ? `top${edge}` : "top",
      offset: [0, line + 0.03],
    },
  ];
}

const caption = (text: string, calm: "top" | "bottom"): Overlay => ({
  id: "caption",
  kind: "text",
  role: "title",
  content: text,
  at: "0.5b",
  anchor: `${calm}${directionOf(text) === "rtl" ? "Right" : "Left"}`,
  width: 0.8,
  backdrop: scrim(0.6),
});

// ── The film ─────────────────────────────────────────────────────────────────────────────────

/** Moving transitions for section changes, plain ones in between. */
const CUTS: Record<Energy, { plain: Array<NonNullable<Scene["transitionIn"]>>; strong: Scene["transitionIn"][] }> = {
  gentle: {
    plain: [{ type: "dissolve", length: "1b" }],
    strong: [
      { type: "lightSweep", length: "1.5b" },
      { type: "dissolve", length: "2b" },
    ],
  },
  driving: {
    plain: [{ type: "cut" }, { type: "cut" }, { type: "push", length: "0.75b", direction: "left" }, { type: "cut" }],
    strong: [
      { type: "whipPan", length: "1b", direction: "left" },
      // The colour is its flash: kept low, so photographs do not blow out.
      { type: "zoomThrough", length: "1b", color: "#26262c" },
    ],
  },
};
const HAS_SOUND = new Set(["whipPan", "zoomThrough", "push", "lightSweep"]);

export function directFilm(input: DirectedPicture[], o: DirectOptions): DirectedFilm {
  if (input.length === 0) throw new Error("A film needs at least one picture.");
  if (o.aspects.length === 0) throw new Error("A film needs at least one frame shape.");
  const score = new Map(input.map((p) => [p, pictureScore(p, o.aspects)]));
  const byScore = [...input].sort((a, b) => score.get(b)! - score.get(a)!);
  const hero = byScore[0];
  let body = input.filter((p) => p !== hero);
  const dropped: string[] = [];

  const room = (o.maxBars ?? Infinity) - OPENING_BARS - ENDING_BARS;
  const wallOf = (n: number) => WALLS.find((w) => w <= n + 1) ?? 0;
  const lengthOf = (shots: Shot[]) => barsOf(shots) + (wallOf(body.length) ? 1 : 0);
  let shots = shootingPlan(body, RHYTHMS[0]);
  for (let r = 1; lengthOf(shots) > room && body.length; ) {
    if (r < RHYTHMS.length) shots = shootingPlan(body, RHYTHMS[r++]);
    else {
      const weakest = byScore.filter((p) => body.includes(p)).at(-1)!;
      dropped.push(weakest.name);
      body = body.filter((p) => p !== weakest);
      shots = shootingPlan(body, RHYTHMS[RHYTHMS.length - 1]);
    }
  }

  const strength = o.energy === "gentle" ? 0.1 : 0.15;
  const timeline: Scene[] = [];
  const sfx: NonNullable<FilmSpecInput["audio"]["sfx"]> = [];
  let strongCuts = 0;
  let plainCuts = 0;
  const add = (scene: Scene, strong: boolean) => {
    const { plain, strong: big } = CUTS[o.energy];
    const transitionIn = strong ? big[strongCuts++ % big.length] : plain[plainCuts++ % plain.length];
    if (o.effects?.whoosh && HAS_SOUND.has(transitionIn!.type))
      sfx.push({ src: o.effects.whoosh, at: `@scene:${scene.id}-0.6s`, gainDb: strong ? -10 : -15 });
    timeline.push({ ...scene, transitionIn });
  };

  // Opening: the strongest picture, alone, with the title.
  timeline.push(
    compose(
      o.aspects,
      { id: "opening", length: `${OPENING_BARS} bars`, transitionIn: { type: "dissolve", length: "1.5b" } },
      (frame) => {
        const fills = keptShare(shape(hero), frame) >= FILL_LIMIT;
        const beside = !fills && frame > 1.2;
        const rtl = directionOf(o.title) === "rtl";
        const area = beside
          ? { x: rtl ? 0.06 : 0.52, y: 0.08, w: 0.42, h: 0.84 }
          : { x: 0.05, y: 0.1, w: 0.9, h: 0.58 };
        return {
          nodes: single(hero, frame, "in", strength, area),
          overlay: titles(o, fills ? hero.stats.calm : "bottom", beside),
        };
      },
    ),
  );

  let moves = 0;
  shots.forEach((shot, i) => {
    const id = `shot-${i + 1}`;
    const scene: Scene = { id, length: `${shot.beats}b` };
    const text = shot.pictures.map((p) => o.captions?.[p.name]).find((t) => t !== undefined);
    const words = text ? [caption(text, shot.layout === "full" ? shot.pictures[0].stats.calm : "bottom")] : [];
    if (shot.layout === "cards") {
      add(
        {
          ...compose(o.aspects, scene, (frame) => ({ ...cards(shot, frame), overlay: words })),
        },
        true,
      );
      const world = timeline[timeline.length - 1].world!;
      world.ground = { height: 0, color: "#08080a", roughness: 0.22, reflect: 0.55, radius: 30 };
      world.lighting = { rig: "studioSoftbox", intensity: 0.5 };
      return;
    }
    const move = MOVES[moves++ % MOVES.length];
    add(
      compose(o.aspects, scene, (frame) => ({
        nodes: shot.layout === "full" ? single(shot.pictures[0], frame, move, strength) : panels(shot, frame, strength),
        overlay: words,
      })),
      i === 0,
    );
  });

  // The whole set once more, all together.
  const wall = wallOf(body.length);
  if (wall) {
    const chosen = new Set([...byScore].filter((p) => p === hero || body.includes(p)).slice(0, wall));
    const all = input.filter((p) => chosen.has(p));
    add(
      compose(o.aspects, { id: "wall", length: `${BEATS}b` }, (frame) => {
        const cells = grid(all.map(shape), frame);
        return {
          nodes: [
            softBehind(hero),
            ...all.map(
              (p, i): Node => ({
                ...panel(`cell-${i + 1}`, p, cells[i], frame, "out", strength),
                enter: {
                  style: "scale" as const,
                  at: `${round((i / all.length) * 1.25 - 0.5)}b` as const,
                  length: "1b" as const,
                  ease: "expoOut" as const,
                },
              }),
            ),
          ],
        };
      }),
      true,
    );
  }

  const closing = o.outro ?? o.title;
  add(
    compose(o.aspects, { id: "ending", length: `${ENDING_BARS} bars` }, () => ({
      nodes: [
        {
          ...softBehind(hero),
          intensity: {
            keys: [
              { at: "70%", value: 0.4 },
              { at: "98%", value: 0, ease: "smooth" },
            ],
          },
        },
      ],
      overlay: [
        {
          id: "outro",
          kind: "text",
          role: "display",
          size: 1.4,
          content: closing,
          width: 0.9,
          at: "0.5b",
          backdrop: scrim(0.4),
        },
      ],
    })),
    false,
  );
  timeline[timeline.length - 1].transitionIn = { type: "dissolve", length: "1b" };
  if (o.effects?.shimmer) sfx.push({ src: o.effects.shimmer, at: "@scene:ending+0.5b", gainDb: -14 });

  // Music follows the shape of the film: the shot in depth is the breath before the last part.
  const sections: Section[] = [{ kind: "intro", bars: OPENING_BARS }];
  const cardsAt = shots.findIndex((s) => s.layout === "cards");
  const rest = (list: Shot[]) => barsOf(list) + (wall ? 1 : 0);
  if (cardsAt > 0) {
    sections.push({ kind: "groove", bars: barsOf(shots.slice(0, cardsAt)) }, { kind: "breakdown", bars: 2 });
    sections.push({ kind: "full", bars: rest(shots.slice(cardsAt + 1)) });
  } else sections.push({ kind: "full", bars: rest(shots) });
  sections.push({ kind: "tail", bars: ENDING_BARS });
  const used = sections.filter((s) => s.bars > 0);

  return {
    film: {
      schemaVersion: "1",
      id: o.id,
      seed: o.seed ?? 1,
      look: o.look,
      output: { fps: o.fps ?? 30, aspects: o.aspects },
      audio: { ...o.audio, sfx: [...(o.audio.sfx ?? []), ...sfx] },
      // Photographs keep their own colours. A look that is a colour treatment still applies its grade.
      post: {
        toneMapping: "linear",
        exposure: 1,
        bloom: false,
        dof: false,
        chromaticAberration: false,
        streaks: false,
        vignette: { darkness: 0.25, offset: 0.3 },
        grain: Math.min(0.015, LOOKS[o.look].post.grain ?? 0),
      },
      timeline,
    },
    sections: used,
    bars: used.reduce((a, s) => a + s.bars, 0),
    dropped,
  };
}
