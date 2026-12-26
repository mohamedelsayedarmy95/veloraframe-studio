import * as THREE from "three";

export interface CardShape {
  width: number;
  height: number;
  /** Corner radius, world units. */
  radius: number;
  thickness: number;
  /** Total bend in degrees; positive curls the sides toward the viewer. */
  curve: number;
  /** Front-face grid, for relief and smooth bends. */
  segments: [number, number];
}

const CORNER = 14;

/**
 * A card: rounded front face (group 0) plus edge and back (group 1), optionally bent. The outline is
 * real geometry, so corners are anti-aliased by the renderer and cast correct shadows.
 */
export function cardGeometry({
  width: w,
  height: h,
  radius,
  thickness,
  curve,
  segments,
}: CardShape): THREE.BufferGeometry {
  const r = Math.min(Math.max(radius, 0), w / 2, h / 2);
  const columns: Array<{ x: number; top: number }> = [];
  if (r > 0) for (let k = 0; k < CORNER; k++) columns.push(corner(k / CORNER, -1));
  const inner = Math.max(1, segments[0]);
  for (let i = 0; i <= inner; i++) columns.push({ x: -w / 2 + r + ((w - 2 * r) * i) / inner, top: h / 2 });
  if (r > 0) for (let k = CORNER - 1; k >= 0; k--) columns.push(corner(k / CORNER, 1));

  function corner(k: number, side: -1 | 1) {
    const a = (k * Math.PI) / 2;
    return { x: side * (w / 2 - r + r * Math.cos(a)), top: h / 2 - r + r * Math.sin(a) };
  }

  const bend = (curve * Math.PI) / 180 / w;
  /** Point and normal on the bent sheet, `off` along the normal. */
  const place = (x: number, y: number, off: number) => {
    const a = x * bend;
    const px = Math.abs(bend) < 1e-6 ? x : Math.sin(a) / bend;
    const pz = Math.abs(bend) < 1e-6 ? 0 : (1 - Math.cos(a)) / bend;
    return { p: [px - Math.sin(a) * off, y, pz + Math.cos(a) * off], n: [-Math.sin(a), 0, Math.cos(a)] };
  };

  const position: number[] = [];
  const normal: number[] = [];
  const uv: number[] = [];
  const front: number[] = [];
  const rest: number[] = [];
  const vertex = (p: number[], n: number[], u: number, v: number) => {
    position.push(...p);
    normal.push(...n);
    uv.push(u, v);
    return position.length / 3 - 1;
  };

  const rows = Math.max(1, segments[1]);
  const face = (off: number, sign: 1 | -1, index: number[]) => {
    const base = position.length / 3;
    for (const { x, top } of columns) {
      for (let j = 0; j <= rows; j++) {
        const y = -top + (2 * top * j) / rows;
        const { p, n } = place(x, y, off);
        vertex(
          p,
          n.map((c) => c * sign),
          x / w + 0.5,
          y / h + 0.5,
        );
      }
    }
    for (let i = 0; i < columns.length - 1; i++) {
      for (let j = 0; j < rows; j++) {
        const a = base + i * (rows + 1) + j;
        const b = a + rows + 1;
        if (sign > 0) index.push(a, b, a + 1, b, b + 1, a + 1);
        else index.push(a, a + 1, b, b, a + 1, b + 1);
      }
    }
  };
  face(thickness / 2, 1, front);

  if (thickness > 0) {
    face(-thickness / 2, -1, rest);
    // Edge band: the outline, counter-clockwise from the bottom left.
    const outline: Array<[number, number]> = [
      ...columns.map(({ x, top }): [number, number] => [x, -top]),
      ...[...columns].reverse().map(({ x, top }): [number, number] => [x, top]),
    ];
    // A texture runs along the outline, at the same scale as on the faces.
    let along = 0;
    outline.forEach(([x0, y0], i) => {
      const [x1, y1] = outline[(i + 1) % outline.length];
      const len = Math.hypot(x1 - x0, y1 - y0);
      if (len < 1e-9) return;
      const flat: [number, number] = [(y1 - y0) / len, -(x1 - x0) / len];
      const ring = [
        [x0, y0, along / w],
        [x1, y1, (along + len) / w],
      ].map(([x, y, u]) => {
        const a = x * bend;
        const n = [flat[0] * Math.cos(a), flat[1], flat[0] * Math.sin(a)];
        return [
          vertex(place(x, y, thickness / 2).p, n, u, thickness / h),
          vertex(place(x, y, -thickness / 2).p, n, u, 0),
        ];
      });
      along += len;
      const [[a, b], [c, d]] = ring;
      rest.push(a, b, c, c, b, d);
    });
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex([...front, ...rest]);
  geometry.addGroup(0, front.length, 0);
  if (rest.length) geometry.addGroup(front.length, rest.length, 1);
  geometry.computeBoundingSphere();
  return geometry;
}
