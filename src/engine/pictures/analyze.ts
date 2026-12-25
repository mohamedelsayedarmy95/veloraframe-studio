/**
 * Reads a picture the way an editor glances at it: where the subject is, how sharp and bright it is,
 * its colours, and where words could sit. Works on small decoded pixels, with no model and no
 * network, so the same picture always gives the same answer.
 */

export interface Pixels {
  width: number;
  height: number;
  /** Interleaved 8-bit sRGB. */
  rgb: Uint8Array;
}

export interface PictureStats {
  /** Where the eye goes, 0 to 1 from the top left. */
  focus: [number, number];
  /** Fine detail: soft or shaken pictures are near 0, crisp ones above 0.1. */
  sharpness: number;
  /** Mean brightness, 0 to 1. */
  brightness: number;
  /** Mean of each channel, 0 to 1. */
  mean: [number, number, number];
  /** Spread between dark and light parts, 0 to 1. */
  contrast: number;
  /** Most present colours, strongest first. */
  palette: string[];
  /** The quietest edge of the frame, for words. */
  calm: "top" | "bottom";
  /** 64-bit fingerprint: similar pictures differ in few bits. */
  hash: string;
}

const clamp = (x: number) => Math.min(1, Math.max(0, x));
const LUMA = [0.2126, 0.7152, 0.0722];

function luminance({ width, height, rgb }: Pixels): Float32Array {
  const out = new Float32Array(width * height);
  for (let i = 0; i < out.length; i++)
    out[i] = (rgb[i * 3] * LUMA[0] + rgb[i * 3 + 1] * LUMA[1] + rgb[i * 3 + 2] * LUMA[2]) / 255;
  return out;
}

/** Averages the picture down to `w` × `h` cells per channel. */
function shrink({ width, height, rgb }: Pixels, w: number, h: number): Float32Array {
  const sum = new Float32Array(w * h * 3);
  const count = new Float32Array(w * h);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const cell = Math.floor((y * h) / height) * w + Math.floor((x * w) / width);
      count[cell]++;
      for (let c = 0; c < 3; c++) sum[cell * 3 + c] += rgb[(y * width + x) * 3 + c] / 255;
    }
  return sum.map((v, i) => v / Math.max(1, count[Math.floor(i / 3)]));
}

/** Strength of edges at every pixel. */
function edges(luma: Float32Array, width: number, height: number): Float32Array {
  const out = new Float32Array(luma.length);
  for (let y = 1; y < height - 1; y++)
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x;
      out[i] = Math.hypot(luma[i + 1] - luma[i - 1], luma[i + width] - luma[i - width]);
    }
  return out;
}

/** How much a colour looks like skin, in any tone. People are what viewers look at first. */
function skin(r: number, g: number, b: number): number {
  const sum = r + g + b;
  if (sum < 0.25) return 0;
  const red = r / sum;
  const green = g / sum;
  return Math.exp(-(((red - 0.43) / 0.05) ** 2) - ((green - 0.32) / 0.025) ** 2);
}

function findFocus(picture: Pixels, detail: Float32Array): [number, number] {
  const { width, height, rgb } = picture;
  const long = 32;
  const w = Math.max(8, Math.round(width >= height ? long : (long * width) / height));
  const h = Math.max(8, Math.round(width >= height ? (long * height) / width : long));
  const small = shrink(picture, w, h);
  const mean = [0, 1, 2].map((c) => {
    let s = 0;
    for (let i = c; i < small.length; i += 3) s += small[i];
    return (s * 3) / small.length;
  });
  const busy = new Float32Array(w * h);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++)
      busy[Math.floor((y * h) / height) * w + Math.floor((x * w) / width)] += detail[y * width + x];
  const most = Math.max(1e-6, ...busy);
  const weight = busy.map((b, i) => {
    const [r, g, bl] = small.subarray(i * 3, i * 3 + 3);
    const unlike = Math.hypot(r - mean[0], g - mean[1], bl - mean[2]);
    const dx = ((i % w) + 0.5) / w - 0.5;
    const dy = (Math.floor(i / w) + 0.5) / h - 0.48;
    const centre = Math.exp(-(dx * dx + dy * dy) / 0.16);
    return (0.35 * (b / most) + 0.9 * unlike + 0.45 * skin(r, g, bl) * Math.sqrt(b / most)) * (0.25 + centre);
  });
  if (rgb.length === 0) return [0.5, 0.5];
  // The window that holds the most interest, then the centre of the interest inside it.
  const ww = Math.max(2, Math.round(w * 0.38));
  const wh = Math.max(2, Math.round(h * 0.38));
  let best = -1;
  let at = [0, 0];
  for (let y = 0; y + wh <= h; y++)
    for (let x = 0; x + ww <= w; x++) {
      let s = 0;
      for (let j = y; j < y + wh; j++) for (let i = x; i < x + ww; i++) s += weight[j * w + i];
      if (s > best) [best, at] = [s, [x, y]];
    }
  let sx = 0;
  let sy = 0;
  for (let j = at[1]; j < at[1] + wh; j++)
    for (let i = at[0]; i < at[0] + ww; i++) {
      sx += weight[j * w + i] * (i + 0.5);
      sy += weight[j * w + i] * (j + 0.5);
    }
  if (best <= 1e-6) return [0.5, 0.5];
  const round = (v: number) => Math.round(clamp(v) * 1000) / 1000;
  return [round(sx / best / w), round(sy / best / h)];
}

