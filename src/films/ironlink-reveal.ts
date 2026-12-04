import type { FilmSpecInput } from "../engine/schema/film";

/**
 * IronLink Official Cinematic Launch & Product Reveal Film.
 *
 * Designed for 4K / 60fps across:
 * - 9:16 (Instagram Reels / TikTok / YouTube Shorts)
 * - 16:9 (YouTube / Landscape Web Landing)
 * - 1:1 (Social Feed Posts)
 *
 * 128 BPM Cyber Security beat grid.
 *
 *  hook-breach     (2 bars)  The surveillance crisis: ambient red/cyan void, warning HUD.
 *  e2ee-shield     (3 bars)  The Signal Double Ratchet: morphing liquid chrome 3D core, 40k particles.
 *  speed-matrix    (3 bars)  Real-time low-latency telemetry, beat-pulsing cyber grid, telemetry HUD.
 *  sovereignty-cta (3 bars)  The brand mark assembly, final call-to-action & product availability.
 */
export const ironlinkReveal: FilmSpecInput = {
  schemaVersion: "1",
  id: "ironlink-reveal",
  seed: 42,
  look: "cyber",
  output: { fps: 60, aspects: ["16x9", "9x16", "1x1"] },
  audio: { grid: { bpm: 128, offset: 0, beatsPerBar: 4 }, quantize: "beat" },
  palette: {
    base: "#030712",
    surface: "#0f172a",
    ink: "#f8fafc",
    primary: "#00f2fe",
    accent: "#00ffa3",
    glow: "#38bdf8",
  },
  post: {
    toneMapping: "aces",
    bloom: { intensity: 1.25, threshold: 0.88, smoothing: 0.28, radius: 0.85 },
    vignette: { darkness: 0.65, offset: 0.25 },
    grain: 0.03,
  },
  data: {
    latency: [28, 22, 19, 16, 14, 11, 9],
    keyStrength: [256, 512, 1024, 2048, 4096],
  },
  markers: {
    threat: "bar 1",
    shieldLock: "bar 3",
    ratchetSync: "bar 6",
    ctaDrop: "bar 9",
  },
  timeline: [
    {
      id: "hook-breach",
      length: "2 bars",
      transitionIn: { type: "dissolve", length: "1b" },
      world: {
        backdrop: { type: "void", color: "palette.base" },
        lighting: {
          rig: "stripRim",
          rotation: { keys: [{ at: 0, value: -40 }, { at: "100%", value: 25, ease: "smooth" }] },
        },
        nodes: [
          {
            id: "threat-dust",
            type: "particles",
            count: 24000,
            emitter: { shape: "sphere", radius: 6 },
            size: 0.009,
            color: "palette.glow",
            colorB: "palette.primary",
            intensity: 1.8,
            drift: { amount: 0.35, speed: 0.25 },
            bokeh: 0.35,
          },
        ],
      },
      camera: {
        lens: 50,
        distance: { radius: 1.2, fill: 0.48 },
        elevation: 6,
        moves: [{ rig: "pushIn", amount: 0.25 }],
      },
      overlay: [
        {
          kind: "text",
          role: "label",
          content: "ZERO TRUST ARCHITECTURE",
          anchor: "topLeft",
          width: 0.7,
          at: "0.25b",
        },
        {
          kind: "text",
          role: "display",
          content: "Your privacy is non-negotiable.",
          emphasis: ["non-negotiable."],
          anchor: "center",
          reveal: "scramble",
          at: "0.75b",
          width: 0.88,
        },
      ],
    },
    {
      id: "e2ee-shield",
      length: "3 bars",
      transitionIn: { type: "glitchSlice", length: "1b", color: "palette.primary" },
      world: {
        backdrop: { type: "void", color: "palette.base" },
        lighting: {
          rig: "neonGels",
          rotation: { keys: [{ at: 0, value: -20 }, { at: "100%", value: 40, ease: "smooth" }] },
        },
        nodes: [
          {
            id: "shield-core",
            type: "morph",
            shapes: ["torusKnot", "icosahedron", "sphere"],
            keys: [0, "5b", "7b"],
            morphLength: "1.2b",
            ease: "appleHero",
            material: "liquidChrome",
            enter: { style: "scale", at: 0, length: "1.5b", ease: "appleHero" },
            rotation: { keys: [{ at: 0, value: [15, -25, 0] }, { at: "100%", value: [25, 140, 10], ease: "smooth" }] },
          },
          {
            id: "quantum-halo",
            type: "particles",
            count: 36000,
            emitter: { shape: "disc", radius: 4.8 },
            size: 0.011,
            color: "palette.primary",
            colorB: "palette.accent",
            intensity: 2.4,
            swirl: 0.35,
            drift: { amount: 0.22, speed: 0.3 },
            bokeh: 0.28,
          },
        ],
      },
      camera: {
        lens: 75,
        distance: { radius: 1.1, fill: 0.55 },
        elevation: 8,
        moves: [{ rig: "orbit", degrees: 35, ease: "smooth" }],
      },
      overlay: [
        {
          kind: "text",
          role: "label",
          content: "SIGNAL DOUBLE RATCHET + POST-QUANTUM",
          anchor: "topLeft",
          width: 0.8,
          at: "0.5b",
        },
        {
          kind: "text",
          role: "headline",
          content: "End-to-End Encrypted. Always.",
          emphasis: ["Encrypted."],
          anchor: "bottom",
          reveal: "maskedRise",
          at: "1b",
          width: 0.85,
        },
        {
          kind: "counter",
          from: 256,
          to: 4096,
          prefix: "KEY: ",
          suffix: "-BIT",
          anchor: "topRight",
          width: 0.35,
          at: "1.2b",
          length: "2b",
          role: "label",
        },
      ],
    },
    {
      id: "speed-matrix",
      length: "3 bars",
      transitionIn: { type: "lightSweep", length: "1b", color: "palette.accent" },
      world: {
        backdrop: {
          type: "grid",
          cell: 0.45,
          height: -1.4,
          glow: { base: 1.2, mod: { source: "beat", amount: 0.9 } },
          scroll: 1.2,
        },
        nodes: [
          {
            id: "pulse-orb",
            type: "primitive",
            shape: "sphere",
            dimensions: [1.2, 1.2, 1.2],
            material: "iridescentGlass",
            position: [0, 0, 0],
            rotation: { keys: [{ at: 0, value: [0, 0, 0] }, { at: "100%", value: [30, 180, 0] }] },
          },
          {
            id: "data-packets",
            type: "particles",
            count: 30000,
            emitter: { shape: "box", radius: 5, extent: [7, 1.8, 7] },
            size: 0.009,
            color: "palette.accent",
            colorB: "palette.primary",
            intensity: { base: 1.8, mod: { source: "beat", amount: 2.2 } },
            drift: { amount: 0.4, speed: 0.5 },
            bokeh: 0.2,
          },
        ],
      },
      camera: {
        lens: 40,
        distance: 4.8,
        elevation: 12,
        moves: [
          { rig: "truck", amount: 0.5 },
          { rig: "impulse", on: "downbeat", scale: 0.02 },
        ],
      },
      overlay: [
        {
          kind: "text",
          role: "label",
          content: "SUB-MILLISECOND WEBSOCKET ENGINE",
          anchor: "topLeft",
          width: 0.75,
          at: "0.25b",
        },
        {
          kind: "text",
          role: "headline",
          content: "Instantaneous Delivery. Zero Compromise.",
          emphasis: ["Instantaneous", "Zero Compromise."],
          anchor: "bottom",
          reveal: "maskedRise",
          at: "0.8b",
          width: 0.9,
        },
        {
          kind: "hud",
          preset: "telemetry",
          anchor: "topRight",
          width: 0.45,
          at: "0.5b",
          rows: [
            { label: "PROTOCOL", value: "SIGNAL E2EE" },
            { label: "DELIVERY LATENCY", value: 11, suffix: " ms" },
            { label: "METADATA STORED", value: "0 BYTES" },
            { label: "VERIFICATION", value: "SELF-SOVEREIGN" },
          ],
        },
      ],
    },
    {
      id: "sovereignty-cta",
      length: "3 bars",
      transitionIn: { type: "noiseDissolve", length: "1.2b" },
      world: {
        backdrop: { type: "void", color: "palette.base" },
        lighting: {
          rig: "stripRim",
          rotation: { keys: [{ at: 0, value: -50 }, { at: "100%", value: 45, ease: "smooth" }] },
        },
        nodes: [
          {
            id: "mark-emblem",
            type: "primitive",
            shape: "roundedBox",
            dimensions: [1.8, 1.8, 0.4],
            material: "brushedMetal",
            enter: { style: "rise", at: 0, length: "1.8b", ease: "appleHero" },
            rotation: { keys: [{ at: 0, value: [0, -35, 0] }, { at: "100%", value: [10, 25, 0], ease: "smooth" }] },
          },
          {
            id: "sovereign-ring",
            type: "primitive",
            shape: "torus",
            dimensions: [2.6, 2.6, 0.15],
            material: "neonEmissive",
            rotation: { keys: [{ at: 0, value: [90, 0, 0] }, { at: "100%", value: [90, 360, 0], ease: "smooth" }] },
          },
          {
            id: "celebration-dust",
            type: "particles",
            count: 32000,
            emitter: { shape: "sphere", radius: 7 },
            size: 0.01,
            color: "palette.primary",
            colorB: "palette.glow",
            intensity: 2.2,
            drift: { amount: 0.25, speed: 0.2 },
            bokeh: 0.3,
          },
        ],
      },
      camera: {
        lens: 85,
        distance: { radius: 1.15, fill: 0.58 },
        elevation: 6,
        moves: [{ rig: "pushIn", amount: 0.15 }],
      },
      overlay: [
        {
          kind: "text",
          role: "label",
          content: "SECURE MESSAGING REDEFINED",
          anchor: "topLeft",
          width: 0.6,
          at: "0.2b",
        },
        {
          kind: "text",
          role: "display",
          content: "IronLink.",
          emphasis: ["IronLink."],
          anchor: "center",
          offset: [0, -0.06],
          reveal: "maskedRise",
          at: "0.6b",
          width: 0.85,
        },
        {
          kind: "text",
          role: "headline",
          content: "Reclaim Your Digital Sovereignty.",
          emphasis: ["Digital Sovereignty."],
          anchor: "center",
          offset: [0, 0.12],
          reveal: "maskedRise",
          at: "1.2b",
          width: 0.85,
        },
        {
          kind: "text",
          role: "body",
          content: "Open Source • Signal Protocol • Zero Knowledge",
          anchor: "bottom",
          reveal: "fade",
          at: "1.8b",
          width: 0.8,
        },
      ],
    },
  ],
};
