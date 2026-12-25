/**
 * Outlines from coverage. The browser shapes and draws the text (so Arabic joins, ligatures and
 * kerning are exactly right); this turns the drawn pixels back into clean vector outlines with
 * sub-pixel accuracy, ready to extrude. Pure functions: no DOM, no three.js.
 */

export type Point = [number, number];
/** One filled area with its holes. Outer outlines run counter-clockwise (y up). */
export interface Region {
  outline: Point[];
  holes: Point[][];
}

/**
 * Closed iso-lines of a coverage field (0..1, row 0 at the top) at level 0.5, by marching squares.
 * The field must be empty along its border. Returned y points down, like the field.
 */
export function traceField(field: ArrayLike<number>, width: number, height: number, level = 0.5): Point[][] {
  // Every crossing sits on one grid edge, so an edge id identifies a point exactly.
  const points = new Map<number, Point>();
  const next = new Map<number, number>();
  const at = (x: number, y: number) => field[y * width + x];
  const cross = (x: number, y: number, vertical: boolean): number => {
    const id = (y * width + x) * 2 + (vertical ? 1 : 0);
    if (!points.has(id)) {
      const a = at(x, y);
      const b = vertical ? at(x, y + 1) : at(x + 1, y);
      const k = (level - a) / (b - a);
      points.set(id, vertical ? [x, y + k] : [x + k, y]);
    }
    return id;
  };
  for (let y = 0; y < height - 1; y++) {
    for (let x = 0; x < width - 1; x++) {
      const tl = at(x, y) >= level ? 8 : 0;
      const tr = at(x + 1, y) >= level ? 4 : 0;
      const br = at(x + 1, y + 1) >= level ? 2 : 0;
      const bl = at(x, y + 1) >= level ? 1 : 0;
      const code = tl | tr | br | bl;
      if (code === 0 || code === 15) continue;
      const top = () => cross(x, y, false);
      const bottom = () => cross(x, y + 1, false);
      const left = () => cross(x, y, true);
      const right = () => cross(x + 1, y, true);
      // Each segment keeps the filled side on the same hand, so loops link up head to tail.
      const link = (from: number, to: number) => next.set(from, to);
      const joined =
        code === 5 || code === 10 ? (at(x, y) + at(x + 1, y) + at(x + 1, y + 1) + at(x, y + 1)) / 4 >= level : false;
      switch (code) {
        case 1:
          link(left(), bottom());
          break;
        case 2:
          link(bottom(), right());
          break;
        case 3:
          link(left(), right());
          break;
        case 4:
          link(right(), top());
          break;
        case 5:
          if (joined) {
            link(left(), top());
            link(right(), bottom());
          } else {
            link(left(), bottom());
            link(right(), top());
          }
          break;
        case 6:
          link(bottom(), top());
          break;
        case 7:
          link(left(), top());
          break;
        case 8:
          link(top(), left());
          break;
        case 9:
          link(top(), bottom());
          break;
        case 10:
          if (joined) {
            link(top(), right());
            link(bottom(), left());
          } else {
            link(top(), left());
            link(bottom(), right());
          }
          break;
        case 11:
          link(top(), right());
          break;
        case 12:
          link(right(), left());
          break;
        case 13:
          link(right(), bottom());
          break;
        case 14:
          link(bottom(), left());
          break;
      }
    }
  }
  const loops: Point[][] = [];
  while (next.size) {
    const first = next.keys().next().value!;
    const loop: Point[] = [];
    let id: number | undefined = first;
    while (id !== undefined && next.has(id)) {
      loop.push(points.get(id)!);
      const to: number = next.get(id)!;
      next.delete(id);
      id = to;
    }
    if (loop.length > 2) loops.push(loop);
  }
  return loops;
}

