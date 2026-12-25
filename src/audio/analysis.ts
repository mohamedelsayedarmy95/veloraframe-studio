import { z } from "zod";

/**
 * Offline music analysis. `pnpm audio:analyze` decodes a track once and stores the result as data,
 * so a render never analyses audio: every frame reads the same numbers in every render tab.
 *
 * Envelopes are 8-bit samples packed as base64, small enough to live inside a FilmSpec.
 */

const Envelope = z.string().regex(/^[A-Za-z0-9+/]*={0,2}$/, "expected base64");

export const AudioAnalysisSchema = z.object({
  version: z.literal(1),
  /** File name the analysis was made from, and its hash, so a swapped track is noticed. */
  source: z.string(),
  sha256: z.string(),
  duration: z.number().positive(),
  tempo: z.object({
    bpm: z.number().positive(),
    /** Seconds from the start of the file to the first downbeat. */
    offset: z.number(),
    beatsPerBar: z.number().int().positive(),
    /** 0 to 1. Below about 0.3 the grid should be checked by ear. */
    confidence: z.number(),
  }),
  /** Note and drum attacks, seconds. */
  onsets: z.array(z.number()),
  envelopes: z.object({
    /** Samples per second. */
    rate: z.number().positive(),
    level: Envelope,
    bass: Envelope,
    mid: Envelope,
    treble: Envelope,
    onset: Envelope,
  }),
  /** Log-spaced bands (low to high), interleaved per sample. Drives equalizer-style cloners. */
  spectrum: z.object({ rate: z.number().positive(), bands: z.number().int().positive(), data: Envelope }).optional(),
});
export type AudioAnalysis = z.infer<typeof AudioAnalysisSchema>;

export const SPECTRAL_SOURCES = ["level", "bass", "mid", "treble", "onset"] as const;
export type SpectralSource = (typeof SPECTRAL_SOURCES)[number];

// ── Reading ──────────────────────────────────────────────────────────────────────────────────

const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

/** Base64 without atob/Buffer, so the same code runs in the browser and in Node. */
export function encodeBytes(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const n = (bytes[i] << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0);
    out +=
      B64[n >> 18] +
      B64[(n >> 12) & 63] +
      (i + 1 < bytes.length ? B64[(n >> 6) & 63] : "=") +
      (i + 2 < bytes.length ? B64[n & 63] : "=");
  }
  return out;
}

export function decodeBytes(text: string): Uint8Array {
  const clean = text.replace(/=+$/, "");
  const out = new Uint8Array(Math.floor((clean.length * 3) / 4));
  let o = 0;
  for (let i = 0; i < clean.length; i += 4) {
    const n = [0, 1, 2, 3].reduce((acc, k) => (acc << 6) | Math.max(0, B64.indexOf(clean[i + k] ?? "A")), 0);
    if (o < out.length) out[o++] = (n >> 16) & 255;
    if (o < out.length) out[o++] = (n >> 8) & 255;
    if (o < out.length) out[o++] = n & 255;
  }
  return out;
}

export interface AudioSampler {
  /** Envelope value in [0, 1] at absolute film time, linearly interpolated. */
  at(source: SpectralSource, t: number): number;
  /** One spectrum band in [0, 1]; `band` runs 0 (low) to 1 (high). */
  spectrum(band: number, t: number): number;
}

/**
 * Reads an analysis on the film's clock. `start` is when the music starts in the film and `trim`
 * how much of the file's head is skipped; outside the audible span every source reads 0.
 */
