import type { AudioAnalysis } from "../audio/analysis";
import type { FilmSpecInput } from "../engine/schema/film";
import analysis from "./showcase.analysis.json";

/**
 * M3 test film: sound. The musical grid comes from the track's own analysis, not from the config,
 * and the picture follows what is actually playing: bass drives size and surface, treble drives the
 * dust, onsets drive the light. `pnpm score` writes the audio.
 */
export const m3Sound: FilmSpecInput = {
  schemaVersion: "1",
  id: "m3-sound",
  seed: 21,
  look: "cyber",
  output: { fps: 60, aspects: ["16x9", "9x16", "1x1"] },
  audio: {
    quantize: "bar",
    music: {
      src: "engine-audio/showcase.wav",
      analysis: analysis as AudioAnalysis,
      fadeOut: "1b",
      license: "Original, synthesized by scripts/score.ts",
    },
    sfx: [{ src: "engine-audio/whoosh.wav", at: "@drop-1b", gainDb: -4 }],
  },
  markers: { drop: "bar 3" },
  timeline: [
    {
      id: "listen",
      length: "2 bars",
      transitionIn: { type: "dissolve", length: "1b" },
      world: {
        backdrop: { type: "gradient", inner: "#0a1a2c" },
        lighting: {
          rig: "stripRim",
          rotation: {
            keys: [
              { at: 0, value: -50 },
              { at: "100%", value: 20, ease: "smooth" },
            ],
          },
        },
        nodes: [
          {
            id: "dust",
            type: "particles",
            count: 26000,
            emitter: { shape: "shell", radius: 2.6 },
            size: 0.012,
            color: "palette.glow",
            colorB: "palette.primary",
            intensity: { base: 0.9, mod: { source: "level", amount: 3.4 } },
            drift: { amount: { base: 0.12, mod: { source: "mid", amount: 0.7 } }, frequency: 0.7 },
            swirl: 0.3,
            bokeh: 0.2,
          },
          {
            id: "core",
            type: "primitive",
            shape: "sphere",
            material: "liquidChrome",
            scale: { base: 0.62, mod: { source: "mid", amount: 0.34, decay: "1b" } },
            enter: { style: "scale", at: 0, length: "2b" },
          },
        ],
      },
      camera: {
        distance: { radius: 1.6, fill: 0.62 },
        moves: [
          { rig: "pushIn", amount: 0.22 },
          { rig: "orbit", degrees: 16 },
        ],
      },
      overlay: [
        {
          id: "a",
          kind: "text",
          role: "headline",
          content: "It listens.",
          anchor: "bottom",
          reveal: "maskedRise",
          at: "1b",
          out: "7b",
        },
      ],
    },
    {
      id: "drop",
      length: "4 bars",
      transitionIn: { type: "lightSweep", length: "1b" },
      world: {
        backdrop: { type: "grid", scroll: 1.1, glow: { base: 0.7, mod: { source: "bass", amount: 2.6 } } },
        lighting: {
          rig: "neonGels",
          intensity: { base: 0.85, mod: { source: "onset", amount: 0.7 } },
          rotation: {
            keys: [
              { at: 0, value: 0 },
              { at: "100%", value: 140, ease: "linear" },
            ],
          },
        },
        nodes: [
          {
            id: "core",
            type: "morph",
            shapes: ["sphere", "torusKnot", "icosahedron", "torus"],
            keys: [0, "4b", "8b", "12b"],
            morphLength: "1.5b",
            material: "chrome",
            position: [0, 0.2, 0],
            scale: { base: 0.92, mod: { source: "bass", amount: 0.24 } },
            rotation: {
              keys: [
                { at: 0, value: [10, 0, 0] },
                { at: "100%", value: [24, 260, 0], ease: "linear" },
              ],
            },
            surfaceNoise: { amount: { base: 0, mod: { source: "bass", amount: 0.05 } }, frequency: 2.2, speed: 0.5 },
          },
          {
            id: "sparks",
            type: "particles",
            count: 12000,
            emitter: { shape: "disc", radius: 3.6 },
            size: 0.014,
            color: "palette.accent",
            colorB: "palette.primary",
            intensity: { base: 0.4, mod: { source: "treble", amount: 4.6 } },
            drift: { amount: 0.3, frequency: 0.5 },
            swirl: 0.5,
            bokeh: 0.15,
          },
        ],
      },
      camera: {
        elevation: 12,
        distance: { radius: 1.6, fill: 0.7 },
        target: [0, 0.1, 0],
        moves: [
          { rig: "orbit", degrees: -34 },
          { rig: "impulse", on: "beat", scale: 0.02, roll: 0.5 },
        ],
      },
      post: {
        bloom: { intensity: { base: 0.8, mod: { source: "bass", amount: 0.7 } } },
        chromaticAberration: { mode: "motion", amount: 1 },
      },
      overlay: [
        {
          id: "b",
          kind: "text",
          role: "label",
          content: "TEMPO, BASS AND ATTACKS READ FROM THE TRACK",
          anchor: "bottom",
          reveal: "typewriter",
          at: "1b",
          out: "15b",
        },
      ],
    },
  ],
};
