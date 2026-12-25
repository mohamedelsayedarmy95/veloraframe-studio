import type { AudioAnalysis } from "../audio/analysis";
import type { FilmSpecInput } from "../engine/schema/film";
import analysis from "./showcase.analysis.json";

/** Fixture for the cinematography: beams, patterned light, shadows, mirror floors, water, flares and motion blur. */
export const m6Cinema: FilmSpecInput = {
  schemaVersion: "1",
  id: "m6-cinema",
  seed: 1606,
  look: "keynote",
  output: { fps: 60, aspects: ["16x9", "9x16"] },
  audio: {
    music: {
      src: "engine-audio/showcase.wav",
      analysis: analysis as AudioAnalysis,
      at: 0,
      trim: 12,
      fadeIn: 0.05,
      fadeOut: 0.6,
    },
    quantize: "beat",
  },
  timeline: [
    {
      id: "beam",
      length: "2 bars",
      world: {
        lighting: { rig: "stripRim", intensity: 0.3 },
        backdrop: { type: "gradient", inner: "#10131f" },
        ground: { height: -0.72, roughness: 0.34, reflect: 0.9 },
        lights: [
          {
            type: "spot",
            color: "#ffd2a0",
            intensity: {
              keys: [
                { at: 0, value: 0 },
                { at: "1b", value: 2.4 },
              ],
            },
            angle: 46,
            target: [0, 0, 0],
            position: {
              keys: [
                { at: 0, value: [-2.4, 2.5, -4] },
                { at: "100%", value: [2.4, 2.9, -4], ease: "smooth" },
              ],
            },
            beam: { strength: 0.6 },
          },
          { type: "spot", position: [-3, 3, 4], angle: 40, intensity: 0.45, color: "#a9c4ff" },
        ],
        nodes: [
          { id: "word", type: "text3d", content: "إضاءة", size: 1.15, position: [0, -0.1, 0], material: "ceramic" },
        ],
      },
      camera: {
        distance: { radius: 1.6, fill: 0.84 },
        elevation: 5,
        azimuth: 10,
        moves: [{ rig: "orbit", degrees: -20 }],
      },
    },
    {
      id: "window",
      length: "2 bars",
      transitionIn: { type: "dissolve", length: "2b" },
      world: {
        lighting: { rig: "goldenHour", intensity: 0.35 },
        backdrop: { type: "gradient", inner: "#3d2b20", outer: "#120c09" },
        ground: { height: -0.8, color: "#9a836e", roughness: 0.8, reflect: 0.2, radius: 16 },
        lights: [
          {
            type: "spot",
            color: "#ffc98c",
            intensity: 2.8,
            angle: 48,
            softness: 0.1,
            gobo: "window",
            target: [0, -0.4, 0],
            position: {
              keys: [
                { at: 0, value: [-4.4, 3.4, 2.2] },
                { at: "100%", value: [-3, 4.6, 3.4], ease: "linear" },
              ],
            },
            beam: { strength: 0.32 },
          },
        ],
        nodes: [
          {
            id: "ball",
            type: "primitive",
            shape: "sphere",
            material: { preset: "velvet", color: "#7a1f2b" },
            scale: 0.62,
            position: [-0.75, -0.18, 0.1],
          },
          {
            id: "knot",
            type: "primitive",
            shape: "torusKnot",
            material: "gold",
            scale: 0.62,
            position: [0.75, 0, -0.1],
            rotation: {
              keys: [
                { at: 0, value: [0, 0, 0] },
                { at: "100%", value: [0, 70, 0], ease: "linear" },
              ],
            },
          },
        ],
      },
      camera: {
        distance: { radius: 1.5, fill: 0.86 },
        elevation: 13,
        azimuth: -6,
        moves: [{ rig: "pushIn", amount: 0.12 }],
      },
    },
    {
      id: "water",
      length: "2 bars",
      transitionIn: { type: "dissolve", length: "2b" },
      world: {
        lighting: { rig: "sunset", intensity: 0.45 },
        backdrop: { type: "gradient", inner: "#3a1230", outer: "#07050f" },
        ground: { height: -0.85, color: "#05070c", roughness: 0.1, ripple: 0.14, reflect: 1, radius: 14 },
        nodes: [
          {
            id: "sun",
            type: "primitive",
            shape: "torus",
            material: {
              preset: "neonEmissive",
              emissive: "#ff6a3c",
              emissiveIntensity: { base: 3, mod: { source: "bass", amount: 3 } },
            },
            scale: 1.05,
            position: [0, 0.35, -1.6],
            rotation: [90, 0, 0],
          },
          {
            id: "drop",
            type: "morph",
            shapes: ["sphere"],
            keys: [0],
            material: "liquidChrome",
            scale: 0.55,
            position: [0, 0.3, 0],
            surfaceNoise: { amount: 0.07, frequency: 1.4, speed: 0.5 },
          },
        ],
      },
      camera: {
        distance: { radius: 1.6, fill: 0.86 },
        elevation: 5,
        azimuth: -12,
        moves: [{ rig: "orbit", degrees: 24 }],
      },
      post: {
        rays: { intensity: 0.5, from: { node: "sun" } },
        streaks: { color: "#ff9a6a", intensity: 0.35 },
        grade: { contrast: 0.25, split: 0.5, shadows: "#2b1a66", highlights: "#ffb37a" },
      },
    },
    {
      id: "speed",
      length: "2 bars",
      transitionIn: { type: "zoomThrough", length: "1b" },
      world: {
        lighting: { rig: "overhead", intensity: 0.8 },
        backdrop: { type: "gradient", inner: "#1b2230" },
        ground: { height: -0.95, roughness: 0.22, reflect: 0.9 },
        lights: [{ type: "sun", position: [2.5, 5, 2.5], intensity: 1.2, shadow: { softness: 0.5 }, extent: 3 }],
        nodes: [
          {
            id: "pivot",
            type: "group",
            rotation: {
              keys: [
                { at: 0, value: [16, 0, 0] },
                { at: "50%", value: [16, 0, 720], ease: "smooth" },
                { at: "100%", value: [16, 0, 1080], ease: "smooth" },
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
            layout: { type: "ring", count: 14, radius: 1.15 },
          },
          { id: "core", type: "primitive", shape: "sphere", material: "holographic", scale: 0.52 },
        ],
      },
      camera: { distance: { radius: 1.5, fill: 0.86 }, elevation: 12 },
      post: { motionBlur: { shutter: 220, samples: 16 } },
    },
  ],
};
