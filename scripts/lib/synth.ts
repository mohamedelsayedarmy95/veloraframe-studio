import { rng } from "../../src/engine/time/rng";

/**
 * A small offline synthesizer: enough to write an original, licence-free score and a sound-design
 * kit for a film. Deterministic (seeded noise, no clock), so the same score is the same file.
 */

export const RATE = 48000;
const TAU = Math.PI * 2;

/** "F#3" or a MIDI number → Hz. */
export function hz(note: string | number): number {
  if (typeof note === "number") return 440 * 2 ** ((note - 69) / 12);
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(note);
  if (!m) throw new Error(`Bad note "${note}"`);
  const semitone =
    { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1] as "C"] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0);
  return hz(12 * (Number(m[3]) + 1) + semitone);
}

export class Track {
  readonly left: Float32Array;
  readonly right: Float32Array;
  constructor(readonly seconds: number) {
    this.left = new Float32Array(Math.ceil(seconds * RATE));
    this.right = new Float32Array(this.left.length);
  }
  get length() {
    return this.left.length;
  }
  /** Adds a mono voice of `seconds` starting at `at`; `fn` gets seconds since its start. */
  add(
    at: number,
    seconds: number,
    fn: (t: number, i: number) => number,
    options: { gain?: number; pan?: number } = {},
  ) {
    const from = Math.round(at * RATE);
    const n = Math.round(seconds * RATE);
    const a = (((options.pan ?? 0) + 1) * Math.PI) / 4;
    const l = Math.cos(a) * (options.gain ?? 1);
    const r = Math.sin(a) * (options.gain ?? 1);
    for (let i = 0; i < n; i++) {
      const k = from + i;
      if (k >= this.length) break;
      const v = fn(i / RATE, i);
      if (k < 0) continue;
      this.left[k] += v * l;
      this.right[k] += v * r;
    }
    return this;
  }
  /** Mixes another track in, starting at `at`. */
  mix(other: Track, gain = 1, at = 0) {
    const from = Math.round(at * RATE);
    for (let i = Math.max(0, -from); i < other.length && from + i < this.length; i++) {
      this.left[from + i] += other.left[i] * gain;
      this.right[from + i] += other.right[i] * gain;
    }
    return this;
  }
  map(fn: (v: number, t: number) => number) {
    for (const ch of [this.left, this.right]) for (let i = 0; i < ch.length; i++) ch[i] = fn(ch[i], i / RATE);
    return this;
  }
  interleaved(): Float32Array {
    const out = new Float32Array(this.length * 2);
    for (let i = 0; i < this.length; i++) {
      out[i * 2] = this.left[i];
      out[i * 2 + 1] = this.right[i];
    }
    return out;
  }
}

// ── Building blocks ──────────────────────────────────────────────────────────────────────────

/** Attack / hold / exponential release that ends at silence. */
export const env = (attack: number, hold: number, release: number) => (t: number) =>
  t < 0 ? 0 : t < attack ? t / attack : t < attack + hold ? 1 : Math.exp((-(t - attack - hold) / release) * 4);

/** Band-limited sawtooth and square (PolyBLEP). */
function blep(phase: number, step: number) {
  if (phase < step) {
    const x = phase / step;
    return x + x - x * x - 1;
  }
  if (phase > 1 - step) {
    const x = (phase - 1) / step;
    return x * x + x + x + 1;
  }
  return 0;
}
export function osc(kind: "saw" | "square" | "sine" | "triangle", phase0 = 0) {
  let phase = phase0;
  return (freq: number) => {
    const step = freq / RATE;
    phase = (phase + step) % 1;
    if (kind === "sine") return Math.sin(TAU * phase);
    if (kind === "triangle") return 4 * Math.abs(phase - 0.5) - 1;
    if (kind === "saw") return 2 * phase - 1 - blep(phase, step);
    return (phase < 0.5 ? 1 : -1) + blep(phase, step) - blep((phase + 0.5) % 1, step);
  };
}

