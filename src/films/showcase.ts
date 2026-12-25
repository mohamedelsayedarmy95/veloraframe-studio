import type { AudioAnalysis } from "../audio/analysis";
import type { FilmSpecInput } from "../engine/schema/film";
import analysis from "./showcase.analysis.json";

type Vec3 = [number, number, number];
type Scene = FilmSpecInput["timeline"][number];
type Node = NonNullable<NonNullable<Scene["world"]>["nodes"]>[number];
type Overlay = NonNullable<Scene["overlay"]>[number];

/** The film's one character: a glowing dot. It is on screen in every scene. */
const dot = (extra: Partial<Extract<Node, { type: "primitive" }>>): Node => ({
  id: "dot",
  type: "primitive",
  shape: "sphere",
  scale: 0.1,
  material: {
    preset: "neonEmissive",
    emissive: "palette.primary",
    emissiveIntensity: { base: 4, mod: { source: "beat", amount: 5 } },
  },
  ...extra,
});

/** Every scene names itself in the same place, on its own beat. */
const word = (content: string, reveal: Extract<Overlay, { kind: "text" }>["reveal"], extra: object = {}): Overlay => ({
  id: "word",
  kind: "text",
  role: "display",
  content,
  reveal,
  anchor: "bottom",
  at: "0.5b",
  ...extra,
});

/**
 * The 30-second capability showcase: "a dot becomes a film". One spec drives picture, type and
 * sound in three frame shapes. Fifteen bars at 120 BPM: 2 intro, 4 groove, 2 breakdown, 5 full, 2 tail.
 */
