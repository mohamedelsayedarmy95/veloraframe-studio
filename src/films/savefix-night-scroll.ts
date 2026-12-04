import type { FilmSpecInput } from "../engine/schema/film";

/**
 * SF-08: Midnight Reels Scroll & Focus Lock Recovery (Hybrid Night Flow Hook -> IronLink HDR 3D Stage).
 *
 * 120 BPM exact integer-beat grid (1 beat = 0.500s = 30f, 1 bar = 2.000s = 120f).
 * Total duration: 12 bars = 24.000s = 1440 frames @ 60 FPS.
 *
 *  1. night-scroll-hook    (3 bars |  0.00 ->  6.00s |   0..360f)  2 AM phone scroll hook (sf08_night_clean_60fps) + HUD Reticle
 *  2. burnout-focus-stage  (3 bars |  6.00 -> 12.00s | 360..720f)  GlitchSlice into Obsidian/Glass core: Burnout Risk + Focus Lock 80%
 *  3. sayno-coach-stage    (3 bars | 12.00 -> 18.00s | 720..1080f) Emerald cyber grid + Shield TorusKnot: Say-No Engine + Voice Guard
 *  4. sf08-emblem-cta      (3 bars | 18.00 -> 24.00s | 1080..1440f) 34k particle swarm coalescing into 3D LiquidChrome Emblem + Play CTA
 */