/** State-variable filter; cutoff may move every sample. */
export function svf(kind: "low" | "band" | "high") {
  let low = 0;
  let band = 0;
  return (x: number, cutoff: number, q = 0.7) => {
    const g = Math.tan((Math.PI * Math.min(cutoff, RATE * 0.45)) / RATE);
    const k = 1 / q;
    const a = 1 / (1 + g * (g + k));
    const high = (x - (k + g) * band - low) * a;
    const b = band + g * high;
    const l = low + g * b;
    band = b + g * high;
    low = l + g * b;
    return kind === "low" ? l : kind === "band" ? b * k : high;
  };
}

export const noise = (seed: string) => {
  const r = rng(77, seed);
  return () => r() * 2 - 1;
};

const drive = (x: number, amount: number) => Math.tanh(x * amount) / Math.tanh(amount);

/** Dense, dark plate-style reverb: parallel damped combs into all-passes, different per side. */
export function reverb(input: Track, seconds: number, damping = 0.35, predelay = 0.012): Track {
  const out = new Track(input.seconds);
  const side = (source: Float32Array, target: Float32Array, spread: number) => {
    const combs = [1557, 1617, 1491, 1422, 1277, 1356, 1188, 1116].map((n) => {
      const size = Math.round(((n + spread) * RATE) / 44100);
      return { buf: new Float32Array(size), i: 0, lp: 0, fb: 10 ** ((-3 * size) / RATE / seconds) };
    });
    const alls = [225, 556, 441, 341].map((n) => ({
      buf: new Float32Array(Math.round(((n + spread) * RATE) / 44100)),
      i: 0,
    }));
    const delay = Math.round(predelay * RATE);
    for (let n = 0; n < target.length; n++) {
      const x = n >= delay ? source[n - delay] : 0;
      let v = 0;
      for (const c of combs) {
        const y = c.buf[c.i];
        c.lp = y * (1 - damping) + c.lp * damping;
        c.buf[c.i] = x + c.lp * c.fb;
        c.i = (c.i + 1) % c.buf.length;
        v += y;
      }
      v /= 8;
      for (const a of alls) {
        const y = a.buf[a.i];
        a.buf[a.i] = v + y * 0.5;
        a.i = (a.i + 1) % a.buf.length;
        v = y - v * 0.5;
      }
      target[n] = v;
    }
  };
  side(input.left, out.left, 0);
  side(input.right, out.right, 23);
  return out;
}

/** Tempo-synced ping-pong echo. */
export function echo(input: Track, time: number, feedback: number): Track {
  const out = new Track(input.seconds);
  const d = Math.round(time * RATE);
  for (let i = d; i < out.length; i++) {
    out.left[i] = (input.right[i - d] + out.right[i - d]) * feedback;
    out.right[i] = (input.left[i - d] + out.left[i - d]) * feedback;
  }
  return out;
}

/** Final stage: removes DC and rumble, glues with soft clipping, limits with look-ahead to `ceilingDb`. */
export function master(track: Track, gain: number, ceilingDb = -1.2): Track {
  for (const ch of [track.left, track.right]) {
    const hp = svf("high");
    for (let i = 0; i < ch.length; i++) ch[i] = drive(hp(ch[i], 26, 0.7) * gain, 1.15);
  }
  const ceiling = 10 ** (ceilingDb / 20);
  const look = Math.round(0.004 * RATE);
  const need = new Float32Array(track.length);
  for (let i = 0; i < track.length; i++)
    need[i] = Math.min(1, ceiling / Math.max(1e-6, Math.abs(track.left[i]), Math.abs(track.right[i])));
  let g = 1;
  const release = Math.exp(-1 / (0.09 * RATE));
  const peak = new Float32Array(track.length);
  // Sliding minimum over the look-ahead, so gain is already down when the peak arrives.
  const queue: number[] = [];
  for (let i = track.length - 1; i >= 0; i--) {
    while (queue.length && need[queue[queue.length - 1]] >= need[i]) queue.pop();
    queue.push(i);
    if (queue[0] > i + look) queue.shift();
    peak[i] = need[queue[0]];
  }
  for (let i = 0; i < track.length; i++) {
    g = peak[i] < g ? g + (peak[i] - g) * 0.05 : Math.min(peak[i], 1 - (1 - g) * release);
    const k = Math.min(g, need[i]);
    track.left[i] *= k;
    track.right[i] *= k;
  }
  return track;
}

