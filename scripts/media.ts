/**
 * Original test media, drawn by this script, so films and checks need no outside pictures:
 *   public/engine-media/ridge.png, ridge-depth.png   layered landscape and its exact depth map
 *   public/engine-media/loop.mp4                     a seamless 4 s loop
 *   public/engine-media/rotor.glb                    a small animated model
 *
 * Usage: pnpm media [ridge] [loop] [rotor]   (default: all, side by side)
 */
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { ROOT } from "./lib/remotion";

const OUT = path.join(ROOT, "public", "engine-media");
fs.mkdirSync(OUT, { recursive: true });

function ffmpeg(args: string[], input?: Buffer) {
  const r = spawnSync("ffmpeg", ["-y", "-v", "error", ...args], { input, maxBuffer: 1 << 28 });
  if (r.status !== 0) throw new Error(`ffmpeg: ${r.stderr}`);
}

const clamp = (x: number) => Math.min(1, Math.max(0, x));
const mix = (a: number[], b: number[], k: number) => a.map((v, i) => v + (b[i] - v) * k);
const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const hash = (i: number, seed: number) => {
  const s = Math.sin(i * 127.1 + seed * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
/** 1D fractal noise, for ridgelines. */
function ridge(x: number, seed: number, octaves: number) {
  let v = 0;
  let amp = 0.5;
  for (let o = 0; o < octaves; o++) {
    const i = Math.floor(x);
    v += amp * (hash(i, seed + o) + (hash(i + 1, seed + o) - hash(i, seed + o)) * smooth(0, 1, x - i));
    x *= 2.03;
    amp *= 0.5;
  }
  return v;
}

/** Dusk over seven ridges, with a low sun. Depth is written per layer, softened at the edges. */
function landscape() {
  const [w, h] = [1920, 1200];
  const color = Buffer.alloc(w * h * 3);
  const depth = Buffer.alloc(w * h);
  const sky = { top: [18, 16, 56], mid: [122, 54, 122], low: [255, 150, 92] };
  const near = [14, 10, 34];
  const layers = 7;
  const lines = Array.from({ length: layers }, (_, l) =>
    Float32Array.from(
      { length: w },
      (_, x) => 0.46 + l * 0.082 - ridge((x / w) * (3 + l * 1.3) + l * 9, l + 1, 7) * (0.27 - l * 0.012) + 0.1,
    ),
  );
  for (let y = 0; y < h; y++) {
    const v = y / h;
    for (let x = 0; x < w; x++) {
      const u = x / w;
      let c = v < 0.34 ? mix(sky.top, sky.mid, smooth(0, 0.34, v)) : mix(sky.mid, sky.low, smooth(0.34, 0.6, v));
      const sun = Math.hypot((u - 0.64) * (w / h), v - 0.43);
      c = mix(c, [255, 232, 190], 0.85 * Math.exp(-((sun / 0.19) ** 2)) + smooth(0.064, 0.06, sun));
      if (v < 0.36) {
        const star = hash(x * 7.3 + y * 1931.7, 5);
        if (star > 0.9993) c = mix(c, [255, 255, 255], (0.36 - v) * 2.6);
      }
      let d = 0;
      for (let l = 0; l < layers; l++) {
        const inside = clamp((v - lines[l][x]) * h);
        if (inside <= 0) continue;
        const k = (l + 1) / layers;
        const haze = mix(mix(sky.low, sky.mid, 0.45), near, k ** 0.75);
        // Mist gathers at the foot of each ridge.
        const lit = mix(haze, sky.low, 0.42 * (1 - k) * smooth(0, 0.2, v - lines[l][x]));
        c = mix(c, lit, inside);
        d = d + (0.12 + 0.88 * k - d) * inside;
      }
      const i = y * w + x;
      const n = (hash(i, 3) - 0.5) * 3;
      color.set(
        c.map((q) => Math.round(clamp((q + n) / 255) * 255)),
        i * 3,
      );
      depth[i] = Math.round(d * 255);
    }
  }
  const raw = (fmt: string) => ["-f", "rawvideo", "-pix_fmt", fmt, "-s", `${w}x${h}`, "-i", "-"];
  ffmpeg([...raw("rgb24"), path.join(OUT, "ridge.png")], color);
  // The blur turns each cliff in the depth map into a slope, so relief stretches instead of tearing.
  ffmpeg([...raw("gray"), "-vf", "gblur=sigma=5", path.join(OUT, "ridge-depth.png")], depth);
}

/** Interfering light waves; every term has a whole number of cycles in 4 s, so it loops. */
function loop() {
  const [w, h, fps, seconds] = [960, 540, 30, 4];
  const frames: Buffer[] = [];
  for (let f = 0; f < fps * seconds; f++) {
    const t = (f / (fps * seconds)) * Math.PI * 2;
    const px = Buffer.alloc(w * h * 3);
    for (let y = 0; y < h; y++) {
      const v = (y - h / 2) / h;
      for (let x = 0; x < w; x++) {
        const u = (x - w / 2) / h;
        const a = Math.sin(u * 9 + Math.sin(v * 5 + t) * 1.7 + t);
        const b = Math.sin(Math.hypot(u + 0.35 * Math.cos(t), v + 0.2 * Math.sin(t)) * 24 - t * 3);
        const line = Math.exp(-((a * 0.6 + b * 0.4) ** 2) * 26);
        const c = mix([6, 8, 22], mix([34, 211, 238], [191, 90, 242], clamp(u * 0.55 + 0.5)), line);
        px.set(c.map(Math.round), (y * w + x) * 3);
      }
    }
    frames.push(px);
  }
  ffmpeg(
    [
      "-f",
      "rawvideo",
      "-pix_fmt",
      "rgb24",
      "-s",
      `${w}x${h}`,
      "-r",
      String(fps),
      "-i",
      "-",
      "-c:v",
      "libx264",
      "-crf",
      "16",
      "-pix_fmt",
      "yuv420p",
      "-colorspace",
      "bt709",
      "-color_primaries",
      "bt709",
      "-color_trc",
      "bt709",
      path.join(OUT, "loop.mp4"),
    ],
    Buffer.concat(frames),
  );
}

/** A hub with twelve blades that fold and turn: one mesh per part, one looping clip. */
function rotor() {
  type Mesh = { position: number[]; normal: number[]; index: number[] };
  const box = (sx: number, sy: number, sz: number, cx: number, taper = 1): Mesh => {
    const m: Mesh = { position: [], normal: [], index: [] };
    const corner = (x: number, y: number, z: number) => {
      const k = x > 0 ? taper : 1;
      return [cx + (x * sx) / 2, (y * sy * k) / 2, (z * sz * k) / 2];
    };
    const faces: Array<[number[], number[][]]> = [
      [
        [0, 0, 1],
        [
          [-1, -1, 1],
          [1, -1, 1],
          [1, 1, 1],
          [-1, 1, 1],
        ],
      ],
      [
        [0, 0, -1],
        [
          [1, -1, -1],
          [-1, -1, -1],
          [-1, 1, -1],
          [1, 1, -1],
        ],
      ],
      [
        [1, 0, 0],
        [
          [1, -1, 1],
          [1, -1, -1],
          [1, 1, -1],
          [1, 1, 1],
        ],
      ],
      [
        [-1, 0, 0],
        [
          [-1, -1, -1],
          [-1, -1, 1],
          [-1, 1, 1],
          [-1, 1, -1],
        ],
      ],
      [
        [0, 1, 0],
        [
          [-1, 1, 1],
          [1, 1, 1],
          [1, 1, -1],
          [-1, 1, -1],
        ],
      ],
      [
        [0, -1, 0],
        [
          [-1, -1, -1],
          [1, -1, -1],
          [1, -1, 1],
          [-1, -1, 1],
        ],
      ],
    ];
    for (const [n, quad] of faces) {
      const base = m.position.length / 3;
      for (const [x, y, z] of quad) {
        m.position.push(...corner(x, y, z));
        m.normal.push(...n);
      }
      m.index.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
    return m;
  };
  /** Solid of revolution around Z from (radius, z) pairs. */
  const lathe = (profile: number[][], steps: number): Mesh => {
    const m: Mesh = { position: [], normal: [], index: [] };
    for (let s = 0; s < profile.length - 1; s++) {
      const [[r0, z0], [r1, z1]] = [profile[s], profile[s + 1]];
      const len = Math.hypot(r1 - r0, z1 - z0) || 1;
      const base = m.position.length / 3;
      for (let i = 0; i <= steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        const [c, d] = [Math.cos(a), Math.sin(a)];
        m.position.push(c * r0, d * r0, z0, c * r1, d * r1, z1);
        const [nr, nz] = [(z1 - z0) / len, -(r1 - r0) / len];
        m.normal.push(c * nr, d * nr, nz, c * nr, d * nr, nz);
        if (i < steps)
          m.index.push(
            base + i * 2,
            base + i * 2 + 2,
            base + i * 2 + 1,
            base + i * 2 + 1,
            base + i * 2 + 2,
            base + i * 2 + 3,
          );
      }
    }
    return m;
  };
  const chunks: Buffer[] = [];
  let bytes = 0;
  const bufferViews: object[] = [];
  const accessors: object[] = [];
  const push = (values: number[], type: string, width: number, integer = false) => {
    const data = integer ? Buffer.from(Uint16Array.from(values).buffer) : Buffer.from(Float32Array.from(values).buffer);
    const pad = Buffer.alloc((4 - (data.length % 4)) % 4);
    bufferViews.push({ buffer: 0, byteOffset: bytes, byteLength: data.length });
    const column = (a: number) => values.filter((_, i) => i % width === a);
    const bounds =
      type === "VEC3" || type === "SCALAR"
        ? {
            min: Array.from({ length: width }, (_, a) => Math.min(...column(a))),
            max: Array.from({ length: width }, (_, a) => Math.max(...column(a))),
          }
        : {};
    accessors.push({
      bufferView: bufferViews.length - 1,
      componentType: integer ? 5123 : 5126,
      count: values.length / width,
      type,
      ...bounds,
    });
    chunks.push(data, pad);
    bytes += data.length + pad.length;
    return accessors.length - 1;
  };
  const meshOf = (name: string, m: Mesh, material: number) => ({
    name,
    primitives: [
      {
        attributes: { POSITION: push(m.position, "VEC3", 3), NORMAL: push(m.normal, "VEC3", 3) },
        indices: push(m.index, "SCALAR", 1, true),
        material,
      },
    ],
  });
  const hub = lathe(
    [
      [0, 0.17],
      [0.13, 0.17],
      [0.19, 0.13],
      [0.21, 0],
      [0.19, -0.13],
      [0.13, -0.17],
      [0, -0.17],
    ],
    64,
  );
  const ring = lathe(
    [
      [1.0, 0.07],
      [1.06, 0.07],
      [1.09, 0.03],
      [1.09, -0.03],
      [1.06, -0.07],
      [1.0, -0.07],
      [0.98, 0],
      [1.0, 0.07],
    ],
    128,
  );
  const meshes = [
    meshOf("hub", hub, 1),
    meshOf("ring", ring, 1),
    meshOf("blade", box(0.74, 0.17, 0.018, 0.57, 0.72), 0),
  ];

  const blades = 12;
  const quat = (axis: "x" | "z", a: number) =>
    axis === "x" ? [Math.sin(a / 2), 0, 0, Math.cos(a / 2)] : [0, 0, Math.sin(a / 2), Math.cos(a / 2)];
  const nodes: object[] = [
    { name: "rotor", children: [1, 2, ...Array.from({ length: blades }, (_, i) => 3 + i * 2)] },
    { name: "hub", mesh: 0 },
    { name: "ring", mesh: 1 },
  ];
  for (let i = 0; i < blades; i++) {
    nodes.push(
      { name: `arm-${i}`, rotation: quat("z", (i / blades) * Math.PI * 2), children: [4 + i * 2] },
      { name: `blade-${i}`, mesh: 2, rotation: quat("x", 0.5) },
    );
  }
  const steps = 32;
  const times = push(
    Array.from({ length: steps + 1 }, (_, i) => (i / steps) * 4),
    "SCALAR",
    1,
  );
  const samplers: object[] = [];
  const channels: object[] = [];
  const animate = (node: number, values: number[]) => {
    samplers.push({ input: times, output: push(values, "VEC4", 4), interpolation: "LINEAR" });
    channels.push({ sampler: samplers.length - 1, target: { node, path: "rotation" } });
  };
  animate(0, Array.from({ length: steps + 1 }, (_, i) => quat("z", (i / steps) * Math.PI * 2)).flat());
  for (let b = 0; b < blades; b++) {
    animate(
      4 + b * 2,
      Array.from({ length: steps + 1 }, (_, i) =>
        quat("x", 0.55 + 0.75 * Math.sin((i / steps + b / blades) * Math.PI * 2)),
      ).flat(),
    );
  }
  const json = Buffer.from(
    JSON.stringify({
      asset: { version: "2.0", generator: "VeloraFrame scripts/media.ts" },
      scene: 0,
      scenes: [{ nodes: [0] }],
      nodes,
      meshes,
      materials: [
        {
          name: "blade",
          pbrMetallicRoughness: { baseColorFactor: [0.82, 0.84, 0.88, 1], metallicFactor: 1, roughnessFactor: 0.22 },
        },
        {
          name: "frame",
          pbrMetallicRoughness: { baseColorFactor: [0.05, 0.055, 0.07, 1], metallicFactor: 0.9, roughnessFactor: 0.35 },
        },
      ],
      animations: [{ name: "turn", samplers, channels }],
      accessors,
      bufferViews,
      buffers: [{ byteLength: bytes }],
    }),
  );
  const padded = Buffer.concat([json, Buffer.alloc((4 - (json.length % 4)) % 4, 0x20)]);
  const body = Buffer.concat(chunks);
  const header = (length: number, tag: number) => {
    const b = Buffer.alloc(8);
    b.writeUInt32LE(length, 0);
    b.writeUInt32LE(tag, 4);
    return b;
  };
  const top = Buffer.alloc(12);
  top.write("glTF", 0);
  top.writeUInt32LE(2, 4);
  top.writeUInt32LE(12 + 8 + padded.length + 8 + body.length, 8);
  fs.writeFileSync(
    path.join(OUT, "rotor.glb"),
    Buffer.concat([top, header(padded.length, 0x4e4f534a), padded, header(body.length, 0x004e4942), body]),
  );
}

const PARTS = { ridge: landscape, loop, rotor };
const wanted = process.argv.slice(2);

async function main() {
  if (wanted.length) {
    for (const name of wanted) {
      if (!(name in PARTS)) throw new Error(`Unknown part "${name}". Known: ${Object.keys(PARTS).join(", ")}`);
      PARTS[name as keyof typeof PARTS]();
    }
    return;
  }
  // Independent and CPU-bound: one process each.
  const run = (name: string) =>
    new Promise<void>((resolve, reject) => {
      const child = spawn(process.execPath, [...process.execArgv, process.argv[1], name], { stdio: "inherit" });
      child.on("exit", (code) => (code === 0 ? resolve() : reject(new Error(`${name} failed`))));
    });
  await Promise.all(Object.keys(PARTS).map(run));
  for (const f of fs.readdirSync(OUT))
    console.log(`public/engine-media/${f} ${(fs.statSync(path.join(OUT, f)).size / 1024).toFixed(0)} KB`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
