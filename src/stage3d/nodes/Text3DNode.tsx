import React, { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { EvalContext } from "../../engine/time/animatable";
import { applyEase } from "../../engine/time/ease";
import { rng } from "../../engine/time/rng";
import { lengthToSeconds, resolveTimeRef } from "../../engine/time/timeRef";
import { useAsset } from "../assets";
import { applyMaterialAnimation, createMaterial, materialRecipe } from "../materials/library";
import { useSceneRuntime, useSceneUpdate } from "../runtime";
import type { Text3DNodeSpec } from "../schema";
import { buildText, textKey, textWidth, type TextPiece } from "./textGeometry";

/** Solid 3D lettering in any bundled typeface, Arabic included, with per-letter or per-word motion. */

const DEG = Math.PI / 180;

/** Order in which pieces start, as 0..1 of the whole stagger. */
function staggerOrder(count: number, from: "start" | "center" | "end" | "random", random: () => number): number[] {
  const last = Math.max(1, count - 1);
  const indices = Array.from({ length: count }, (_, i) => i);
  if (from === "start") return indices.map((i) => i / last);
  if (from === "end") return indices.map((i) => 1 - i / last);
  if (from === "center") return indices.map((i) => Math.abs(i - last / 2) / (last / 2));
  const shuffled = indices.map((i) => ({ i, k: random() })).sort((a, b) => a.k - b.k);
  return shuffled.reduce<number[]>((order, { i }, rank) => {
    order[i] = rank / last;
    return order;
  }, []);
}

/** How a piece looks `e` of the way in (0 = away, 1 = in place; springs may overshoot). */
function pose(style: NonNullable<Text3DNodeSpec["animate"]>["style"], e: number, side: number) {
  const away = 1 - e;
  const none = { move: [0, 0, 0], turn: [0, 0, 0], scale: 1 };
  switch (style) {
    case "rise":
      return { ...none, move: [0, -0.9 * away, 0], turn: [-80 * away, 0, 0], scale: Math.min(1, e * 1.6) };
    case "flip":
      return { ...none, turn: [0, 180 * away, 0], scale: Math.min(1, e * 1.4) };
    case "drop":
      return { ...none, move: [0, 0, 3.2 * away], turn: [0, 0, 14 * side * away], scale: 1 };
    case "spin":
      return { ...none, move: [0, 0.35 * away, 0], turn: [0, 360 * away * side, 0], scale: Math.max(0, e) };
    case "scatter":
      return {
        ...none,
        move: [1.6 * side * away, 1.1 * away, -2.4 * away],
        turn: [120 * away, 90 * side * away, 60 * away],
        scale: Math.min(1, Math.max(0, e * 1.3)),
      };
    case "scale":
      return { ...none, scale: Math.max(0, e) };
  }
}

export const Text3DNode: React.FC<{ spec: Text3DNodeSpec }> = ({ spec }) => {
  const { palette, seed, sceneId, fitScale } = useSceneRuntime();
  const shape = { ...spec, split: spec.animate?.split ?? "none" };
  const pieces = useAsset<TextPiece[]>(textKey(shape), () => buildText(shape));
  const material = useMemo(() => createMaterial(materialRecipe(spec.material, palette)), [spec.material, palette]);
  useEffect(() => () => material.dispose(), [material]);

  const size = useMemo(
    () =>
      pieces && spec.fit !== false ? spec.size * fitScale(spec, textWidth(pieces) * spec.size, spec.fit) : spec.size,
    [pieces, spec, fitScale],
  );
  const root = useRef<THREE.Group>(null);
  const order = useMemo(
    () =>
      pieces && spec.animate
        ? staggerOrder(pieces.length, spec.animate.from, rng(seed, sceneId, spec.id, "order"))
        : [],
    [pieces, spec.animate, spec.id, seed, sceneId],
  );

  useSceneUpdate((ctx: EvalContext) => {
    applyMaterialAnimation(material, spec.material, ctx);
    const { animate } = spec;
    if (!root.current || !pieces || !animate) return;
    const length = lengthToSeconds(animate.length, ctx.fps, ctx.grid);
    const spread = lengthToSeconds(animate.stagger, ctx.fps, ctx.grid) * Math.max(0, pieces.length - 1);
    const at = resolveTimeRef(animate.at, ctx);
    const out = animate.out === undefined ? null : resolveTimeRef(animate.out, ctx);
    root.current.children.forEach((piece, i) => {
      const delay = order[i] * spread;
      let e = ctx.t < at + delay ? 0 : applyEase(animate.ease, ctx.t - at - delay, length, ctx.fps);
      if (out !== null && ctx.t > out + delay) e = 1 - applyEase("smooth", ctx.t - out - delay, length * 0.7, ctx.fps);
      const p = pose(animate.style, e, i % 2 === 0 ? 1 : -1);
      const { center } = pieces[i];
      piece.visible = p.scale > 1e-3 && e > 1e-3;
      piece.position.set(center.x + p.move[0], center.y + p.move[1], center.z + p.move[2]);
      piece.rotation.set(p.turn[0] * DEG, p.turn[1] * DEG, p.turn[2] * DEG);
      piece.scale.setScalar(p.scale);
    });
  });

  if (!pieces) return null;
  return (
    <group ref={root} scale={size}>
      {pieces.map((p) => (
        <mesh key={p.index} geometry={p.geometry} material={material} position={p.center} castShadow receiveShadow />
      ))}
    </group>
  );
};