// ── Instruments ──────────────────────────────────────────────────────────────────────────────

export function kick(track: Track, at: number, gain = 1) {
  const click = noise(`kick${at.toFixed(3)}`);
  track.add(
    at,
    0.42,
    (t) => {
      const body = Math.sin(TAU * (47 * t + (118 / 34) * (1 - Math.exp(-t * 34)))) * Math.exp(-t * 8.5);
      return drive(body * 1.5, 1.6) * Math.min(1, (0.42 - t) * 40) + click() * Math.exp(-t * 420) * 0.35;
    },
    { gain },
  );
}

export function clap(track: Track, at: number, gain = 1) {
  for (const [pan, id] of [
    [-0.35, "l"],
    [0.35, "r"],
  ] as const) {
    const n = noise(`clap${id}${at.toFixed(3)}`);
    const bp = svf("band");
    track.add(
      at,
      0.35,
      (t) => {
        const bursts = [0, 0.011, 0.023].reduce((a, s) => a + (t >= s ? Math.exp(-(t - s) * 230) : 0), 0);
        return bp(n(), 1500, 0.9) * (bursts * 0.7 + (t > 0.023 ? Math.exp(-(t - 0.023) * 17) * 0.75 : 0));
      },
      { gain, pan },
    );
  }
}

export function hat(track: Track, at: number, gain = 1, open = false, pan = 0.18) {
  const n = noise(`hat${at.toFixed(3)}`);
  const hp = svf("high");
  track.add(at, open ? 0.3 : 0.08, (t) => hp(n(), 8200, 0.8) * Math.exp(-t * (open ? 13 : 62)), { gain, pan });
}

/** Sub plus filtered saw, following a list of notes. */
export function bass(track: Track, at: number, seconds: number, note: string | number, gain = 1, bright = 420) {
  const f = hz(note);
  const sub = osc("sine");
  const saw = osc("saw", 0.3);
  const lp = svf("low");
  const e = env(0.006, Math.max(0, seconds - 0.05), 0.09);
  track.add(at, seconds + 0.1, (t) => (sub(f) * 0.9 + lp(saw(f), 90 + bright * Math.exp(-t * 7), 1.1) * 0.65) * e(t), {
    gain,
  });
}

/** Warm chord pad: detuned saws, slow filter swell. */
export function pad(track: Track, at: number, seconds: number, notes: Array<string | number>, gain = 1, open = 1) {
  const e = env(Math.min(0.7, seconds * 0.35), Math.max(0, seconds - Math.min(0.7, seconds * 0.35)), 0.9);
  notes.forEach((note, ni) => {
    [-7, 6].forEach((cents, v) => {
      const f = hz(note) * 2 ** (cents / 1200);
      const o = osc("saw", (ni * 0.37 + v * 0.51) % 1);
      const lp = svf("low");
      track.add(
        at,
        seconds + 0.9,
        (t) =>
          lp(
            o(f),
            (500 + 900 * open * Math.sin((Math.PI * Math.min(t, seconds)) / seconds)) *
              (1 + 0.08 * Math.sin(TAU * 0.23 * t + ni)),
            0.75,
          ) * e(t),
        {
          gain: gain / notes.length,
          pan: v === 0 ? -0.55 : 0.55,
        },
      );
    });
  });
}

/** Bright plucked note for arpeggios. */
export function pluck(track: Track, at: number, note: string | number, gain = 1, pan = 0, open = 1) {
  const f = hz(note);
  const a = osc("square");
  const b = osc("triangle", 0.2);
  const lp = svf("low");
  track.add(
    at,
    0.55,
    (t) =>
      lp(a(f) * 0.4 + b(f * 2.003) * 0.5, 600 + 5200 * open * Math.exp(-t * 16), 1.3) *
      Math.min(1, t * 400) *
      Math.exp(-t * 9),
    { gain, pan },
  );
}

/** Glassy bell: a two-operator FM voice. */
export function bell(track: Track, at: number, note: string | number, gain = 1, pan = 0) {
  const f = hz(note);
  track.add(
    at,
    2.4,
    (t) =>
      Math.sin(TAU * f * t + 2.6 * Math.exp(-t * 5) * Math.sin(TAU * f * 3.51 * t)) *
      Math.min(1, t * 700) *
      Math.exp(-t * 2.6),
    { gain, pan },
  );
}