export function createSampler(analysis: AudioAnalysis, start: number, trim: number, end: number): AudioSampler {
  const { rate } = analysis.envelopes;
  const env = Object.fromEntries(SPECTRAL_SOURCES.map((s) => [s, decodeBytes(analysis.envelopes[s])])) as Record<
    SpectralSource,
    Uint8Array
  >;
  const spec = analysis.spectrum ? { ...analysis.spectrum, bytes: decodeBytes(analysis.spectrum.data) } : null;
  const lerpAt = (count: number, read: (i: number) => number, x: number) => {
    if (x < 0 || count === 0) return 0;
    const i = Math.floor(x);
    if (i >= count - 1) return i === count - 1 ? read(i) : 0;
    return read(i) + (read(i + 1) - read(i)) * (x - i);
  };
  const local = (t: number) => (t < start || t >= end ? -1 : t - start + trim);
  return {
    at(source, t) {
      const bytes = env[source];
      const s = local(t);
      return s < 0 ? 0 : lerpAt(bytes.length, (i) => bytes[i] / 255, s * rate);
    },
    spectrum(band, t) {
      const s = local(t);
      if (s < 0) return 0;
      if (!spec) return this.at(band < 0.34 ? "bass" : band < 0.67 ? "mid" : "treble", t);
      const frames = Math.floor(spec.bytes.length / spec.bands);
      const pos = Math.min(1, Math.max(0, band)) * (spec.bands - 1);
      const lo = Math.floor(pos);
      const hi = Math.min(spec.bands - 1, lo + 1);
      const read = (b: number) => lerpAt(frames, (i) => spec.bytes[i * spec.bands + b] / 255, s * spec.rate);
      return read(lo) + (read(hi) - read(lo)) * (pos - lo);
    },
  };
}

// ── Analysis ─────────────────────────────────────────────────────────────────────────────────

/** In-place radix-2 FFT. Length must be a power of two. */
function fft(re: Float64Array, im: Float64Array) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    const wr = Math.cos(ang);
    const wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1;
      let ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k;
        const b = a + len / 2;
        const xr = re[b] * cr - im[b] * ci;
        const xi = re[b] * ci + im[b] * cr;
        re[b] = re[a] - xr;
        im[b] = im[a] - xi;
        re[a] += xr;
        im[a] += xi;
        const next = cr * wr - ci * wi;
        ci = cr * wi + ci * wr;
        cr = next;
      }
    }
  }
}

const percentile = (values: ArrayLike<number>, q: number) => {
  const sorted = Float64Array.from(values).sort();
  return sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))] : 0;
};

/** Fast attack, slower release: envelopes read as motion, so they must not flicker. */
function follow(values: Float64Array, rate: number, release: number): Float64Array {
  const k = Math.exp(-1 / (rate * release));
  const out = new Float64Array(values.length);
  let v = 0;
  for (let i = 0; i < values.length; i++) {
    v = Math.max(values[i], v * k);
    out[i] = v;
  }
  return out;
}

/** Scales so the loud parts reach 1 and the quiet floor sits at 0, then packs to bytes. */
function pack(values: Float64Array, gamma = 1): string {
  const lo = percentile(values, 0.05);
  const hi = percentile(values, 0.985);
  const span = hi - lo;
  return encodeBytes(
    Uint8Array.from(values, (v) =>
      span <= 1e-9 ? 0 : Math.round(255 * Math.min(1, Math.max(0, (v - lo) / span)) ** gamma),
    ),
  );
}

export interface AnalyzeOptions {
  source: string;
  sha256: string;
  /** Known tempo. Skips tempo detection; the phase is still found from the audio. */
  bpm?: number;
  beatsPerBar?: number;
  /** Envelope samples per second. */
  rate?: number;
}