export const savefixNightScrollSpec: FilmSpecInput = {
  schemaVersion: "1",
  id: "savefix-night-scroll",
  seed: 808,
  look: "cyber",
  output: { fps: 60, aspects: ["9x16", "16x9"] },
  audio: { grid: { bpm: 120, offset: 0, beatsPerBar: 4 }, quantize: "beat" },
  palette: {
    base: "#030712",
    surface: "#0b1426",
    ink: "#f8fafc",
    primary: "#38bdf8",
    accent: "#a855f7",
    glow: "#00ffa3",
  },
  post: {
    toneMapping: "aces",
    bloom: { intensity: 1.25, threshold: 0.86, smoothing: 0.28, radius: 0.84 },
    vignette: { darkness: 0.58, offset: 0.26 },
    grain: 0.025,
  },
  timeline: [
    {
      id: "night-scroll-hook",
      length: "3 bars",
      transitionIn: { type: "cut", length: "1b" },
      world: {
        backdrop: { type: "void", color: "palette.base" },
        lighting: { rig: "stripRim", intensity: 1.0 },
        nodes: [],
      },
      camera: { lens: 50, distance: 5 },
      overlay: [
        {
          kind: "hud",
          preset: "reticle",
          anchor: "center",
          offset: [-0.22, 0.24],
          width: 0.26,
          color: "palette.primary",
          at: "0.2b",
        },
      ],
    },
    {
      id: "burnout-focus-stage",
      length: "3 bars",
      transitionIn: { type: "glitchSlice", length: "1b", color: "palette.primary" },
      world: {
        backdrop: { type: "gradient", inner: "#130f2b", outer: "palette.base" },
        lighting: {
          rig: "neonGels",
          intensity: 1.8,
          rotation: { keys: [{ at: 0, value: -28 }, { at: "100%", value: 42, ease: "smooth" }] },
        },
        nodes: [
          {
            id: "burnout-core",
            type: "morph",
            shapes: ["icosahedron", "roundedBox", "sphere"],
            keys: [0, "2.5b", "4.8b"],
            morphLength: "1.3b",
            ease: "appleHero",
            material: "iridescentGlass",
            position: [-0.26, -0.04, 0],
            enter: { style: "scale", at: 0, length: "1b", ease: "appleHero" },
            rotation: { keys: [{ at: 0, value: [10, -28, 0] }, { at: "100%", value: [26, 136, 12], ease: "smooth" }] },
          },
          {
            id: "night-embers",
            type: "particles",
            count: 32000,
            emitter: { shape: "disc", radius: 4.9 },
            size: 0.011,
            color: "palette.accent",
            colorB: "palette.primary",
            intensity: 2.25,
            swirl: 0.34,
            drift: { amount: 0.2, speed: 0.3 },
            bokeh: 0.3,
          },
        ],
      },
      camera: {
        lens: 70,
        distance: { radius: 1.18, fill: 0.5 },
        elevation: 8,
        moves: [{ rig: "orbit", degrees: 34, ease: "smooth" }],
      },
      post: {
        dof: { focus: "target", range: 1.8, bokeh: 1.6 },
      },
    },
    {
      id: "sayno-coach-stage",
      length: "3 bars",
      transitionIn: { type: "lightSweep", length: "1b", color: "palette.glow" },
      world: {
        backdrop: {
          type: "grid",
          line: "palette.glow",
          base: "palette.base",
          cell: 0.46,
          height: -1.35,
          glow: { base: 1.22, mod: { source: "beat", amount: 1.0 } },
          scroll: 1.2,
        },
        lighting: { rig: "neonGels", intensity: 1.4 },
        nodes: [
          {
            id: "shield-core",
            type: "primitive",
            shape: "torusKnot",
            dimensions: [1.05, 1.05, 1.05],
            material: "liquidChrome",
            position: [0, -0.1, 0],
            rotation: { keys: [{ at: 0, value: [12, 0, 0] }, { at: "100%", value: [40, 175, 0], ease: "linear" }] },
            scale: { base: 1, mod: { source: "beat", amount: 0.03 } },
          },
          {
            id: "shield-packets",
            type: "particles",
            count: 30000,
            emitter: { shape: "box", radius: 5, extent: [7, 1.8, 7] },
            size: 0.009,
            color: "palette.glow",
            colorB: "palette.primary",
            intensity: { base: 1.9, mod: { source: "beat", amount: 2.1 } },
            drift: { amount: 0.36, speed: 0.45 },
            bokeh: 0.22,
          },
        ],
      },
      camera: {
        lens: 42,
        distance: 4.8,
        elevation: 11,
        moves: [
          { rig: "truck", amount: 0.5, ease: "smooth" },
          { rig: "impulse", on: "downbeat", scale: 0.022, roll: 0.55 },
        ],
      },
      post: {
        dof: false,
        chromaticAberration: { mode: "motion", amount: 1.3 },
        bloom: { intensity: 1.32, threshold: 0.83 },
      },
    },
    {
      id: "sf08-emblem-cta",
      length: "3 bars",
      transitionIn: { type: "noiseDissolve", length: "1b", color: "palette.glow" },
      world: {
        backdrop: { type: "gradient", inner: "#071828", outer: "palette.base" },
        lighting: {
          rig: "neonGels",
          intensity: 1.65,
          rotation: { keys: [{ at: 0, value: -42 }, { at: "100%", value: 42, ease: "smooth" }] },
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
            enter: { style: "scale", at: "0.6b", length: "1.4b", ease: "appleHero" },
            rotation: { keys: [{ at: 0, value: [4, -22, 0] }, { at: "100%", value: [8, 20, 0], ease: "smooth" }] },
          },
          {
            id: "emblem-ring",
            type: "particles",
            count: 24000,
            emitter: { shape: "disc", radius: 2.6 },
            position: [0, 0.72, -0.15],
            rotation: [74, 0, -12],
            size: 0.0085,
            color: "palette.glow",
            colorB: "palette.primary",
            intensity: { base: 2.2, mod: { source: "beat", amount: 1.4 } },
            swirl: 0.55,
            drift: { amount: 0.08, frequency: 0.8, speed: 0.35 },
            bokeh: 0.25,
          },
          {
            id: "celebration-swarm",
            type: "particles",
            count: 34000,
            emitter: { shape: "shell", radius: 6.5 },
            size: 0.01,
            color: "palette.primary",
            colorB: "palette.glow",
            intensity: 2.25,
            swirl: 0.35,
            drift: { amount: 0.2, frequency: 0.65, speed: 0.25 },
            form: {
              target: { node: "emblem-mark" },
              progress: { keys: [{ at: 0, value: 0 }, { at: "2.6b", value: 1, ease: "smooth" }] },
              stagger: 0.52,
              jitter: 0.008,
            },
            opacity: { keys: [{ at: "2.4b", value: 1 }, { at: "4.5b", value: 0.36, ease: "smooth" }] },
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
