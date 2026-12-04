import type { FilmSpecInput } from "../engine/schema/film";

/**
 * SaveFix Neural Sync — Cinematic Product Reveal (IronLink-Tier 60 FPS 3D Stage).
 *
 * 120 BPM exact integer-beat grid (1 beat = 0.500s = 30f, 1 bar = 2.000s = 120f).
 * Total duration: 18 bars = 36.000s = 2160 frames @ 60 FPS.
 *
 * Scenes aligned strictly to the ElevenLabs v4 (Ashraf) master audio:
 *  1. hook-burnout   (2.5 bars | 0.00 ->  5.00s |    0..300f)   LiquidChrome core + Burnout anomaly radar
 *  2. neural-sync    (4.0 bars | 5.00 -> 13.00s |  300..780f)   NeonGels + 38k halo: Bank SMS + Health + Donut
 *  3. forensic-grid  (3.5 bars | 13.00 -> 20.00s | 780..1200f)  Beat-pulsing cyber grid + Iridescent orb: Insights & Budget
 *  4. coach-shield   (4.0 bars | 20.00 -> 28.00s | 1200..1680f) Deep obsidian glass morph: Holistic Coach & Say-No Engine
 *  5. emblem-cta     (4.0 bars | 28.00 -> 36.00s | 1680..2160f) 40k particle swarm coalescing into 3D brushed-metal emblem + CTA
 */
