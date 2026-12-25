import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { analyzeSamples, createSampler, decodeBytes, encodeBytes } from "../src/audio/analysis";
import { captionPages, cueWords, parseSubtitles } from "../src/audio/captions";
import { clipGain, dbToGain } from "../src/audio/mix";
import { compileFilm, FilmSpecError } from "../src/engine/compile/compile";
import type { FilmSpecInput } from "../src/engine/schema/film";
import { evalNumber, type EvalContext } from "../src/engine/time/animatable";
import { rng } from "../src/engine/time/rng";

const RATE = 44100;
const close = (a: number, b: number, eps: number) =>
  assert.ok(Math.abs(a - b) <= eps, `${a} is not within ${eps} of ${b}`);

/** Four-on-the-floor drums: deep kick on every beat (accented on the bar), hat on every off-beat. */
function drums(bpm: number, offset: number, seconds: number): Float32Array {
  const out = new Float32Array(Math.round(seconds * RATE));
  const noise = rng(5, "hat");
  const beat = 60 / bpm;
  for (let n = 0; offset + n * beat < seconds; n++) {
    const kick = Math.round((offset + n * beat) * RATE);
    const accent = n % 4 === 0 ? 1 : 0.55;
    for (let i = 0; i < RATE * 0.18 && kick + i < out.length; i++) {
      const t = i / RATE;
      out[kick + i] +=
        accent * 0.8 * Math.sin(2 * Math.PI * (52 * t + 3.2 * (1 - Math.exp(-t * 34)))) * Math.exp(-t * 18);
    }
    const hat = Math.round((offset + (n + 0.5) * beat) * RATE);
    for (let i = 0; i < RATE * 0.05 && hat + i < out.length; i++)
      out[hat + i] += 0.16 * (noise() * 2 - 1) * Math.exp((-i / RATE) * 90);
  }
  return out;
}
const analyse = (samples: Float32Array, bpm?: number) =>
  analyzeSamples(samples, RATE, { source: "test.wav", sha256: "0", bpm });

describe("music analysis", () => {
  for (const [bpm, offset] of [
    [120, 0],
    [96, 0.35],
    [128, 1.1],
  ] as const) {
    it(`finds ${bpm} BPM with the first downbeat at ${offset} s`, () => {
      const { tempo } = analyse(drums(bpm, offset, 16));
      close(tempo.bpm, bpm, 0.05);
      const bar = (60 / bpm) * 4;
      const error = Math.abs(((((tempo.offset - offset + bar / 2) % bar) + bar) % bar) - bar / 2);
      assert.ok(error < 0.02, `downbeat is off by ${(error * 1000).toFixed(0)} ms (${tempo.offset} vs ${offset})`);
      assert.ok(tempo.confidence > 0.3, `confidence ${tempo.confidence}`);
    });
  }
  it("separates bass from treble and is silent outside the track", () => {
    const a = analyse(drums(120, 0, 8));
    const s = createSampler(a, 10, 0, 18);
    assert.ok(s.at("bass", 12.03) > 0.6, "a kick lands at 2 s into the track");
    assert.ok(s.at("treble", 12.27) > s.at("treble", 12.2) + 0.2, "a hat lands between the beats");
    assert.equal(s.at("level", 9.9), 0);
    assert.equal(s.at("level", 18.1), 0);
    assert.ok(s.spectrum(0.05, 12.03) > s.spectrum(0.05, 12.45));
  });
  it("copes with silence", () => {
    const a = analyse(new Float32Array(RATE * 3));
    assert.equal(a.onsets.length, 0);
    assert.equal(createSampler(a, 0, 0, 3).at("bass", 1), 0);
  });
  it("packs bytes losslessly", () => {
    for (const n of [0, 1, 2, 3, 255]) {
      const bytes = Uint8Array.from({ length: n }, (_, i) => (i * 37) & 255);
      assert.deepEqual(decodeBytes(encodeBytes(bytes)), bytes);
      assert.equal(encodeBytes(bytes), Buffer.from(bytes).toString("base64"));
    }
  });
});

const analysis = analyse(drums(120, 0.5, 10));
const base: FilmSpecInput = {
  schemaVersion: "1",
  id: "sound",
  seed: 1,
  look: "cyber",
  audio: { quantize: "bar", music: { src: "m.wav", analysis } },
  timeline: [
    { id: "a", length: "2 bars" },
    { id: "b", length: "2 bars" },
  ],
};

