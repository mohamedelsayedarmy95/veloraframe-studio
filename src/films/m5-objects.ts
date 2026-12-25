import type { AudioAnalysis } from "../audio/analysis";
import type { FilmSpecInput } from "../engine/schema/film";
import analysis from "./showcase.analysis.json";

/** Fixture for every kind of 3D content: lettering, pictures with depth, footage, copies and models. */
export const m5Objects: FilmSpecInput = {
  schemaVersion: "1",
  id: "m5-objects",
  seed: 1505,
  look: "keynote",
  output: { fps: 60, aspects: ["16x9", "9x16"] },
  audio: {
    music: { src: "engine-audio/showcase.wav", analysis: analysis as AudioAnalysis, at: 0, trim: 4, fadeIn: 0.05 },
    quantize: "beat",
  },
  timeline: [
    {
      id: "letters",
      length: "2 bars",
      world: {
        lighting: {
          rig: "stripRim",
          intensity: 1.1,
          rotation: {
            keys: [
              { at: 0, value: -50 },
              { at: "100%", value: 60, ease: "linear" },
            ],
          },
        },
        backdrop: { type: "gradient", inner: "#16182c" },
        nodes: [
          {
            id: "latin",
            type: "text3d",
            content: "ENGINE",
            size: 1,
            position: [0, 0.62, 0],
            material: "chrome",
            animate: { split: "letter", style: "rise", stagger: 0.06 },
          },
          {
            id: "arabic",
            type: "text3d",
            content: "حركة مجسّمة",
            size: 0.86,
            position: [0, -0.55, 0],
            material: { preset: "ceramic", color: "palette.primary" },
            animate: { split: "word", style: "flip", at: "1b", stagger: 0.18 },
          },
        ],
      },
      camera: { distance: { radius: 1.5, fill: 0.86 }, elevation: 4, moves: [{ rig: "orbit", degrees: 26 }] },
    },
    {
      id: "pictures",
      length: "2 bars",
      adapt: {
        "9x16": {
          camera: { distance: 6.4 },
          nodes: { ridge: { position: [0, 0.75, 0] }, loop: { position: [0.1, -0.85, 0.75], width: 1.9 } },
        },
      },
      world: {
        lighting: { rig: "studioSoftbox" },
        backdrop: { type: "gradient", inner: "#1c1430" },
        nodes: [
          {
            id: "ridge",
            type: "image",
            src: "engine-media/ridge.png",
            depthMap: "engine-media/ridge-depth.png",
            relief: 1.1,
            width: 2.9,
            radius: 0.05,
            thickness: 0.05,
            position: [-0.7, 0.05, 0],
            rotation: [0, 12, 0],
          },
          {
            id: "loop",
            type: "video",
            src: "engine-media/loop.mp4",
            loop: 4,
            width: 1.7,
            radius: 0.08,
            thickness: 0.05,
            curve: 26,
            edge: "brushedMetal",
            position: [1.3, -0.35, 0.75],
            rotation: [0, -20, 0],
            enter: { style: "rise", at: "1b" },
          },
        ],
      },
      camera: {
        distance: { radius: 1.4, fill: 0.86 },
        elevation: 2,
        azimuth: 16,
        moves: [{ rig: "orbit", degrees: -34 }],
      },
      post: { dof: { range: 2.4, bokeh: 1.4 } },
    },
    {
      id: "copies",
      length: "2 bars",
      world: {
        lighting: { rig: "neonGels" },
        backdrop: { type: "gradient", inner: "#0b1a2c" },
        nodes: [
          {
            id: "floor",
            type: "cloner",
            source: { shape: "roundedBox", dimensions: [0.72, 0.4, 0.72] },
            pivot: "bottom",
            cloneScale: 0.2,
            position: [0, -0.7, 0],
            layout: { type: "grid", count: [23, 1, 23], gap: [0.24, 1, 0.24] },
            material: "obsidian",
            color: "palette.primary",
            colorB: "palette.accent",
            effectors: [
              { field: { type: "progress", order: "center", spread: 1.1 }, scale: -1 },
              { field: { type: "spectrum", along: "radius" }, scale: [0, 5, 0], glow: 0.35 },
              { field: { type: "pulse", on: "beat", speed: 3.2, width: 0.3 }, move: [0, 0.16, 0], glow: 1.4 },
            ],
          },
        ],
      },
      camera: {
        distance: { radius: 1.8, fill: 0.9 },
        target: [0, -0.35, 0],
        elevation: 26,
        moves: [{ rig: "orbit", degrees: 50 }],
      },
    },
    {
      id: "model",
      length: "2 bars",
      world: {
        lighting: { rig: "stripRim" },
        backdrop: { type: "gradient", inner: "#1d1a14" },
        nodes: [
          {
            id: "pivot",
            type: "group",
            rotation: {
              keys: [
                { at: 0, value: [12, -40, 0] },
                { at: "100%", value: [-8, 38, 0] },
              ],
            },
          },
          {
            id: "rotor",
            type: "model",
            src: "engine-media/rotor.glb",
            scale: 1.9,
            parent: "pivot",
            animation: { speed: 1.4 },
          },
          {
            id: "halo",
            type: "cloner",
            parent: "pivot",
            source: { shape: "capsule" },
            cloneScale: 0.075,
            material: "chrome",
            tint: "palette.primary",
            layout: { type: "ring", count: 60, radius: 1.32 },
            effectors: [
              {
                field: { type: "wave", along: "x", wavelength: 1.4, speed: 0.6 },
                scale: [0, 0.7, 0],
                move: [0, 0.05, 0],
              },
            ],
          },
        ],
      },
      camera: { distance: { radius: 1.45, fill: 0.92 } },
    },
  ],
};
