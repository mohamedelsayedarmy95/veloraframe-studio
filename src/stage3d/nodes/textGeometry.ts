import * as THREE from "three";
import { directionOf, hasArabic, textUnits } from "../../layer2d/text/arabic";
import { ARABIC_FAMILY, FONT_FAMILIES, loadArabicFont, loadLocalFonts } from "../../typography/localFonts";
import type { Text3DNodeSpec } from "../schema";
import { sharpenCorners, simplifyLoop, toRegions, traceField, type Point, type Region } from "./contours";

/** One piece of 3D text that moves on its own: a letter, a word or the whole block. */
export interface TextPiece {
  /** Extruded letters, centred on `center`. Units: 1 = the text's `size`. */
  geometry: THREE.BufferGeometry;
  center: THREE.Vector3;
  /** Reading position, 0 to pieces − 1. */
  index: number;
}

export type TextShape = Pick<
  Text3DNodeSpec,
  "content" | "font" | "weight" | "depth" | "bevel" | "align" | "lineHeight" | "tracking"
> & {
  split: "none" | "word" | "letter";
};

/** Drawing size of one em. Large enough that traced curves are smooth in a full-frame close-up. */
const EM = 360;
const PAD = 8;

const graphemes = (text: string) =>
  [...new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(text)].map((s) => s.segment);

/** Draws `text` and traces it. Origin at the pen position on the baseline, y up, in ems. */
function traceText(ctx: CanvasRenderingContext2D, text: string, setFont: () => void): Region[] {
  setFont();
  const m = ctx.measureText(text);
  const left = Math.ceil(m.actualBoundingBoxLeft) + PAD;
  const top = Math.ceil(m.actualBoundingBoxAscent) + PAD;
  const width = left + Math.ceil(m.actualBoundingBoxRight) + PAD;
  const height = top + Math.ceil(m.actualBoundingBoxDescent) + PAD;
  if (!(width > 2 * PAD) || !(height > 2 * PAD)) return [];
  ctx.canvas.width = width;
  ctx.canvas.height = height;
  setFont(); // resizing a canvas resets its state
  ctx.fillText(text, left, top);
  const { data } = ctx.getImageData(0, 0, width, height);
  const field = new Float32Array(width * height);
  for (let i = 0; i < field.length; i++) field[i] = data[i * 4 + 3] / 255;
  const loops = traceField(field, width, height)
    .map((loop) =>
      sharpenCorners(simplifyLoop(loop, 0.14), 1.6).map(
        ([x, y]): Point => [(x + 0.5 - left) / EM, (top - y - 0.5) / EM],
      ),
    )
    .filter((loop) => loop.length > 2);
  return toRegions(loops);
}

/** Edges meeting at less than this angle belong to one curve and are shaded as one. */
const CREASE = Math.cos(0.6);
const BEVEL_STEPS = 5;

/**
 * Solid letters from outlines: flat faces, smooth curved sides, sharp corners. The bevel is cut into
 * the letter, so its size and its joins stay true.
 */