export const showcase: FilmSpecInput = {
  schemaVersion: "1",
  id: "showcase",
  seed: 2026,
  look: "keynote",
  palette: {
    base: "#06070d",
    surface: "#141724",
    ink: "#fff6ea",
    primary: "#ff7a3c",
    accent: "#ffb45a",
    glow: "#ffd2a0",
  },
  output: { fps: 60, aspects: ["16x9", "9x16", "1x1"] },
  audio: {
    quantize: "bar",
    music: {
      src: "engine-audio/showcase.wav",
      analysis: analysis as AudioAnalysis,
      fadeOut: "2b",
      license: "Original, synthesized by scripts/score.ts",
    },
    sfx: [
      { src: "engine-audio/riser.wav", at: "@scene:light-4b", gainDb: -9 },
      { src: "engine-audio/whoosh.wav", at: "@scene:matter-0.5b", gainDb: -7 },
      { src: "engine-audio/riser.wav", at: "@scene:launch-4b", gainDb: -7 },
      { src: "engine-audio/whoosh.wav", at: "@scene:pictures-0.5b", gainDb: -7 },
      { src: "engine-audio/whoosh.wav", at: "@scene:form-0.5b", gainDb: -8 },
      { src: "engine-audio/shimmer.wav", at: "@scene:name+2b", gainDb: -8 },
    ],
  },
  post: { grain: 0.012, grade: { contrast: 0.12, split: 0.25, shadows: "#1a1c4d", highlights: "#ffc48a" } },
  timeline: [
    {
      id: "dot",
      length: "2 bars",
      transitionIn: { type: "dissolve", length: "1b" },
      world: {
        lighting: { rig: "stripRim", intensity: 0.22 },
        backdrop: { type: "gradient", inner: "#10121e" },
        nodes: [
          {
            id: "word",
            type: "text3d",
            content: "نقطة",
            size: 1.2,
            fit: 0.76,
            material: "obsidian",
            animate: { split: "none", style: "scale", at: "3b", length: "1b", ease: "smooth" },
          },
          {
            id: "dust",
            type: "particles",
            count: 60000,
            emitter: { shape: "shell", radius: 3 },
            size: 0.011,
            color: "palette.primary",
            colorB: "palette.glow",
            intensity: { base: 1.3, mod: { source: "level", amount: 2 } },
            drift: { amount: 0.14, frequency: 0.7 },
            swirl: 0.35,
            bokeh: 0.12,
            form: {
              target: { node: "word" },
              progress: {
                keys: [
                  { at: "1b", value: 0 },
                  { at: "5b", value: 1, ease: "smooth" },
                ],
              },
              stagger: 0.6,
            },
          },
          dot({
            position: {
              keys: [
                { at: 0, value: [0, 0, 1.4] },
                { at: "3b", value: [0, 0.1, 1.2] },
                { at: "5.5b", value: [1.33, 0.36, 0.16], ease: "smooth" },
              ],
            },
            enter: { style: "scale", at: "0.5b", length: "1.5b" },
          }),
        ],
      },
      camera: {
        distance: 5.4,
        elevation: 2,
        moves: [
          { rig: "orbit", degrees: 18 },
          { rig: "pushIn", amount: 0.14 },
        ],
      },
      overlay: [
        {
          id: "line",
          kind: "text",
          role: "headline",
          content: "كل فيلم بيبدأ بـ",
          reveal: "wipe",
          anchor: "top",
          offset: [0, 0.04],
          at: "1b",
        },
      ],
      adapt: {
        "9x16": {
          nodes: {
            dot: {
              position: {
                keys: [
                  { at: 0, value: [0, 0, 1.4] },
                  { at: "3b", value: [0, 0.1, 1.2] },
                  { at: "5.5b", value: [0.9, 0.26, 0.14], ease: "smooth" },
                ],
              },
            },
          },
          overlay: { line: { offset: [0, 0.2] } },
        },
        "1x1": {
          nodes: {
            dot: {
              position: {
                keys: [
                  { at: 0, value: [0, 0, 1.4] },
                  { at: "3b", value: [0, 0.1, 1.2] },
                  { at: "5.5b", value: [0.9, 0.26, 0.14], ease: "smooth" },
                ],
              },
            },
          },
          overlay: { line: { offset: [0, 0.08] } },
        },
      },
    },
    {
      id: "light",
      length: "2 bars",
      transitionIn: { type: "flash", length: "2b" },
      world: {
        lighting: { rig: "stripRim", intensity: 0.16 },
        backdrop: { type: "gradient", inner: "#141722" },
        ground: { height: -0.78, roughness: 0.3, reflect: 0.95, radius: 14 },
        lights: [
          {
            type: "spot",
            color: "#ffae66",
            intensity: 2.4,
            angle: 56,
            target: [0, -0.35, 0],
            beam: { strength: 0.3 },
            position: {
              keys: [
                { at: 0, value: [-2, 1.35, -3.4] },
                { at: "100%", value: [2, 1.6, -3.4], ease: "smooth" },
              ],
            },
          },
          { type: "spot", position: [-3, 3, 4], angle: 40, intensity: 0.1, color: "#ffdcb8" },
        ],
        nodes: [
          {
            id: "nour",
            type: "text3d",
            content: "نور",
            size: 1.5,
            position: [0, 0.02, 0],
            material: { preset: "ceramic", color: "#2c1a10" },
          },
          dot({
            scale: 0.17,
            position: {
              keys: [
                { at: 0, value: [-2, 1.35, -3.4] },
                { at: "100%", value: [2, 1.6, -3.4], ease: "smooth" },
              ],
            },
          }),
        ],
      },
      camera: {
        distance: 5.2,
        elevation: 4,
        azimuth: 9,
        moves: [
          { rig: "orbit", degrees: -18 },
          { rig: "pushIn", amount: 0.1 },
        ],
      },
      post: { streaks: { intensity: 0.35, color: "#ff9a5c" }, rays: { intensity: 0.25, from: { node: "dot" } } },
    },
    {
      id: "matter",
      length: "1 bars",
      transitionIn: { type: "whipPan", length: "1b" },
      world: {
        lighting: { rig: "studioSoftbox", intensity: 0.85 },
        backdrop: { type: "gradient", inner: "#20222f" },
        ground: { height: -0.55, roughness: 0.16, reflect: 0.9, radius: 14 },
        lights: [{ type: "sun", position: [2, 5, 3], intensity: 0.7, extent: 6 }],
        nodes: [
          {
            id: "gold",
            type: "primitive",
            shape: "torusKnot",
            material: "gold",
            scale: 0.52,
            position: [-3.6, 0.02, 0],
            rotation: {
              keys: [
                { at: 0, value: [0, 0, 0] },
                { at: "100%", value: [0, 120, 0], ease: "linear" },
              ],
            },
          },
          {
            id: "velvet",
            type: "primitive",
            shape: "sphere",
            material: { preset: "velvet", color: "#8a1f3a" },
            scale: 0.52,
            position: [-2.2, -0.03, 0],
          },
          {
            id: "foil",
            type: "primitive",
            shape: "icosahedron",
            material: "holographic",
            scale: 0.55,
            position: [-0.8, 0, 0],
            rotation: {
              keys: [
                { at: 0, value: [10, 0, 0] },
                { at: "100%", value: [30, 90, 0], ease: "linear" },
              ],
            },
          },
          {
            id: "pearl",
            type: "primitive",
            shape: "sphere",
            material: "pearl",
            scale: 0.52,
            position: [0.6, -0.03, 0],
          },
          {
            id: "glass",
            type: "primitive",
            shape: "torus",
            material: "iridescentGlass",
            scale: 0.56,
            position: [2, 0.02, 0],
            rotation: {
              keys: [
                { at: 0, value: [70, 0, 0] },
                { at: "100%", value: [40, 60, 0], ease: "linear" },
              ],
            },
          },
          {
            id: "paint",
            type: "primitive",
            shape: "sphere",
            material: { preset: "carPaint", color: "#1f6bff" },
            scale: 0.52,
            position: [3.4, -0.03, 0],
          },
          dot({
            position: {
              keys: [
                { at: 0, value: [-3.4, 0.95, 0.3] },
                { at: "100%", value: [3, 0.95, 0.3], ease: "smooth" },
              ],
            },
          }),
        ],
      },
      camera: { distance: 4.8, elevation: 6, target: { node: "dot", offset: [0, -0.92, -0.3] } },
      overlay: [word("خامة", "wipe")],
    },
    {
      id: "rhythm",
      length: "1 bars",
      transitionIn: { type: "push", length: "1b", direction: "up" },
      world: {
        lighting: { rig: "neonGels" },
        backdrop: { type: "gradient", inner: "#0d1a30" },
        nodes: [
          {
            id: "floor",
            type: "cloner",
            source: { shape: "roundedBox", dimensions: [0.72, 0.4, 0.72] },
            pivot: "bottom",
            cloneScale: 0.2,
            position: [0, -0.75, 0],
            layout: { type: "grid", count: [25, 1, 25], gap: [0.24, 1, 0.24] },
            material: "obsidian",
            color: "palette.primary",
            colorB: "#3f7dff",
            effectors: [
              { field: { type: "spectrum", along: "radius" }, scale: [0, 5, 0], glow: 0.2 },
              { field: { type: "pulse", on: "beat", speed: 3.6, width: 0.3 }, move: [0, 0.18, 0], glow: 1.1 },
            ],
          },
          dot({
            scale: 0.15,
            position: {
              // Lands on every beat.
              keys: [0, 1, 2, 3, 4].flatMap((b) => [
                { at: `${b}b` as const, value: [0, -0.18, 0] as Vec3, ease: "quadIn" as const },
                { at: `${b + 0.5}b` as const, value: [0, 0.75, 0] as Vec3, ease: "quadOut" as const },
              ]),
            },
          }),
        ],
      },
      camera: { distance: 5, target: [0, -0.35, 0], elevation: 22, moves: [{ rig: "orbit", degrees: 40 }] },
      overlay: [word("إيقاع", "pop")],
    },
    {
      id: "world",
      length: "2 bars",
      transitionIn: { type: "ripple", length: "2b" },
      world: {
        lighting: { rig: "moonlight", intensity: 0.8 },
        backdrop: {
          type: "aurora",
          base: "#040814",
          colors: ["#2fe6a0", "#2aa8ff", "#a35bff"],
          speed: 1.6,
          energy: { base: 0.8, mod: { source: "mid", amount: 0.5 } },
        },
        ground: { height: -0.7, color: "#04070d", ripple: 0.12, roughness: 0.06, reflect: 1, radius: 60 },
        nodes: [
          dot({
            scale: 0.55,
            position: {
              keys: [
                { at: 0, value: [-1.35, -0.5, -9] },
                { at: "100%", value: [-1.35, 1.1, -9], ease: "smooth" },
              ],
            },
            material: { preset: "neonEmissive", emissive: "palette.primary", emissiveIntensity: 5 },
          }),
        ],
      },
      camera: {
        distance: 5,
        target: [0, 0.35, -6],
        path: {
          points: [
            [1.6, -0.25, 5],
            [0.5, -0.1, 3.4],
            [-0.5, 0.25, 1.4],
          ],
        },
      },
      post: { rays: { intensity: 0.4, from: { node: "dot" } }, streaks: { intensity: 0.16, color: "#ff9a5c" } },
      overlay: [word("عالم", "blurIn", { at: "2b" })],
    },
    {
      id: "launch",
      length: "1 bars",
      transitionIn: { type: "zoomThrough", length: "1b" },
      world: {
        lighting: { rig: "neonGels" },
        backdrop: {
          type: "warp",
          base: "#02030a",
          colors: ["#6fb7ff", "#ff7a3c", "#ffffff"],
          speed: 2,
          energy: { base: 0.8, mod: { source: "bass", amount: 0.6 } },
        },
        nodes: [
          {
            id: "go",
            type: "text3d",
            content: "انطلاق",
            size: 1,
            material: "chrome",
            animate: { split: "none", style: "drop", length: "1.5b" },
          },
          dot({ scale: 0.3, position: [0, 0, -6] }),
        ],
      },
      camera: {
        distance: 3.2,
        lens: 24,
        elevation: 0,
        moves: [
          { rig: "dollyZoom", lens: 80, ease: "smooth" },
          { rig: "impulse", on: "beat", scale: 0.03 },
        ],
      },
      post: { chromaticAberration: { mode: "constant", amount: 1.4 } },
    },
    {
      id: "pictures",
      length: "1 bars",
      transitionIn: { type: "whipPan", length: "1b", direction: "right" },
      world: {
        lighting: { rig: "studioSoftbox", intensity: 0.9 },
        backdrop: { type: "nebula", base: "#05050d", colors: ["#ff5d6c", "#4d6bff", "#ffc36b"], speed: 2 },
        nodes: [
          {
            id: "ridge",
            type: "image",
            src: "engine-media/ridge.png",
            depthMap: "engine-media/ridge-depth.png",
            relief: 1.1,
            width: 2.7,
            radius: 0.05,
            thickness: 0.05,
            position: [-0.6, 0.3, 0],
            rotation: [0, 12, 0],
          },
          {
            id: "loop",
            type: "video",
            src: "engine-media/loop.mp4",
            loop: 4,
            width: 1.6,
            radius: 0.08,
            thickness: 0.05,
            curve: 26,
            edge: "gold",
            position: [1.15, 0.1, 0.75],
            rotation: [0, -20, 0],
          },
          dot({
            position: {
              keys: [
                { at: 0, value: [2.4, 1.05, 1] },
                { at: "100%", value: [-2, 0.95, 1.2], ease: "smooth" },
              ],
            },
          }),
        ],
      },
      camera: { distance: 6, elevation: 2, azimuth: 14, moves: [{ rig: "orbit", degrees: -28 }] },
      overlay: [word("صورة", "maskedRise")],
      adapt: {
        "9x16": {
          camera: { distance: 6.2 },
          nodes: { ridge: { position: [0, 1.1, 0] }, loop: { position: [0.1, -0.35, 0.75], width: 1.9 } },
        },
        "1x1": {
          nodes: {
            ridge: { position: [-0.22, 0.4, 0], width: 2.2 },
            loop: { position: [0.62, -0.2, 0.75], width: 1.3 },
          },
        },
      },
    },
    {
      id: "numbers",
      length: "1 bars",
      transitionIn: { type: "inkWipe", length: "1.5b", color: "#ff7a3c" },
      world: {
        lighting: { rig: "studioSoftbox", intensity: 0.9 },
        backdrop: {
          type: "dots",
          base: "#070914",
          colors: ["#3f7dff", "#ff7a3c"],
          speed: 1.4,
          energy: { base: 0.25, mod: { source: "bass", amount: 0.6 } },
        },
        nodes: [
          {
            id: "count",
            type: "text3d",
            content: "١٨٠٠",
            size: 1.05,
            position: [0, 0.3, 0],
            material: { preset: "plastic", color: "#fff2df" },
            fit: 0.56,
            animate: { split: "none", style: "drop", length: "1b" },
          },
          // Sixty ticks, one for every frame of a second, light up as the dot goes round.
          {
            id: "ticks",
            type: "cloner",
            source: { shape: "capsule" },
            cloneScale: 0.055,
            position: [0, 0.3, 0],
            layout: { type: "ring", count: 60, radius: 1.08 },
            material: "ceramic",
            color: "palette.primary",
            effectors: [
              {
                field: { type: "progress", at: 0, length: 0.15, spread: "4b", order: "start", ease: "expoOut" },
                scale: -0.75,
              },
            ],
          },
          {
            id: "hand",
            type: "group",
            position: [0, 0.3, 0],
            rotation: {
              keys: [
                { at: 0, value: [0, 0, 0] },
                { at: "4b", value: [0, 0, 360], ease: "linear" },
              ],
            },
          },
          dot({ scale: 0.09, parent: "hand", position: [1.08, 0, 0.06] }),
        ],
      },
      camera: { distance: 7.2, elevation: 0, azimuth: 10, moves: [{ rig: "orbit", degrees: -20 }] },
      adapt: { "9x16": { camera: { distance: 6 } } },
      overlay: [word("إطار من ملف واحد", "wipe", { role: "headline" })],
    },
    {
      id: "form",
      length: "1 bars",
      transitionIn: { type: "spin", length: "1b" },
      world: {
        lighting: { rig: "studioSoftbox", intensity: 0.8 },
        backdrop: { type: "liquid", base: "#120a2c", colors: ["#ff7a3c", "#5a3bff", "#ffb45a"], speed: 2.4 },
        nodes: [
          {
            id: "shape",
            type: "morph",
            shapes: ["sphere", "torusKnot", "icosahedron"],
            keys: [0, "0.5b", "2.25b"],
            morphLength: "1b",
            material: "liquidChrome",
            scale: 0.95,
            position: [0, 0.2, 0],
            rotation: {
              keys: [
                { at: 0, value: [10, 0, 0] },
                { at: "100%", value: [30, 170, 0], ease: "linear" },
              ],
            },
            surfaceNoise: { amount: { base: 0.01, mod: { source: "bass", amount: 0.07 } }, frequency: 2, speed: 0.6 },
          },
          dot({
            position: {
              keys: [
                { at: 0, value: [1.7, 0.2, 0.6] },
                { at: "2b", value: [0, 1.4, 1.2], ease: "smooth" },
                { at: "4b", value: [-1.7, 0.2, 0.6], ease: "smooth" },
              ],
            },
          }),
        ],
      },
      camera: { distance: 4.8, elevation: 4, moves: [{ rig: "impulse", on: "beat" }] },
      overlay: [word("شكل", "slam")],
    },
    {
      id: "speed",
      length: "1 bars",
      transitionIn: { type: "mosaic", length: "1.5b" },
      world: {
        lighting: { rig: "overhead", intensity: 0.8 },
        backdrop: { type: "gradient", inner: "#1d2233" },
        ground: { height: -0.95, roughness: 0.2, reflect: 0.9, radius: 14 },
        lights: [{ type: "sun", position: [2.5, 5, 2.5], intensity: 1.1, shadow: { softness: 0.5 }, extent: 3 }],
        nodes: [
          {
            id: "pivot",
            type: "group",
            position: [0, 0.2, 0],
            rotation: {
              keys: [
                { at: 0, value: [16, 0, 0] },
                { at: "100%", value: [16, 0, 900], ease: "smooth" },
              ],
            },
          },
          {
            id: "blades",
            type: "cloner",
            parent: "pivot",
            source: { shape: "capsule" },
            cloneScale: 0.17,
            material: "gold",
            layout: { type: "ring", count: 14, radius: 1.1 },
          },
          dot({ scale: 0.2, position: [0, 0.2, 0] }),
        ],
      },
      camera: { distance: 7, target: [0, 0.12, 0], elevation: 10, moves: [{ rig: "pushIn", amount: 0.14 }] },
      post: { motionBlur: { shutter: 200, samples: 20 }, streaks: { intensity: 0.12, color: "#ff9a5c" } },
      overlay: [word("سرعة", "slam")],
    },
    {
      id: "name",
      length: "2 bars",
      transitionIn: { type: "filmBurn", length: "2b", color: "#ffe0b8" },
      world: {
        lighting: {
          rig: "studioSoftbox",
          intensity: 1.5,
          rotation: {
            keys: [
              { at: 0, value: -60 },
              { at: "100%", value: 25, ease: "linear" },
            ],
          },
        },
        backdrop: { type: "gradient", inner: "#171426" },
        ground: { height: -0.5, roughness: 0.4, reflect: 0.6, radius: 14 },
        lights: [
          {
            type: "spot",
            color: "#ffcf9c",
            intensity: 1,
            angle: 50,
            position: [0, 3.4, -3],
            target: [0, 0, 0],
            beam: { strength: 0.16 },
          },
        ],
        nodes: [
          {
            id: "brand",
            type: "text3d",
            content: "VeloraFrame",
            size: 0.78,
            fit: 0.78,
            material: { preset: "gold", roughness: 0.34 },
            animate: { split: "letter", style: "rise", at: "0.5b", stagger: 0.05 },
          },
          dot({
            scale: 0.085,
            position: {
              keys: [
                { at: 0, value: [0, 2.4, 0.4] },
                { at: "3b", value: [1.84, -0.12, 0.05], ease: "smooth" },
              ],
            },
          }),
        ],
      },
      camera: {
        distance: 5.4,
        elevation: 4,
        azimuth: -7,
        moves: [
          { rig: "orbit", degrees: 14 },
          { rig: "pushIn", amount: 0.08 },
        ],
      },
      post: { streaks: { intensity: 0.4, color: "#ff9a5c" } },
      overlay: [
        {
          id: "line",
          kind: "text",
          role: "headline",
          content: "نقطة واحدة. فيلم كامل.",
          reveal: "wipe",
          anchor: "bottom",
          emphasis: ["فيلم كامل."],
          at: "3b",
          exit: "none",
        },
      ],
      adapt: {
        "9x16": {
          nodes: {
            brand: { content: "Velora\nFrame", size: 1 },
            dot: {
              position: {
                keys: [
                  { at: 0, value: [0, 2.4, 0.4] },
                  { at: "3b", value: [1.05, -0.5, 0.05], ease: "smooth" },
                ],
              },
            },
          },
        },
        "1x1": {
          camera: { target: [0, -0.3, 0] },
          nodes: {
            brand: { content: "Velora\nFrame", size: 1 },
            dot: {
              position: {
                keys: [
                  { at: 0, value: [0, 2.4, 0.4] },
                  { at: "3b", value: [1.05, -0.5, 0.05], ease: "smooth" },
                ],
              },
            },
          },
        },
      },
    },
  ],
};