/** Tempo of an onset-strength curve: autocorrelation at each lag plus its multiples, with a mild prior around 120. */
function detectTempo(flux: Float64Array, rate: number): { bpm: number; confidence: number } {
  const n = flux.length;
  const mean = flux.reduce((a, b) => a + b, 0) / Math.max(1, n);
  const x = flux.map((v) => v - mean);
  const zero = x.reduce((a, v) => a + v * v, 0) || 1;
  const maxLag = Math.min(n - 1, Math.ceil(rate * 8));
  const ac = new Float64Array(maxLag + 1);
  for (let lag = 1; lag <= maxLag; lag++) {
    let s = 0;
    for (let i = lag; i < n; i++) s += x[i] * x[i - lag];
    ac[lag] = s / zero / (1 - lag / n);
  }
  const read = (lag: number) => {
    const i = Math.floor(lag);
    return i + 1 > maxLag ? 0 : ac[i] + (ac[i + 1] - ac[i]) * (lag - i);
  };
  const score = (bpm: number) => {
    const lag = (60 / bpm) * rate;
    // A real beat period also repeats at 2 and 4 beats; an accidental lag does not.
    const comb = read(lag) + 0.7 * read(lag * 2) + 0.5 * read(lag * 4);
    return comb * Math.exp(-0.5 * (Math.log2(bpm / 120) / 0.75) ** 2);
  };
  let best = { bpm: 120, s: -Infinity };
  for (let bpm = 60; bpm <= 200; bpm += 0.25) {
    const s = score(bpm);
    if (s > best.s) best = { bpm, s };
  }
  // Refine on a long lag: several bars resolve the tempo far better than a single beat.
  let fine = { bpm: best.bpm, s: -Infinity };
  const beats = Math.max(1, Math.floor(((maxLag - 2) / rate) * (best.bpm / 60)));
  for (let bpm = best.bpm - 1.5; bpm <= best.bpm + 1.5; bpm += 0.01) {
    let s = 0;
    for (let k = 1; k <= beats; k++) s += read((60 / bpm) * rate * k);
    if (s > fine.s) fine = { bpm, s };
  }
  // Produced music is almost always at a whole tempo; snap when the measurement agrees.
  const whole = Math.round(fine.bpm);
  const bpm = Math.abs(fine.bpm - whole) < 0.35 ? whole : Math.round(fine.bpm * 100) / 100;
  return { bpm, confidence: Math.min(1, Math.max(0, best.s / 1.6)) };
}