describe("film sound", () => {
  it("takes the grid from the music, also when it starts late or is trimmed", () => {
    close(compileFilm(base).stage.grid.offset, 0.5, 0.02);
    assert.equal(compileFilm(base).stage.grid.bpm, 120);
    const late = compileFilm({ ...base, audio: { music: { src: "m.wav", analysis, at: 1.0, trim: 0.5 } } });
    close(late.stage.grid.offset, 1.0, 0.02);
    const whole = compileFilm({ ...base, audio: { music: { src: "m.wav", analysis, trim: 0.5 } } });
    close(whole.stage.grid.offset, 0, 0.02);
  });
  it("needs a grid from somewhere, and not a circular one", () => {
    assert.throws(() => compileFilm({ ...base, audio: { music: { src: "m.wav" } } }), /audio\.grid: give audio\.grid/);
    assert.throws(
      () => compileFilm({ ...base, audio: { music: { src: "m.wav", analysis, at: "2b" } } }),
      /audio\.music\.at: "2b" depends on the grid/,
    );
  });
  it("feeds spectral modulation, with threshold and release", () => {
    const c = compileFilm(base);
    const at = (t: number): EvalContext => ({
      fps: 60,
      grid: c.stage.grid,
      sceneStart: 0,
      sceneLength: 8,
      markers: {},
      audio: c.stage.audio,
      t,
    });
    const punch = (t: number, mod = {}) => evalNumber({ base: 1, mod: { source: "bass", amount: 1, ...mod } }, at(t));
    assert.ok(punch(2.53) > 1.5 && punch(2.95) < punch(2.53) - 0.3);
    assert.ok(punch(2.95, { decay: 0.5 }) > punch(2.95) + 0.1);
    assert.ok(punch(2.95, { threshold: 0.8 }) < 1.001);
  });
  it("explains a spectral source without analysed music", () => {
    const spec: FilmSpecInput = {
      ...base,
      audio: { grid: { bpm: 120 } },
      timeline: [
        {
          id: "a",
          length: 2,
          world: {
            nodes: [
              {
                id: "n",
                type: "primitive",
                shape: "sphere",
                material: "chrome",
                scale: { base: 1, mod: { source: "bass", amount: 1 } },
              },
            ],
          },
        },
      ],
    };
    assert.throws(
      () => compileFilm(spec),
      (e: unknown) => {
        assert.ok(e instanceof FilmSpecError);
        assert.match(
          e.issues.join("\n"),
          /timeline\.0\.world\.nodes\.0\.scale\.mod: source "bass" needs audio\.music\.analysis/,
        );
        return true;
      },
    );
  });
  it("ducks the music under the voice, fades it out, and publishes voice markers", () => {
    const c = compileFilm({
      ...base,
      audio: {
        ...base.audio,
        music: { src: "m.wav", analysis, gainDb: -6, fadeOut: 1 },
        voice: [{ id: "line", src: "v.wav", at: "bar 2", length: 2 }],
        sfx: [{ src: "hit.wav", at: "@voice:line:end" }],
        duck: { amountDb: -12 },
      },
    });
    const music = c.audio.clips.find((x) => x.kind === "music")!;
    close(c.markers["voice:line"], 2.5, 0.02);
    close(clipGain(c.audio, music, 1), dbToGain(-6), 1e-6);
    close(clipGain(c.audio, music, 3), dbToGain(-18), 1e-6);
    close(clipGain(c.audio, music, 6), dbToGain(-6), 1e-6);
    assert.ok(clipGain(c.audio, music, c.stage.totalSeconds - 0.02) < 0.01);
    close(c.audio.clips.find((x) => x.kind === "sfx")!.start, 4.5, 0.02);
  });
});

describe("captions", () => {
  const vtt =
    "WEBVTT\n\n1\n00:00:00,100 --> 00:00:01,912\nمحرك واحد.\n\n2\n00:00:01,862 --> 00:00:05,100\nكل فيلم يبدأ من وصف مكتوب.\n";
  it("reads subtitles and removes overlaps", () => {
    const cues = parseSubtitles(vtt);
    assert.equal(cues.length, 2);
    assert.equal(cues[0].text, "محرك واحد.");
    close(cues[0].end, 1.862, 1e-9);
  });
  it("estimates word times that fill the cue in order", () => {
    const words = cueWords(parseSubtitles(vtt)[1]);
    assert.equal(words.length, 6);
    close(words[0].start, 1.862, 1e-9);
    close(words[5].end, 5.1, 1e-9);
    words.slice(1).forEach((w, i) => close(w.start, words[i].end, 1e-9));
  });
  it("splits long cues evenly without stranding a word", () => {
    const pages = captionPages(parseSubtitles(vtt), 5);
    assert.deepEqual(
      pages.map((p) => p.length),
      [2, 3, 3],
    );
  });
});
