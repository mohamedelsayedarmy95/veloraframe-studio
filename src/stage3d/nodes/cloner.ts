import { applyEase } from "../../engine/time/ease";
import { beatImpulse, secondsPerBeat } from "../../engine/time/beatGrid";
import { evalNumber, type EvalContext, type Vec3 } from "../../engine/time/animatable";
import { mulberry32, hashString } from "../../engine/time/rng";
import { lengthToSeconds, resolveTimeRef } from "../../engine/time/timeRef";
import type { ClonerNodeSpec } from "../schema";

/**
 * Clones and fields. A layout places the copies; each effector gives every copy a weight at time t
 * and applies its change by that much. Pure functions of (layout, t), so any frame stands alone.
 */

export interface CloneSlot {
  position: Vec3;
  /** Degrees, XYZ order. Turns a copy to face along the layout. */
  rotation: Vec3;
  /** 0..1 along the layout's order. */
  k: number;
  /** 0..1 distance from the layout's centre. */
  radius: number;
  /** Stable random numbers of this copy. */
  random: Vec3;
}

const DEG = 180 / Math.PI;

export function layoutClones(layout: ClonerNodeSpec["layout"], seed: number, key: string): CloneSlot[] {
  const slots: Array<{ position: Vec3; rotation: Vec3 }> = [];
  switch (layout.type) {
    case "grid": {
      const [nx, ny, nz] = layout.count;
      const [gx, gy, gz] = layout.gap;
      for (let y = 0; y < ny; y++)
        for (let z = 0; z < nz; z++)
          for (let x = 0; x < nx; x++) {
            const shift = layout.honeycomb && (ny > 1 ? y : z) % 2 ? 0.5 : 0;
            const pack = layout.honeycomb ? Math.sqrt(3) / 2 : 1;
            slots.push({
              position: [
                (x - (nx - 1) / 2 + shift) * gx,
                (y - (ny - 1) / 2) * gy * (ny > 1 ? pack : 1),
                (z - (nz - 1) / 2) * gz * (ny > 1 ? 1 : pack),
              ],
              rotation: [0, 0, 0],
            });
          }
      break;
    }
    case "ring":
      for (let i = 0; i < layout.count; i++) {
        const a = (i / layout.count) * layout.sweep * (Math.PI / 180);
        slots.push({
          position: [Math.cos(a) * layout.radius, Math.sin(a) * layout.radius, 0],
          rotation: [0, 0, a * DEG - 90],
        });
      }
      break;
    case "sphere": {
      const golden = Math.PI * (3 - Math.sqrt(5));
      for (let i = 0; i < layout.count; i++) {
        const y = 1 - (2 * (i + 0.5)) / layout.count;
        const r = Math.sqrt(1 - y * y);
        const a = i * golden;
        const n: Vec3 = [Math.cos(a) * r, y, Math.sin(a) * r];
        // Turns +Y outward: first tip back by the polar angle, then around Y.
        slots.push({ position: [n[0] * layout.radius, y * layout.radius, n[2] * layout.radius], rotation: outward(n) });
      }
      break;
    }
    case "helix":
      for (let i = 0; i < layout.count; i++) {
        const k = i / Math.max(1, layout.count - 1);
        const a = k * layout.turns * Math.PI * 2;
        slots.push({
          position: [Math.cos(a) * layout.radius, (k - 0.5) * layout.height, Math.sin(a) * layout.radius],
          rotation: [0, -a * DEG, 0],
        });
      }
      break;
  }
  const far = Math.max(1e-6, ...slots.map((s) => Math.hypot(...s.position)));
  const r = mulberry32(hashString(`${seed}/${key}/clones`));
  return slots.map((s, i) => ({
    ...s,
    k: i / Math.max(1, slots.length - 1),
    radius: Math.hypot(...s.position) / far,
    random: [r(), r(), r()],
  }));
}

/** XYZ Euler angles that turn +Y to the direction n. */
function outward([x, y, z]: Vec3): Vec3 {
  // R = Rx·Ry·Rz applied to +Y gives (−sin z, cos x cos z, sin x cos z) when Ry is 0.
  const rz = Math.asin(Math.max(-1, Math.min(1, -x)));
  return [Math.atan2(z, y) * DEG, 0, rz * DEG];
}

/** Smooth 3D value noise in −1..1. */
function valueNoise(x: number, y: number, z: number): number {
  const cell = (i: number, j: number, k: number) => {
    let h = Math.imul(i, 0x27d4eb2d) ^ Math.imul(j, 0x165667b1) ^ Math.imul(k, 0x9e3779b1);
    h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
    return ((h ^ (h >>> 13)) >>> 0) / 2147483647.5 - 1;
  };
  const [ix, iy, iz] = [Math.floor(x), Math.floor(y), Math.floor(z)];
  const s = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
  const [u, v, w] = [s(x - ix), s(y - iy), s(z - iz)];
  const mix = (a: number, b: number, k: number) => a + (b - a) * k;
  const plane = (k: number) =>
    mix(mix(cell(ix, iy, k), cell(ix + 1, iy, k), u), mix(cell(ix, iy + 1, k), cell(ix + 1, iy + 1, k), u), v);
  return mix(plane(iz), plane(iz + 1), w);
}