export function analyzeSamples(samples: Float32Array, sampleRate: number, options: AnalyzeOptions): AudioAnalysis {
  const rate = options.rate ?? 60;
  const beatsPerBar = options.beatsPerBar ?? 4;
  const size = 2048;
  const hop = sampleRate / rate;
  const frames = Math.max(1, Math.floor(samples.length / hop));
  const window = Float64Array.from({ length: size }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (size - 1)));
  const hz = sampleRate / size;
  const bins = size / 2;

  const BANDS = 24;
  const edges = Array.from(
    { length: BANDS + 1 },
    (_, i) => 40 * (Math.min(14000, sampleRate / 2 - 1) / 40) ** (i / BANDS),
  );
  const bandOf = Int16Array.from({ length: bins }, (_, k) =>
    edges.findIndex((e, i) => i < BANDS && k * hz >= e && k * hz < edges[i + 1]),
  );

  const level = new Float64Array(frames);
  const bass = new Float64Array(frames);
  const mid = new Float64Array(frames);
  const treble = new Float64Array(frames);
  const flux = new Float64Array(frames);
  const spectrum = Array.from({ length: BANDS }, () => new Float64Array(frames));
  let previous = new Float64Array(bins);
  const re = new Float64Array(size);
  const im = new Float64Array(size);

  for (let f = 0; f < frames; f++) {
    // Centred window: frame f describes the sound at f / rate, with no analysis delay.
    const from = Math.round(f * hop) - size / 2;
    im.fill(0);
    let energy = 0;
    for (let i = 0; i < size; i++) {
      const s = samples[from + i] ?? 0;
      re[i] = s * window[i];
      energy += re[i] * re[i];
    }
    fft(re, im);
    const mags = new Float64Array(bins);
    let up = 0;
    let b = 0;
    let m = 0;
    let t = 0;
    for (let k = 1; k < bins; k++) {
      const mag = Math.hypot(re[k], im[k]) / (size / 4);
      const log = Math.log1p(1000 * mag);
      mags[k] = log;
      const freq = k * hz;
      const rise = Math.max(0, log - previous[k]);
      up += rise;
      const p = mag * mag;
      if (freq < 160) b += p;
      else if (freq < 2500) m += p;
      else if (freq < 14000) t += p;
      const band = bandOf[k];
      if (band >= 0) spectrum[band][f] += p;
    }
    previous = mags;
    level[f] = Math.sqrt(energy / size);
    bass[f] = Math.sqrt(b);
    mid[f] = Math.sqrt(m);
    treble[f] = Math.sqrt(t);
    flux[f] = f === 0 ? 0 : up;
  }

  // Onset strength relative to its local neighbourhood, so quiet passages still have attacks.
  const half = Math.round(rate * 0.25);
  const strength = flux.map((v, i) => {
    let sum = 0;
    let count = 0;
    for (let k = Math.max(0, i - half); k <= Math.min(frames - 1, i + half); k++) {
      sum += flux[k];
      count++;
    }
    return Math.max(0, v - (1.25 * sum) / count);
  });
  const floor = percentile(strength, 0.98) * 0.22;
  const onsets: number[] = [];
  for (let i = 1; i < frames - 1; i++) {
    if (
      strength[i] > floor &&
      strength[i] >= strength[i - 1] &&
      strength[i] > strength[i + 1] &&
      (onsets.length === 0 || i / rate - onsets[onsets.length - 1] > 0.09)
    ) {
      onsets.push(Math.round((i / rate) * 1000) / 1000);
    }
  }

  const tempo = options.bpm ? { bpm: options.bpm, confidence: 1 } : detectTempo(strength, rate);
  const beat = (60 / tempo.bpm) * rate;

  // Hats and percussion often hit hardest between the beats; the kick and bass say where the beat is.
  const unit = (curve: Float64Array) => {
    const top = percentile(curve, 0.985) || 1;
    return curve.map((v) => Math.min(1.5, v / top));
  };
  const attacks = unit(strength);
  const lows = unit(bass.map((v, i) => (i === 0 ? 0 : Math.max(0, v - bass[i - 1]))));
  const guide = attacks.map((v, i) => v + 2.5 * lows[i]);

  // Beat phase: the shift whose pulse train collects the most attack.
  const pulse = (curve: Float64Array, start: number, step: number) => {
    let sum = 0;
    let count = 0;
    for (let x = start; x < frames - 1; x += step) {
      const i = Math.floor(x);
      sum += curve[i] + (curve[i + 1] - curve[i]) * (x - i);
      count++;
    }
    return count ? sum / count : 0;
  };
  let phase = { x: 0, s: -Infinity };
  for (let x = 0; x < beat; x += 0.1) {
    const s = pulse(guide, x, beat);
    if (s > phase.s + 1e-9) phase = { x, s };
  }
  // Downbeat: the beat in the bar with the strongest low-frequency attacks (kick, bass change).
  let down = { k: 0, s: -Infinity };
  for (let k = 0; k < beatsPerBar; k++) {
    const x = phase.x + k * beat;
    const s = pulse(lows, x, beat * beatsPerBar) + 0.25 * pulse(attacks, x, beat * beatsPerBar);
    if (s > down.s * 1.02 + 1e-9) down = { k, s };
  }

  const everySecond = 2;
  const specFrames = Math.floor(frames / everySecond);
  const packed = new Uint8Array(specFrames * BANDS);
  spectrum.forEach((band, b) => {
    const followed = follow(
      band.map((v) => Math.sqrt(v)),
      rate,
      0.12,
    );
    const hi = percentile(followed, 0.985) || 1;
    for (let i = 0; i < specFrames; i++)
      packed[i * BANDS + b] = Math.round(255 * Math.min(1, followed[i * everySecond] / hi) ** 0.7);
  });

  return {
    version: 1,
    source: options.source,
    sha256: options.sha256,
    duration: samples.length / sampleRate,
    tempo: {
      bpm: tempo.bpm,
      offset: Math.round(((phase.x + down.k * beat) / rate) * 1000) / 1000,
      beatsPerBar,
      confidence: Math.round(tempo.confidence * 100) / 100,
    },
    onsets,
    envelopes: {
      rate,
      level: pack(follow(level, rate, 0.25)),
      bass: pack(follow(bass, rate, 0.14)),
      mid: pack(follow(mid, rate, 0.16)),
      treble: pack(follow(treble, rate, 0.1)),
      onset: pack(follow(strength, rate, 0.12)),
    },
    spectrum: { rate: rate / everySecond, bands: BANDS, data: encodeBytes(packed) },
  };
}