// ── Sound design ─────────────────────────────────────────────────────────────────────────────

/** Air rushing past, left to right; its loudest moment is at `peak` of the length. */
export function whoosh(seconds = 0.9, peak = 0.62, seed = "whoosh"): Track {
  const track = new Track(seconds);
  const shape = (t: number) => {
    const p = t / seconds;
    return p < peak
      ? (p / peak) ** 2.6
      : Math.exp((-(p - peak) / (1 - peak)) * 4.2) * (1 - ((p - peak) / (1 - peak)) ** 6);
  };
  for (const side of [-1, 1]) {
    const n = noise(`${seed}${side}`);
    const bp = svf("band");
    const lp = svf("low");
    track.add(
      0,
      seconds,
      (t) => {
        const p = t / seconds;
        const x = n();
        const pan = side < 0 ? 1.15 - p : 0.15 + p;
        return (bp(x, 280 + 3400 * shape(t), 1.1) * 0.9 + lp(x, 220, 0.7) * 0.5) * shape(t) * pan;
      },
      { pan: side * 0.8, gain: 0.8 },
    );
  }
  return track;
}

/** Cinematic hit: sub drop, body, and a dark tail. */
export function impact(seconds = 2.6): Track {
  const dry = new Track(seconds);
  const n = noise("impact");
  const lp = svf("low");
  dry.add(
    0,
    seconds,
    (t) =>
      drive(Math.sin(TAU * (34 * t + (62 / 9) * (1 - Math.exp(-t * 9)))) * Math.exp(-t * 2.1) * 1.5, 1.7) *
      Math.min(1, (seconds - t) * 8),
    { gain: 0.95 },
  );
  dry.add(0, 0.7, (t) => lp(n(), 260 + 4200 * Math.exp(-t * 26), 0.8) * Math.exp(-t * 9) * 1.1);
  const wet = reverb(dry, 2.2, 0.5);
  const fade = (v: number, t: number) => v * Math.min(1, (seconds - t) * 3);
  return dry.mix(wet, 0.55).map(fade);
}

/** Tension that climbs and stops dead on its last sample: put its end on the cut. */
export function riser(seconds = 2): Track {
  const track = new Track(seconds);
  for (const side of [-1, 1]) {
    const n = noise(`riser${side}`);
    const bp = svf("band");
    const a = osc("saw", side < 0 ? 0 : 0.4);
    const lp = svf("low");
    track.add(
      0,
      seconds,
      (t) => {
        const p = t / seconds;
        const up = p ** 2.2;
        return (
          (bp(n(), 400 + 7000 * up, 1.6) * 0.75 +
            lp(a(hz("D3") * 2 ** (p * 1.6 + side * 0.006)), 500 + 5000 * up, 1) * 0.22) *
          up *
          Math.min(1, (seconds - t) * 220)
        );
      },
      { pan: side * 0.6, gain: 0.8 },
    );
  }
  return track;
}

/** Small, dry interface tick. */
export function tick(): Track {
  const track = new Track(0.09);
  const n = noise("tick");
  const hp = svf("high");
  return track.add(
    0,
    0.09,
    (t) => Math.sin(TAU * 2350 * t) * Math.exp(-t * 130) * 0.7 + hp(n(), 5000, 0.7) * Math.exp(-t * 520) * 0.5,
  );
}

/** Sparkling tail for a reveal: scattered bells, high to low density. */
export function shimmer(seconds = 2.4, seed = "shimmer"): Track {
  const track = new Track(seconds);
  const r = rng(3, seed);
  const scale = ["D6", "F6", "A6", "C7", "E7", "A5"];
  for (let i = 0; i < 22; i++) {
    const at = seconds * 0.6 * r() ** 1.5;
    bell(track, at, scale[Math.floor(r() * scale.length)], 0.1 * (1 - at / seconds), r() * 1.6 - 0.8);
  }
  return track.mix(reverb(track, 2.4, 0.2), 0.8).map((v, t) => v * Math.min(1, (seconds - t) * 2.5));
}