export const savefixNeuralSyncSpec: FilmSpecInput = {
  schemaVersion: "1",
  id: "savefix-neural-sync",
  seed: 2026,
  look: "cyber",
  output: { fps: 60, aspects: ["9x16", "16x9"] },
  audio: { grid: { bpm: 120, offset: 0, beatsPerBar: 4 }, quantize: "beat" },
  palette: {
    base: "#030712",
    surface: "#0d1829",
    ink: "#f8fafc",
    primary: "#00f2fe",
    accent: "#00ffa3",
    glow: "#38bdf8",
  },
  post: {
    toneMapping: "aces",
    bloom: { intensity: 1.28, threshold: 0.86, smoothing: 0.28, radius: 0.85 },
    vignette: { darkness: 0.62, offset: 0.25 },
    grain: 0.03,
  },
  markers: {
    syncCut: "bar 3.5",
    gridDrop: "bar 7.5",
    coachDrop: "bar 11",
    finaleDrop: "bar 15",
  },
  timeline: [
    {
      id: "hook-burnout",
      length: "2.5 bars",
      transitionIn: { type: "dissolve", length: "0.5b" },
      world: {
        backdrop: { type: "void", color: "palette.base" },
        lighting: {
          rig: "stripRim",
          rotation: { keys: [{ at: 0, value: -45 }, { at: "100%", value: 35, ease: "smooth" }] },
        },
        nodes: [
          {
            id: "chaos-dust",
            type: "particles",
            count: 32000,
            emitter: { shape: "sphere", radius: 6.2 },
            size: 0.01,
            color: "palette.primary",
            colorB: "#fb7185",
            intensity: 2.1,
            swirl: 0.28,
            drift: { amount: 0.34, frequency: 0.65, speed: 0.35 },
            bokeh: 0.35,
          },
          {
            id: "burnout-core",
            type: "morph",
            shapes: ["torusKnot", "icosahedron"],
            keys: [0, "2.2b"],
            morphLength: "1.6b",
            ease: "appleHero",
            material: "liquidChrome",
            position: [-0.25, 0.1, 0],
            enter: { style: "scale", at: 0, length: "1.2b", ease: "appleHero" },
            rotation: { keys: [{ at: 0, value: [12, -30, 0] }, { at: "100%", value: [28, 95, 12], ease: "smooth" }] },
            surfaceNoise: {
              amount: { keys: [{ at: 0, value: 0.035 }, { at: "50%", value: 0.07 }, { at: "100%", value: 0.02 }] },
              frequency: 1.9,
              speed: 0.55,
            },
          },
        ],
      },
      camera: {
        lens: 62,
        distance: { radius: 1.25, fill: 0.46 },
        elevation: 6,
        moves: [
          { rig: "pushIn", amount: 0.22, ease: "smooth" },
          { rig: "impulse", on: "beat", scale: 0.015, roll: 0.4 },
        ],
      },
      post: {
        dof: { focus: "target", range: 1.6, bokeh: 2.2 },
        chromaticAberration: { mode: "motion", amount: 1.25 },
      },
      overlay: [
        {
          kind: "hud",
          preset: "reticle",
          anchor: "center",
          offset: [0, -0.04],
          width: 0.42,
          color: "palette.primary",
          at: "0.2b",
        },
      ],
    },
    {
      id: "neural-sync",
      length: "4 bars",
      transitionIn: { type: "glitchSlice", length: "1b", color: "palette.primary" },
      world: {
        backdrop: { type: "gradient", inner: "#091b2e", outer: "palette.base" },
        lighting: {
          rig: "neonGels",
          intensity: 1.4,
          rotation: { keys: [{ at: 0, value: -25 }, { at: "100%", value: 45, ease: "smooth" }] },
        },
        nodes: [
          {
            id: "sync-core",
            type: "morph",
            shapes: ["icosahedron", "torusKnot", "sphere"],
            keys: [0, "3b", "5.5b"],
            morphLength: "1.4b",
            ease: "appleHero",
            material: "liquidChrome",
            enter: { style: "scale", at: 0, length: "1.2b", ease: "appleHero" },
            rotation: { keys: [{ at: 0, value: [15, -20, 0] }, { at: "100%", value: [25, 145, 10], ease: "smooth" }] },
          },
          {
            id: "sync-halo",
            type: "particles",
            count: 38000,
            emitter: { shape: "disc", radius: 4.9 },
            size: 0.011,
            color: "palette.primary",
            colorB: "palette.accent",
            intensity: 2.4,
            swirl: 0.36,
            drift: { amount: 0.22, speed: 0.32 },
            bokeh: 0.28,
          },
        ],
      },
      camera: {
        lens: 74,
        distance: { radius: 1.15, fill: 0.52 },
        elevation: 8,
        moves: [{ rig: "orbit", degrees: 38, ease: "smooth" }],
      },
      post: {
        dof: { focus: "target", range: 1.8, bokeh: 1.6 },
      },
    },
    {
      id: "forensic-grid",
      length: "3.5 bars",
      transitionIn: { type: "lightSweep", length: "1b", color: "palette.accent" },
      world: {
        backdrop: {
          type: "grid",
          line: "palette.primary",
          base: "palette.base",
          cell: 0.45,
          height: -1.35,
          glow: { base: 1.25, mod: { source: "beat", amount: 1.0 } },
          scroll: 1.25,
        },
        lighting: { rig: "neonGels", intensity: 1.35 },
        nodes: [
          {
            id: "budget-orb",
            type: "primitive",
            shape: "sphere",
            dimensions: [1.18, 1.18, 1.18],
            material: "iridescentGlass",
            position: [0, -0.1, 0],
            rotation: { keys: [{ at: 0, value: [0, 0, 0] }, { at: "100%", value: [35, 195, 0], ease: "linear" }] },
            scale: { base: 1, mod: { source: "beat", amount: 0.03 } },
          },
          {
            id: "data-packets",
            type: "particles",
            count: 32000,
            emitter: { shape: "box", radius: 5, extent: [7, 1.8, 7] },
            size: 0.009,
            color: "palette.accent",
            colorB: "palette.primary",
            intensity: { base: 1.85, mod: { source: "beat", amount: 2.2 } },
            drift: { amount: 0.38, speed: 0.48 },
            bokeh: 0.2,
          },
        ],
      },
      camera: {
        lens: 40,
        distance: 4.8,
        elevation: 11,
        moves: [
          { rig: "truck", amount: 0.55, ease: "smooth" },
          { rig: "impulse", on: "downbeat", scale: 0.022, roll: 0.6 },
        ],
      },
      post: {
        dof: false,
        chromaticAberration: { mode: "motion", amount: 1.4 },
        bloom: { intensity: 1.38, threshold: 0.82 },
      },
    },
    {
      id: "coach-shield",
      length: "4 bars",
      transitionIn: { type: "glitchSlice", length: "1b", color: "palette.accent" },
      world: {
        backdrop: { type: "gradient", inner: "#041c18", outer: "palette.base" },
        lighting: {
          rig: "neonGels",
          intensity: 1.5,
          rotation: { keys: [{ at: 0, value: 30 }, { at: "100%", value: -42, ease: "smooth" }] },
        },
        nodes: [
          {
            id: "shield-core",
            type: "morph",
            shapes: ["roundedBox", "sphere", "torus"],
            keys: [0, "2.8b", "5.5b"],
            morphLength: "1.4b",
            ease: "spatialElastic",
            material: "iridescentGlass",
            rotation: { keys: [{ at: 0, value: [18, 0, 0] }, { at: "100%", value: [32, 165, 12], ease: "smooth" }] },
            scale: { base: 1, mod: { source: "beat", amount: 0.028 } },
          },
          {
            id: "coach-dust",
            type: "particles",
            count: 34000,
            emitter: { shape: "sphere", radius: 5.5 },
            size: 0.01,
            color: "palette.accent",
            colorB: "#fbbf24",
            intensity: 2.0,
            swirl: 0.28,
            drift: { amount: 0.28, speed: 0.3 },
            bokeh: 0.26,
          },
        ],
      },
      camera: {
        lens: 66,
        distance: { radius: 1.15, fill: 0.48 },
        elevation: 7,
        moves: [
          { rig: "orbit", degrees: -32, ease: "smooth" },
          { rig: "pushIn", amount: 0.14, ease: "smooth" },
        ],
      },
      post: {
        dof: { focus: "target", range: 1.8, bokeh: 1.7 },
        bloom: { intensity: 1.32 },
      },
    },
    {
      id: "emblem-cta",
      length: "4 bars",
      transitionIn: { type: "noiseDissolve", length: "1.2b", color: "palette.accent" },
      world: {
        backdrop: { type: "gradient", inner: "#071722", outer: "palette.base" },
        lighting: {
          rig: "neonGels",
          intensity: 1.65,
          rotation: { keys: [{ at: 0, value: -45 }, { at: "100%", value: 45, ease: "smooth" }] },
        },
        nodes: [
          {
            id: "emblem-mark",
            type: "logo",
            src: "savefix/logo/savefix-mark.svg",
            depth: 0.14,
            bevel: 0.015,
            scale: 1.32,
            position: [0, 0.72, 0.08],
            material: "liquidChrome",
            enter: { style: "scale", at: "0.8b", length: "1.8b", ease: "appleHero" },
            rotation: { keys: [{ at: 0, value: [4, -24, 0] }, { at: "100%", value: [8, 20, 0], ease: "smooth" }] },
          },
          {
            id: "emblem-ring",
            type: "particles",
            count: 24000,
            emitter: { shape: "disc", radius: 2.6 },
            position: [0, 0.72, -0.15],
            rotation: [74, 0, -12],
            size: 0.0085,
            color: "palette.accent",
            colorB: "palette.primary",
            intensity: { base: 2.2, mod: { source: "beat", amount: 1.4 } },
            swirl: 0.55,
            drift: { amount: 0.08, frequency: 0.8, speed: 0.35 },
            bokeh: 0.25,
          },
          {
            id: "celebration-swarm",
            type: "particles",
            count: 38000,
            emitter: { shape: "shell", radius: 6.5 },
            size: 0.01,
            color: "palette.primary",
            colorB: "palette.accent",
            intensity: 2.3,
            swirl: 0.35,
            drift: { amount: 0.2, frequency: 0.65, speed: 0.25 },
            form: {
              target: { node: "emblem-mark" },
              progress: { keys: [{ at: 0, value: 0 }, { at: "3.2b", value: 1, ease: "smooth" }] },
              stagger: 0.52,
              jitter: 0.008,
            },
            opacity: { keys: [{ at: "3b", value: 1 }, { at: "5.2b", value: 0.36, ease: "smooth" }] },
            bokeh: 0.3,
          },
        ],
      },
      camera: {
        lens: 78,
        target: [0, 0.15, 0],
        distance: { radius: 1.35, fill: 0.48 },
        elevation: 6,
        moves: [{ rig: "pushIn", amount: 0.14, ease: "smooth" }],
      },
      post: {
        dof: { focus: "target", range: 1.5, bokeh: 1.8 },
        chromaticAberration: false,
      },
    },
  ],
};