/** Ramer–Douglas–Peucker on a closed loop: drops points that lie within `tolerance` of the outline. */
export function simplifyLoop(loop: Point[], tolerance: number): Point[] {
  if (loop.length < 4) return loop;
  // Anchor at the two points farthest apart along x: they are always on the outline's hull.
  let a = 0;
  let b = 0;
  loop.forEach((p, i) => {
    if (p[0] < loop[a][0]) a = i;
    if (p[0] > loop[b][0]) b = i;
  });
  const n = loop.length;
  const keep = new Uint8Array(n);
  keep[a] = keep[b] = 1;
  const stack: Array<[number, number]> = [
    [a, b > a ? b : b + n],
    [b, a > b ? a : a + n],
  ];
  while (stack.length) {
    const [i, j] = stack.pop()!;
    const [x0, y0] = loop[i % n];
    const [x1, y1] = loop[j % n];
    const len = Math.hypot(x1 - x0, y1 - y0) || 1e-9;
    let worst = tolerance;
    let at = -1;
    for (let k = i + 1; k < j; k++) {
      const [x, y] = loop[k % n];
      const d = Math.abs((x1 - x0) * (y0 - y) - (x0 - x) * (y1 - y0)) / len;
      if (d > worst) {
        worst = d;
        at = k;
      }
    }
    if (at < 0) continue;
    keep[at % n] = 1;
    stack.push([i, at], [at, j]);
  }
  return loop.filter((_, i) => keep[i]);
}

/**
 * Pixels cut every sharp corner with a tiny diagonal. Where one short edge joins two long ones at an
 * angle, puts back the corner their lines meet at.
 */
export function sharpenCorners(loop: Point[], cut: number): Point[] {
  const out: Point[] = [];
  const n = loop.length;
  const len = (i: number) => Math.hypot(loop[(i + 1) % n][0] - loop[i % n][0], loop[(i + 1) % n][1] - loop[i % n][1]);
  let skipFirst = false;
  for (let i = 0; i < n; i++) {
    const [p0, p1, p2, p3] = [loop[(i + n - 1) % n], loop[i], loop[(i + 1) % n], loop[(i + 2) % n]];
    if (n > 5 && len(i) <= cut && len(i + n - 1) > cut * 2.5 && len(i + 1) > cut * 2.5) {
      const [ax, ay, bx, by] = [p1[0] - p0[0], p1[1] - p0[1], p3[0] - p2[0], p3[1] - p2[1]];
      const det = ax * by - ay * bx;
      const turn = Math.abs(det) / (Math.hypot(ax, ay) * Math.hypot(bx, by));
      if (turn > 0.5) {
        const k = ((p2[0] - p1[0]) * by - (p2[1] - p1[1]) * bx) / det;
        out.push([p1[0] + ax * k, p1[1] + ay * k]);
        if (i === n - 1) skipFirst = true;
        i++; // the edge's second point is gone too
        continue;
      }
    }
    out.push(p1);
  }
  return skipFirst ? out.slice(1) : out;
}

export function signedArea(loop: Point[]): number {
  let sum = 0;
  loop.forEach(([x, y], i) => {
    const [nx, ny] = loop[(i + 1) % loop.length];
    sum += x * ny - nx * y;
  });
  return sum / 2;
}

export function contains(loop: Point[], [x, y]: Point): boolean {
  let inside = false;
  for (let i = 0, j = loop.length - 1; i < loop.length; j = i++) {
    const [xi, yi] = loop[i];
    const [xj, yj] = loop[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** Sorts loops into filled areas and the holes inside them, at any nesting depth. */
export function toRegions(loops: Point[][]): Region[] {
  const depth = loops.map((loop, i) => loops.filter((other, j) => i !== j && contains(other, loop[0])).length);
  const oriented = (loop: Point[], ccw: boolean) => (signedArea(loop) > 0 === ccw ? loop : [...loop].reverse());
  const regions = loops.flatMap((loop, i) =>
    depth[i] % 2 === 0 ? [{ depth: depth[i], outline: oriented(loop, true), holes: [] as Point[][] }] : [],
  );
  loops.forEach((loop, i) => {
    if (depth[i] % 2 === 0) return;
    regions.find((r) => r.depth === depth[i] - 1 && contains(r.outline, loop[0]))?.holes.push(oriented(loop, false));
  });
  return regions.map(({ outline, holes }) => ({ outline, holes }));
}
