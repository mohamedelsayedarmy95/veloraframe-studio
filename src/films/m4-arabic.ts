import type { AudioAnalysis } from "../audio/analysis";
import type { FilmSpecInput } from "../engine/schema/film";
import analysis from "./showcase.analysis.json";
import voice from "./m4-arabic.voice.json";

/**
 * M4 test film: Arabic. Every word reveal, mixed Arabic and Latin lines, Arabic digits, and captions
 * that follow an offline voice word by word. `pnpm voice src/films/voice/m4-arabic.lines.json`
 * writes the voice and its timings.
 */
export const m4Arabic: FilmSpecInput = {
  schemaVersion: "1",
  id: "m4-arabic",
  seed: 5,
  look: "keynote",
  output: { fps: 60, aspects: ["16x9", "9x16", "1x1"] },
  audio: {
    quantize: "bar",
    music: { src: "engine-audio/showcase.wav", analysis: analysis as AudioAnalysis, gainDb: -7, fadeOut: "2b" },
    voice: [
      { id: "one", at: "@scene:words+1b", ...voice.one },
      { id: "two", at: "@voice:one:end+1b", ...voice.two },
    ],
  },
  captions: { style: "karaoke", role: "title" },
  timeline: [
    {
      id: "title",
      length: "2 bars",
      transitionIn: { type: "dissolve", length: "1b" },
      world: { backdrop: { type: "gradient", inner: "#1b1233" }, nodes: [] },
      overlay: [
        {
          kind: "text",
          role: "display",
          content: "الحركة تتكلم عربي",
          reveal: "kashida",
          emphasis: ["عربي"],
          at: "1b",
        },
        { kind: "text", role: "label", content: "حروف متصلة طول الحركة", reveal: "wipe", offset: [0, 0.16], at: "4b" },
      ],
    },
    {
      id: "words",
      length: "6 bars",
      transitionIn: { type: "dissolve", length: "1b" },
      world: {
        backdrop: { type: "gradient", inner: "#0d2038" },
        nodes: [
          {
            id: "orb",
            type: "primitive",
            shape: "sphere",
            material: "iridescentGlass",
            position: [0, 0.1, -1.6],
            scale: { base: 1.15, mod: { source: "bass", amount: 0.07 } },
            enter: { style: "scale", length: "3b" },
          },
        ],
      },
      camera: { distance: 6, moves: [{ rig: "orbit", degrees: 24 }] },
      overlay: [
        { kind: "text", role: "headline", content: "كلمة تصعد خلف كلمة", reveal: "maskedRise", at: "1b", out: "6b" },
        {
          kind: "text",
          role: "headline",
          content: "حبر يكتب نفسه",
          reveal: "wipe",
          emphasis: ["نفسه"],
          at: "7b",
          out: "11b",
        },
        { kind: "text", role: "display", content: "ضربة مع الإيقاع", reveal: "slam", at: "12b", out: "15b" },
        { kind: "text", role: "headline", content: "محرك Motion Engine واحد", reveal: "pop", at: "16b", out: "19b" },
        {
          kind: "counter",
          from: 0,
          to: 2026,
          digits: "arabic",
          grouping: false,
          length: "2b",
          at: "20b",
          role: "numeric",
        },
      ],
    },
  ],
};
