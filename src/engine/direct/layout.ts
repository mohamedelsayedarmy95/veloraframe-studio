import type { FrameWindow } from "../../stage3d/nodes/frame";

/** Where pictures go in the frame. Windows are fractions of the frame; `frameAspect` is its width / height. */
export type Window = Pick<FrameWindow, "x" | "y" | "w" | "h">;

/** Share of a picture that stays visible when it fills a window: 1 is a perfect match. */
export const keptShare = (pictureAspect: number, windowAspect: number) =>
  Math.min(pictureAspect / windowAspect, windowAspect / pictureAspect);

/** Below this a picture is shown whole, over a soft copy of itself, instead of being cut to fill. */
export const FILL_LIMIT = 0.55;

export const aspectOfWindow = (w: Window, frameAspect: number) => (w.w / w.h) * frameAspect;

/** The largest window of a picture's own shape inside `area`. */
export function contain(pictureAspect: number, area: Window, frameAspect: number): Window {
  const room = aspectOfWindow(area, frameAspect);
  const w = room > pictureAspect ? (area.w * pictureAspect) / room : area.w;
  const h = room > pictureAspect ? area.h : (area.h * room) / pictureAspect;
  return { x: area.x + (area.w - w) / 2, y: area.y + (area.h - h) / 2, w, h };
}

export interface Split {
  windows: Window[];
  /** Panels stand side by side, or lie on top of each other. */
  flow: "row" | "column";
}

/** `sizes` cut a band into parts with a gap between them. */
function bands(sizes: number[], gap: number): Array<[number, number]> {
  const total = sizes.reduce((a, b) => a + b, 0);
  const room = 1 - gap * (sizes.length - 1);
  let at = 0;
  return sizes.map((s) => {
    const size = (s / total) * room;
    const start = at;
    at += size + gap;
    return [start, size];
  });
}

/** Divides the frame between two or three pictures in the way that cuts the least off them. */
export function split(pictures: number[], frameAspect: number, gap = 0.008): Split {
  const gx = gap / frameAspect;
  const all: Split[] = [];
  const equal = pictures.map(() => 1);
  // Every picture gets room for its shape, but none becomes a sliver.
  const soft = (v: number) => Math.min(1.6, Math.max(0.7, v));
  for (const sizes of [equal, pictures.map(soft)])
    all.push({ flow: "row", windows: bands(sizes, gx).map(([x, w]) => ({ x, y: 0, w, h: 1 })) });
  for (const sizes of [equal, pictures.map((p) => soft(1 / p))])
    all.push({ flow: "column", windows: bands(sizes, gap).map(([y, h]) => ({ x: 0, y, w: 1, h })) });
  if (pictures.length === 3) {
    for (const lead of [0.5, 0.6]) {
      const [[, a], [x, b]] = bands([lead, 1 - lead], gx);
      const [[, c], [y, d]] = bands([1, 1], gap);
      all.push({
        flow: "row",
        windows: [
          { x: 0, y: 0, w: a, h: 1 },
          { x, y: 0, w: b, h: c },
          { x, y, w: b, h: d },
        ],
      });
      const [[, e], [y2, f]] = bands([lead, 1 - lead], gap);
      const [[, g], [x2, h]] = bands([1, 1], gx);
      all.push({
        flow: "column",
        windows: [
          { x: 0, y: 0, w: 1, h: e },
          { x: 0, y: y2, w: g, h: f },
          { x: x2, y: y2, w: h, h: f },
        ],
      });
    }
  }
  const worth = (s: Split) => {
    const kept = s.windows.map((w, i) => keptShare(pictures[i], aspectOfWindow(w, frameAspect)));
    return kept.reduce((a, b) => a + b, 0) / kept.length + Math.min(...kept) * 0.5;
  };
  return all.reduce((best, s) => (worth(s) > worth(best) + 1e-9 ? s : best));
}

/** An even grid of `count` cells whose shape suits the pictures. */
export function grid(pictures: number[], frameAspect: number, gap = 0.008): Window[] {
  const count = pictures.length;
  let best: { cols: number; rows: number; worth: number } | undefined;
  for (let cols = 1; cols <= count; cols++) {
    if (count % cols) continue;
    const rows = count / cols;
    const cell = (frameAspect * rows) / cols;
    const worth = pictures.reduce((a, p) => a + keptShare(p, cell), 0);
    if (!best || worth > best.worth) best = { cols, rows, worth };
  }
  const { cols, rows } = best!;
  const xs = bands(Array<number>(cols).fill(1), gap / frameAspect);
  const ys = bands(Array<number>(rows).fill(1), gap);
  return ys.flatMap(([y, h]) => xs.map(([x, w]) => ({ x, y, w, h })));
}
