import * as THREE from "three";
import { rng } from "../../engine/time/rng";

/**
 * Gobos: patterns a spotlight shines through, so light falls as window panes, blinds or foliage.
 * Drawn on the CPU from a fixed seed, with soft edges, like a slightly defocused theatre lamp.
 */
export const GOBOS = ["blinds", "window", "leaves", "slats", "rings"] as const;
export type Gobo = (typeof GOBOS)[number];

const SIZE = 512;
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** 1 inside |x| < half, with an edge `soft` wide. */
const bar = (x: number, half: number, soft: number) => 1 - smooth(half - soft, half + soft, Math.abs(x));

function pattern(kind: Gobo): (u: number, v: number) => number {
  switch (kind) {
    case "blinds":
      return (u, v) =>
        bar(u, 0.72, 0.05) *
        bar(v, 0.8, 0.05) *
        bar(((((v * 5.5) % 1) + 1) % 1) - 0.5, 0.3, 0.09) *
        (1 - bar(u + 0.02, 0.012, 0.012));
    case "window":
      return (u, v) =>
        bar(u, 0.6, 0.03) *
        bar(v, 0.78, 0.03) *
        (1 - bar(u, 0.035, 0.018)) *
        (1 - bar(v - 0.24, 0.035, 0.018)) *
        (1 - bar(v + 0.3, 0.035, 0.018));
    case "slats":
      return (u, v) => bar((((((u + v * 0.45) * 3.2) % 1) + 1) % 1) - 0.5, 0.24, 0.05);
    case "rings":
      return (u, v) => bar(((Math.hypot(u, v) * 5) % 1) - 0.5, 0.27, 0.08) * (1 - smooth(0.9, 1, Math.hypot(u, v)));
    case "leaves": {
      const r = rng(7, "gobo-leaves");
      const leaves = Array.from({ length: 90 }, () => ({
        x: r() * 2.4 - 1.2,
        y: r() * 2.4 - 1.2,
        a: r() * Math.PI,
        l: 0.13 + r() * 0.17,
        soft: 0.1 + r() * 0.35,
      }));
      return (u, v) => {
        let light = 1;
        for (const leaf of leaves) {
          const [dx, dy] = [u - leaf.x, v - leaf.y];
          const x = (dx * Math.cos(leaf.a) + dy * Math.sin(leaf.a)) / leaf.l;
          if (x < -1.3 || x > 1.3) continue;
          const y = (-dx * Math.sin(leaf.a) + dy * Math.cos(leaf.a)) / (leaf.l * 0.38);
          light *= smooth(1 - leaf.soft, 1 + leaf.soft, Math.abs(y) + x * x);
        }
        return light;
      };
    }
  }
}

const cache = new Map<Gobo, THREE.DataTexture>();

export function goboTexture(kind: Gobo): THREE.DataTexture {
  const known = cache.get(kind);
  if (known) return known;
  const at = pattern(kind);
  const data = new Uint8Array(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++) {
      const i = (y * SIZE + x) * 4;
      data.fill(Math.round(at(((x + 0.5) / SIZE) * 2 - 1, ((y + 0.5) / SIZE) * 2 - 1) * 255), i, i + 3);
      data[i + 3] = 255;
    }
  const texture = new THREE.DataTexture(data, SIZE, SIZE, THREE.RGBAFormat);
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  cache.set(kind, texture);
  return texture;
}
