import type { AudioAnalysis } from "../audio/analysis";
import type { FilmSpecInput } from "../engine/schema/film";
import analysis from "./showcase.analysis.json";

const text = (
  content: string,
  material:
    | "chrome"
    | "gold"
    | "holographic"
    | { preset: "plastic" | "neonEmissive" | "velvet"; color?: `#${string}`; emissive?: `#${string}` },
  size = 1.1,
) => ({ id: "word", type: "text3d", content, size, material, animate: { split: "word", style: "flip" } }) as const;

/** Fixture for living backdrops, transitions and camera moves: one world every bar. */
export const m7Worlds: FilmSpecInput = {
  schemaVersion: "1",
  id: "m7-worlds",
  seed: 1707,
  look: "keynote",
  output: { fps: 60, aspects: ["16x9", "9x16"] },
  audio: {
    music: {
      src: "engine-audio/showcase.wav",
      analysis: analysis as AudioAnalysis,
      at: 0,
      trim: 4,
      fadeIn: 0.05,
      fadeOut: 0.6,
    },
    quantize: "bar",
  },
  timeline: [
    {
      id: "aurora",
      length: "1 bars",
      world: {
        lighting: { rig: "moonlight" },
        backdrop: {
          type: "aurora",
          base: "#030812",
          colors: ["#3dffa2", "#22b8ff", "#b04dff"],
          speed: 2,
          energy: { base: 0.7, mod: { source: "bass", amount: 0.5 } },
        },
        ground: { height: -0.7, ripple: 0.12, roughness: 0.08, reflect: 1, radius: 40 },
        nodes: [{ ...text("سماء", "chrome"), position: [0, -0.1, 0] }],
      },
      camera: {
        distance: 5,
        path: {
          points: [
            [2.6, 0.2, 4.4],
            [0.4, 0.5, 4.6],
            [-1.4, 0.3, 4.2],
          ],
        },
      },
    },
    {
      id: "burst",
      length: "1 bars",
      transitionIn: { type: "inkWipe", length: "2b", color: "#ff3d7f" },
      world: {
        lighting: { rig: "highKey" },
        backdrop: { type: "sunburst", base: "#ffe3ad", colors: ["#ff8a5c", "#fff2c4"], speed: 1.5 },
        nodes: [
          {
            ...text("طاقة", { preset: "plastic", color: "#d3204f" }),
            scale: { base: 1, mod: { source: "beat", amount: 0.07 } },
          },
        ],
      },
      camera: {
        distance: 4.6,
        elevation: 4,
        roll: {
          keys: [
            { at: 0, value: -8 },
            { at: "100%", value: 8 },
          ],
        },
      },
      post: { bloom: false, vignette: false },
    },
    {
      id: "deep",
      length: "1 bars",
      transitionIn: { type: "whipPan", length: "1b" },
      world: {
        lighting: { rig: "duotone" },
        backdrop: { type: "nebula", base: "#04040b", colors: ["#ff4d8d", "#4d6bff", "#ffc36b"], speed: 3 },
        nodes: [text("فضاء", "holographic")],
      },
      camera: { distance: 4.6, elevation: 2, moves: [{ rig: "orbit", degrees: 44 }] },
    },
    {
      id: "paint",
      length: "1 bars",
      transitionIn: { type: "ripple", length: "2b" },
      world: {
        lighting: { rig: "studioSoftbox" },
        backdrop: { type: "liquid", base: "#1c0f3c", colors: ["#ff6b4a", "#8a5bff", "#ffd23f"], speed: 2.4 },
        nodes: [text("ألوان", { preset: "plastic", color: "#fff4e6" })],
      },
      camera: { distance: 4.6, elevation: 0, moves: [{ rig: "pushIn", amount: 0.12 }] },
    },
    {
      id: "dots",
      length: "1 bars",
      transitionIn: { type: "mosaic", length: "2b", direction: "right" },
      world: {
        lighting: { rig: "overhead" },
        backdrop: {
          type: "dots",
          base: "#070912",
          colors: ["#2997ff", "#bf5af2"],
          speed: 1.6,
          energy: { base: 0.35, mod: { source: "bass", amount: 0.9 } },
        },
        nodes: [text("إيقاع", "gold")],
      },
      camera: { distance: 4.6, elevation: 3, moves: [{ rig: "orbit", degrees: -26 }] },
    },
    {
      id: "stage",
      length: "1 bars",
      transitionIn: { type: "iris", length: "1b" },
      world: {
        lighting: { rig: "studioSoftbox", intensity: 0.7 },
        backdrop: { type: "studio", base: "#7d8aa3", colors: ["#e9edf5"] },
        ground: { height: -0.55, color: "#aab3c4", roughness: 0.5, reflect: 0.35, radius: 9 },
        lights: [{ type: "sun", position: [2.5, 4, 3], intensity: 0.9, extent: 4 }],
        nodes: [
          {
            id: "ball",
            type: "primitive",
            shape: "sphere",
            material: { preset: "carPaint", color: "#ff5a36" },
            scale: 0.42,
            position: {
              keys: [
                { at: 0, value: [-3, -0.12, 0] },
                { at: "100%", value: [3, -0.12, 0], ease: "smooth" },
              ],
            },
          },
          {
            id: "row",
            type: "cloner",
            source: { shape: "roundedBox" },
            cloneScale: 0.3,
            pivot: "bottom",
            position: [0, -0.55, -1.5],
            layout: { type: "grid", count: [15, 1, 1], gap: [0.62, 1, 1] },
            material: "pearl",
          },
        ],
      },
      camera: { distance: 5, elevation: 10, target: { node: "ball" } },
      post: { bloom: false },
    },
    {
      id: "warp",
      length: "2 bars",
      transitionIn: { type: "filmBurn", length: "2b", color: "#ffd9a0" },
      world: {
        lighting: { rig: "neonGels" },
        backdrop: {
          type: "warp",
          base: "#02030a",
          colors: ["#6fb7ff", "#bf5af2", "#ffffff"],
          speed: 1.6,
          energy: { base: 0.7, mod: { source: "bass", amount: 0.6 } },
        },
        nodes: [text("انطلاق", "chrome", 1)],
      },
      camera: {
        distance: 3.4,
        lens: 24,
        elevation: 0,
        moves: [
          { rig: "dollyZoom", lens: 90 },
          { rig: "impulse", on: "beat" },
        ],
      },
    },
  ],
};