export function extrudeRegions(regions: Region[], depth: number, bevel: number): THREE.BufferGeometry | null {
  if (!regions.length) return null;
  const position: number[] = [];
  const normal: number[] = [];
  const index: number[] = [];
  const push = (x: number, y: number, z: number, nx: number, ny: number, nz: number) => {
    position.push(x, y, z);
    normal.push(nx, ny, nz);
    return position.length / 3 - 1;
  };
  const half = depth / 2;
  // From the front face's rim over the bevel, down the side and to the back rim.
  const rim = Array.from({ length: BEVEL_STEPS + 1 }, (_, i) => (i / BEVEL_STEPS) * (Math.PI / 2)).map((a) => ({
    inset: bevel * (1 - Math.sin(a)),
    z: half - bevel * (1 - Math.cos(a)),
    flat: Math.sin(a),
    up: Math.cos(a),
  }));
  const profile =
    bevel > 0
      ? [...rim, ...[...rim].reverse().map((r) => ({ ...r, z: -r.z, up: -r.up }))]
      : [half, -half].map((z) => ({ inset: 0, z, flat: 1, up: 0 }));

  for (const { outline, holes } of regions) {
    const loops = [outline, ...holes].map((loop) => {
      const n = loop.length;
      // Outward normal of each edge: the filled side is on the left of every loop.
      const edges = loop.map(([x, y], i) => {
        const [nx, ny] = loop[(i + 1) % n];
        const len = Math.hypot(nx - x, ny - y) || 1;
        return [(ny - y) / len, -(nx - x) / len];
      });
      const miter = loop.map((_, i) => {
        const [a, b] = [edges[(i + n - 1) % n], edges[i]];
        const k = 1 / Math.max(0.35, 1 + a[0] * b[0] + a[1] * b[1]);
        return [(a[0] + b[0]) * k, (a[1] + b[1]) * k];
      });
      return { loop, edges, miter };
    });

    const faces = THREE.ShapeUtils.triangulateShape(
      outline.map(([x, y]) => new THREE.Vector2(x, y)),
      holes.map((hole) => hole.map(([x, y]) => new THREE.Vector2(x, y))),
    );
    for (const side of [1, -1]) {
      const base = position.length / 3;
      for (const { loop, miter } of loops)
        loop.forEach(([x, y], i) => push(x - miter[i][0] * bevel, y - miter[i][1] * bevel, side * half, 0, 0, side));
      for (const [a, b, c] of faces)
        index.push(...(side > 0 ? [base + a, base + b, base + c] : [base + a, base + c, base + b]));
    }

    for (const { loop, edges, miter } of loops) {
      const n = loop.length;
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        /** The side's direction at one end of this edge: shared with the neighbour along a curve. */
        const shade = (neighbour: number[]) => {
          const own = edges[i];
          if (own[0] * neighbour[0] + own[1] * neighbour[1] < CREASE) return own;
          const [x, y] = [own[0] + neighbour[0], own[1] + neighbour[1]];
          const len = Math.hypot(x, y) || 1;
          return [x / len, y / len];
        };
        const ends = [
          { p: loop[i], m: miter[i], n: shade(edges[(i + n - 1) % n]) },
          { p: loop[j], m: miter[j], n: shade(edges[j]) },
        ];
        const base = position.length / 3;
        for (const r of profile)
          for (const e of ends)
            push(e.p[0] - e.m[0] * r.inset, e.p[1] - e.m[1] * r.inset, r.z, e.n[0] * r.flat, e.n[1] * r.flat, r.up);
        for (let s = 0; s < profile.length - 1; s++) {
          const a = base + s * 2;
          index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
        }
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
  geometry.setIndex(index);
  return geometry;
}

export async function buildText(shape: TextShape): Promise<TextPiece[]> {
  const arabic = hasArabic(shape.content);
  await Promise.all([loadLocalFonts(document), arabic ? loadArabicFont(document) : null]);
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  const family = arabic ? `${ARABIC_FAMILY}, ${FONT_FAMILIES[shape.font]}` : FONT_FAMILIES[shape.font];
  const setFont = (dir: "rtl" | "ltr") => () => {
    ctx.font = `${shape.weight} ${EM}px ${family}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.direction = dir;
  };
  const measure = (text: string, dir: "rtl" | "ltr") => {
    setFont(dir)();
    return ctx.measureText(text).width / EM;
  };

  const base = directionOf(shape.content);
  const lineHeight = shape.lineHeight ?? (arabic ? 1.45 : 1.05);
  const placed: Array<{ regions: Region[]; line: number }> = [];
  const shift = (regions: Region[], x: number, y: number): Region[] => {
    const move = (loop: Point[]) => loop.map(([px, py]): Point => [px + x, py + y]);
    return regions.map((r) => ({ outline: move(r.outline), holes: r.holes.map(move) }));
  };

  shape.content.split("\n").forEach((line, li) => {
    const units = textUnits(line);
    const space = measure(" ", base) + shape.tracking;
    // Tracking would cut Arabic joins, so it only applies to left-to-right words.
    const words = units.map((u) => {
      const letters = graphemes(u.text);
      const track = u.dir === "ltr" ? shape.tracking : 0;
      // Pen positions from whole-prefix widths keep the font's kerning.
      const offsets = letters.map(
        (c, i) => measure(letters.slice(0, i + 1).join(""), u.dir) - measure(c, u.dir) + i * track,
      );
      return { ...u, letters, offsets, track, width: measure(u.text, u.dir) + Math.max(0, letters.length - 1) * track };
    });
    const total = words.reduce((sum, w) => sum + w.width, 0) + Math.max(0, words.length - 1) * space;
    const start = shape.align === "center" ? -total / 2 : shape.align === "left" ? 0 : -total;
    let pen = base === "rtl" ? start + total : start;
    for (const w of words) {
      const x = base === "rtl" ? pen - w.width : pen;
      pen += (base === "rtl" ? -1 : 1) * (w.width + space);
      const y = -li * lineHeight;
      // Arabic letters are joined: a word is the smallest piece that can move.
      if (w.dir === "ltr" && (shape.split === "letter" || w.track !== 0)) {
        const drawn = w.letters.map((c, i) => shift(traceText(ctx, c, setFont("ltr")), x + w.offsets[i], y));
        if (shape.split === "letter") drawn.forEach((regions) => placed.push({ regions, line: li }));
        else placed.push({ regions: drawn.flat(), line: li });
      } else placed.push({ regions: shift(traceText(ctx, w.text, setFont(w.dir)), x, y), line: li });
    }
  });

  const groups = shape.split === "none" ? [placed.flatMap((p) => p.regions)] : placed.map((p) => p.regions);
  const pieces = groups.flatMap((regions) => {
    const geometry = extrudeRegions(regions, shape.depth, shape.bevel);
    return geometry ? [geometry] : [];
  });
  if (!pieces.length) throw new Error(`3D text "${shape.content}" has nothing to draw.`);

  // Centre the block vertically on what is actually drawn, not on font metrics.
  const block = new THREE.Box3();
  pieces.forEach((g) => {
    g.computeBoundingBox();
    block.union(g.boundingBox!);
  });
  const middle = (block.min.y + block.max.y) / 2;
  return pieces.map((geometry, index) => {
    const center = geometry.boundingBox!.getCenter(new THREE.Vector3());
    geometry.translate(-center.x, -center.y, -center.z);
    geometry.computeBoundingSphere();
    geometry.computeBoundingBox();
    return { geometry, center: center.setY(center.y - middle), index };
  });
}

/** Width of the whole text, in ems. */
export function textWidth(pieces: TextPiece[]): number {
  const box = new THREE.Box3();
  for (const { geometry, center } of pieces) {
    geometry.computeBoundingBox();
    box.union(geometry.boundingBox!.clone().translate(center));
  }
  return box.max.x - box.min.x;
}

export const textKey = (shape: TextShape) =>
  `text ${JSON.stringify([shape.content, shape.font, shape.weight, shape.depth, shape.bevel, shape.align, shape.lineHeight, shape.tracking, shape.split])}`;