/** Mean colour of the fullest cells of a coarse colour cube, skipping near repeats. */
function findPalette({ rgb }: Pixels, size = 5): string[] {
  const bins = new Map<number, [number, number, number, number]>();
  for (let i = 0; i < rgb.length; i += 3) {
    const key = ((rgb[i] >> 5) << 6) | ((rgb[i + 1] >> 5) << 3) | (rgb[i + 2] >> 5);
    const bin = bins.get(key) ?? [0, 0, 0, 0];
    bin[0] += rgb[i];
    bin[1] += rgb[i + 1];
    bin[2] += rgb[i + 2];
    bin[3]++;
    bins.set(key, bin);
  }
  const ranked = [...bins.values()].sort((a, b) => b[3] - a[3]).map(([r, g, b, n]) => [r / n, g / n, b / n]);
  const picked: number[][] = [];
  for (const c of ranked) {
    if (picked.length === size) break;
    if (picked.every((p) => Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]) > 48)) picked.push(c);
  }
  return picked.map((c) => `#${c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`);
}

/** Difference hash: is each cell brighter than its right neighbour? */
function fingerprint(picture: Pixels): string {
  const cells = shrink(picture, 9, 8);
  const luma = (i: number) => cells[i * 3] * LUMA[0] + cells[i * 3 + 1] * LUMA[1] + cells[i * 3 + 2] * LUMA[2];
  let bits = "";
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) bits += luma(y * 9 + x) > luma(y * 9 + x + 1) ? "1" : "0";
  return (bits.match(/.{4}/g) ?? []).map((b) => parseInt(b, 2).toString(16)).join("");
}

/** Bits that differ between two fingerprints, 0 to 64. */
export function hashDistance(a: string, b: string): number {
  let d = 0;
  for (let i = 0; i < a.length; i++) for (let v = parseInt(a[i], 16) ^ parseInt(b[i], 16); v; v &= v - 1) d++;
  return d;
}

export function analyzePicture(picture: Pixels): PictureStats {
  const { width, height } = picture;
  const luma = luminance(picture);
  const detail = edges(luma, width, height);
  const sorted = Float32Array.from(luma).sort();
  const at = (q: number) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))];
  const mean = [0, 1, 2].map((c) => {
    let s = 0;
    for (let i = c; i < picture.rgb.length; i += 3) s += picture.rgb[i];
    return s / (width * height) / 255;
  }) as [number, number, number];

  // Second differences of the busiest hundredth: one crisp subject is enough, a soft background is not a fault.
  const curve = new Float32Array(luma.length);
  for (let y = 1; y < height - 1; y++)
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x;
      curve[i] = Math.abs(4 * luma[i] - luma[i - 1] - luma[i + 1] - luma[i - width] - luma[i + width]);
    }
  curve.sort();

  const band = (from: number, to: number) => {
    let s = 0;
    const [a, b] = [Math.floor(from * height), Math.floor(to * height)];
    for (let i = a * width; i < b * width; i++) s += detail[i];
    return s / Math.max(1, (b - a) * width);
  };
  return {
    focus: findFocus(picture, detail),
    sharpness: Math.round(curve[Math.floor(curve.length * 0.99)] * 1000) / 1000,
    brightness: mean[0] * LUMA[0] + mean[1] * LUMA[1] + mean[2] * LUMA[2],
    mean,
    contrast: at(0.95) - at(0.05),
    palette: findPalette(picture),
    calm: band(0.02, 0.3) < band(0.7, 0.98) * 0.6 ? "top" : "bottom",
    hash: fingerprint(picture),
  };
}

/** How one picture is brought toward the rest of its set: per channel `out = gain · in ^ gamma`. */
export interface Correction {
  gain: [number, number, number];
  gamma: number;
}

const median = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

/**
 * Colour matching for a set of pictures. Brightness and white balance move part of the way toward
 * the set's middle, within limits, so a sunset stays a sunset and a night stays dark.
 */
export function matchColors(set: Array<Pick<PictureStats, "brightness" | "mean">>, amount = 0.5): Correction[] {
  if (set.length === 0) return [];
  const cast = (s: Pick<PictureStats, "mean">) => {
    const grey = (s.mean[0] + s.mean[1] + s.mean[2]) / 3;
    return s.mean.map((v) => Math.log(Math.max(0.02, v) / Math.max(0.02, grey)));
  };
  const casts = set.map(cast);
  const middle = [0, 1, 2].map((c) => median(casts.map((k) => k[c])));
  const bright = median(set.map((s) => Math.min(0.6, Math.max(0.3, s.brightness))));
  const limit = (v: number, by: number) => Math.min(by, Math.max(-by, v));
  return set.map((s, i) => {
    const now = Math.min(0.95, Math.max(0.05, s.brightness));
    const gamma = Math.exp(limit(Math.log(Math.log(bright) / Math.log(now)) * amount, 0.3));
    const shift = casts[i].map((k, c) => limit((middle[c] - k) * amount, 0.08));
    const level = (shift[0] + shift[1] + shift[2]) / 3;
    return {
      gamma: Math.round(gamma * 1000) / 1000,
      gain: shift.map((v) => Math.round(Math.exp(v - level) * 1000) / 1000) as [number, number, number],
    };
  });
}
