import type { FilmSpecInput } from "../engine/schema/film";

/**
 * SF-07: Cafe Receipt Time-Cost Shock (Hybrid Google Flow Daylight Hook -> IronLink HDR 3D Stage).
 *
 * 120 BPM exact integer-beat grid (1 beat = 0.500s = 30f, 1 bar = 2.000s = 120f).
 * Total duration: 12 bars = 24.000s = 1440 frames @ 60 FPS.
 *
 *  1. cafe-human-hook    (3 bars |  0.00 ->  6.00s |   0..360f)  Real human shock (sf07_cafe_60fps) + Tactical Reticle
 *  2. timecost-xray      (3 bars |  6.00 -> 12.00s | 360..720f)  GlitchSlice into LiquidChrome core: Time Cost & Cashflow Forecast
 *  3. voice-focus-grid   (3 bars | 12.00 -> 18.00s | 720..1080f) Beat-pulsing cyber grid + Iridescent orb: 1s Voice Log & Focus Lock 80%
 *  4. sf07-emblem-cta    (3 bars | 18.00 -> 24.00s | 1080..1440f) 34k particle swarm coalescing into 3D LiquidChrome Emblem + Play CTA
 */
export const savefixCafeShockSpec: FilmSpecInput = {
  schemaVersion: "1",
  id: "savefix-cafe-shock",
  seed: 707,
  look: "cyber",
  output: { fps: 60, aspects: ["9x16", "16x9"] },
  audio: { grid: { bpm: 120, offset: 0, beatsPerBar: 4 }, quantize: "beat" },
  palette: {
    base: "#030712",
    surface: "#0d1829",
    ink: "#f8fafc",
    primary: "#00f2fe",
    accent: "#fbbf24",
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
      id: "cafe-human-hook",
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
          offset: [-0.14, 0.22],
          width: 0.28,
          color: "palette.accent",
          at: "0.2b",
        },
      ],
    },
    {
      id: "timecost-xray",
      length: "3 bars",
      transitionIn: { type: "glitchSlice", length: "1b", color: "palette.accent" },
      world: {
        backdrop: { type: "gradient", inner: "#141024", outer: "palette.base" },
        lighting: {
          rig: "neonGels",
          intensity: 1.85,
          rotation: { keys: [{ at: 0, value: -30 }, { at: "100%", value: 40, ease: "smooth" }] },
        },
        nodes: [
          {
            id: "timecost-core",
            type: "morph",
            shapes: ["torusKnot", "icosahedron", "sphere"],
            keys: [0, "2.5b", "4.8b"],
            morphLength: "1.3b",
            ease: "appleHero",
            material: "liquidChrome",
            position: [-0.28, -0.05, 0],
            enter: { style: "scale", at: 0, length: "1b", ease: "appleHero" },
            rotation: { keys: [{ at: 0, value: [12, -25, 0] }, { at: "100%", value: [28, 130, 10], ease: "smooth" }] },
          },
          {
            id: "gold-dust",
            type: "particles",
            count: 34000,
            emitter: { shape: "disc", radius: 4.8 },
            size: 0.011,
            color: "palette.accent",
            colorB: "palette.primary",
            intensity: 2.3,
            swirl: 0.36,
            drift: { amount: 0.22, speed: 0.32 },
            bokeh: 0.28,
          },
        ],
      },
      camera: {
        lens: 72,
        distance: { radius: 1.15, fill: 0.5 },
        elevation: 8,
        moves: [{ rig: "orbit", degrees: 35, ease: "smooth" }],
      },
      post: {
        dof: { focus: "target", range: 1.8, bokeh: 1.6 },
      },
    },
    {
      id: "voice-focus-grid",
      length: "3 bars",
      transitionIn: { type: "lightSweep", length: "1b", color: "palette.glow" },
      world: {
        backdrop: {
          type: "grid",
          line: "palette.glow",
          base: "palette.base",
          cell: 0.45,
          height: -1.35,
          glow: { base: 1.25, mod: { source: "beat", amount: 1.0 } },
          scroll: 1.25,
        },
        lighting: { rig: "neonGels", intensity: 1.35 },
        nodes: [
          {
            id: "focus-orb",
            type: "primitive",
            shape: "sphere",
            dimensions: [1.16, 1.16, 1.16],
            material: "iridescentGlass",
            position: [0, -0.1, 0],
            rotation: { keys: [{ at: 0, value: [0, 0, 0] }, { at: "100%", value: [35, 190, 0], ease: "linear" }] },
            scale: { base: 1, mod: { source: "beat", amount: 0.03 } },
          },
          {
            id: "focus-packets",
            type: "particles",
            count: 30000,
            emitter: { shape: "box", radius: 5, extent: [7, 1.8, 7] },
            size: 0.009,
            color: "palette.glow",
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
          { rig: "truck", amount: 0.52, ease: "smooth" },
          { rig: "impulse", on: "downbeat", scale: 0.022, roll: 0.6 },
        ],
      },
      post: {
        dof: false,
        chromaticAberration: { mode: "motion", amount: 1.35 },
        bloom: { intensity: 1.35, threshold: 0.82 },
      },
    },
    {
      id: "sf07-emblem-cta",
      length: "3 bars",
      transitionIn: { type: "noiseDissolve", length: "1b", color: "palette.glow" },
      world: {
        backdrop: { type: "gradient", inner: "#071722", outer: "palette.base" },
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
            colorB: "palette.accent",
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