type Field = ClonerNodeSpec["effectors"][number]["field"];

/** The field's weight for every copy at time t. */
export function fieldWeights(field: Field, slots: CloneSlot[], ctx: EvalContext): Float32Array {
  const out = new Float32Array(slots.length);
  const abs = ctx.sceneStart + ctx.t;
  switch (field.type) {
    case "all":
      return out.fill(1);
    case "random":
      slots.forEach((s, i) => (out[i] = s.random[0] * 2 - 1));
      return out;
    case "wave":
      slots.forEach((s, i) => {
        const along = field.along === "radius" ? Math.hypot(...s.position) : s.position["xyz".indexOf(field.along)];
        out[i] = Math.sin(2 * Math.PI * (along / field.wavelength - abs * field.speed));
      });
      return out;
    case "noise":
      slots.forEach((s, i) => {
        const [x, y, z] = s.position;
        const f = field.frequency;
        out[i] = valueNoise(x * f + 17.3, y * f + 5.1, z * f + abs * field.speed);
      });
      return out;
    case "spectrum": {
      if (!ctx.audio) throw new Error('Cloner field "spectrum" needs audio.music.analysis.');
      const xs = slots.map((s) => s.position[0]);
      const [lo, hi] = [Math.min(...xs), Math.max(...xs)];
      slots.forEach((s, i) => {
        let band =
          field.along === "radius"
            ? s.radius
            : field.along === "order"
              ? s.k
              : (s.position[0] - lo) / Math.max(1e-6, hi - lo);
        if (field.mirror) band = Math.abs(band * 2 - 1);
        out[i] = ctx.audio!.spectrum(band, abs);
      });
      return out;
    }
    case "pulse": {
      // A ring of energy travels outward from the centre on every beat; it can still be on its way
      // when the next one starts, so recent beats are added up.
      const every = field.on === "downbeat" ? ctx.grid.beatsPerBar : 1;
      const period = secondsPerBeat(ctx.grid) * every;
      const since = (((abs - ctx.grid.offset) % period) + period) % period;
      const furthest = Math.max(...slots.map((s) => Math.hypot(...s.position)));
      const rings = Math.ceil((furthest + field.width * 3) / (field.speed * period)) + 1;
      slots.forEach((s, i) => {
        const d = Math.hypot(...s.position);
        for (let n = 0; n < rings; n++) {
          if (abs - since - n * period < ctx.grid.offset - 1e-6) break;
          const front = (since + n * period) * field.speed;
          out[i] += Math.exp(-(((d - front) / field.width) ** 2)) * Math.exp(-front / (furthest * 1.4 + 1e-6));
        }
      });
      return out;
    }
    case "beat": {
      const k = beatImpulse(ctx.grid, abs, {
        every: field.on === "downbeat" ? ctx.grid.beatsPerBar : 1,
        decay: lengthToSeconds(field.decay, ctx.fps, ctx.grid),
      });
      return out.fill(k);
    }
    case "progress": {
      // 1 before a copy's turn, 0 once it has arrived: the effector describes the hidden state.
      const at = resolveTimeRef(field.at, ctx);
      const length = lengthToSeconds(field.length, ctx.fps, ctx.grid);
      const spread = lengthToSeconds(field.spread, ctx.fps, ctx.grid);
      const nearest = Math.min(...slots.map((s) => s.radius));
      const from = field.order ?? (nearest > 0.9 ? "start" : "center");
      slots.forEach((s, i) => {
        const order = from === "center" ? s.radius : from === "random" ? s.random[1] : from === "end" ? 1 - s.k : s.k;
        const e = applyEase(field.ease, ctx.t - at - order * spread, length, ctx.fps);
        out[i] = field.out ? e : 1 - e;
      });
      return out;
    }
  }
}

export interface CloneState {
  move: Vec3;
  turn: Vec3;
  scale: Vec3;
  /** 0..1 toward the effectors' tint, and extra emitted light. */
  tint: number;
  glow: number;
}

/** Sums every effector over the resting layout. */
export function solveClones(spec: ClonerNodeSpec, slots: CloneSlot[], ctx: EvalContext): CloneState[] {
  const states = slots.map<CloneState>(() => ({
    move: [0, 0, 0],
    turn: [0, 0, 0],
    scale: [1, 1, 1],
    tint: 0,
    glow: 0,
  }));
  for (const effector of spec.effectors) {
    const strength = evalNumber(effector.strength, ctx);
    if (strength === 0) continue;
    const weights = fieldWeights(effector.field, slots, ctx);
    const perAxis = effector.field.type === "random";
    states.forEach((s, i) => {
      for (let a = 0; a < 3; a++) {
        const w = (perAxis ? slots[i].random[a] * 2 - 1 : weights[i]) * strength;
        s.move[a] += effector.move[a] * w;
        s.turn[a] += effector.turn[a] * w;
        // Scale stays uniform for a uniform change, also with per-axis randomness.
        s.scale[a] *= Math.max(0, 1 + effector.scale[a] * weights[i] * strength);
      }
      s.tint += effector.tint * weights[i] * strength;
      s.glow += effector.glow * weights[i] * strength;
    });
  }
  return states;
}
