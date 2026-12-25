import { createContext, useContext, useLayoutEffect, useRef } from "react";
import type * as THREE from "three";
import type { EvalContext } from "../engine/time/animatable";
import type { NodeSpec, Palette } from "./schema";

/**
 * Per-scene runtime. Components build GPU objects once, then register an update that writes the
 * state for a given time. The stage calls every update right before it draws, as often as it needs:
 * once for a normal frame, several times at fractional times for motion blur. Nothing animates
 * through React props, so one React render can produce many sub-frame samples.
 */
export interface SceneRuntime {
  sceneId: string;
  /** Absolute seconds. */
  sceneStart: number;
  sceneLength: number;
  markers: Readonly<Record<string, number>>;
  nodes: NodeSpec[];
  palette: Palette;
  seed: number;
  /** Drawing-buffer size, pixels. */
  resolution: THREE.Vector2;
  camera: THREE.PerspectiveCamera;
  /** How much a node this wide must shrink to span at most `share` of the picture (see nodes/fit.ts). */
  fitScale: (node: NodeSpec, width: number, share: number) => number;
  /** The scene's real lights, by their index in the spec. */
  lights: Map<number, THREE.Light>;
  updates: Set<SceneUpdate>;
  /** Extra pictures of the scene drawn before the main one, such as a mirror floor's reflection. */
  prepasses: Set<ScenePrepass>;
}

export interface ScenePrepass {
  run: (gl: THREE.WebGLRenderer, scene: THREE.Scene) => void;
}

export interface SceneUpdate {
  run: (ctx: EvalContext) => void;
}

export const SceneRuntimeContext = createContext<SceneRuntime | null>(null);

export function useSceneRuntime(): SceneRuntime {
  const runtime = useContext(SceneRuntimeContext);
  if (!runtime) throw new Error("useSceneRuntime() must be used inside a stage scene.");
  return runtime;
}

/** Registers `update` for the life of the component. It always runs the latest closure. */
export function useSceneUpdate(update: (ctx: EvalContext) => void) {
  const { updates } = useSceneRuntime();
  const latest = useRef(update);
  latest.current = update;
  useLayoutEffect(() => {
    const entry: SceneUpdate = { run: (ctx) => latest.current(ctx) };
    updates.add(entry);
    return () => void updates.delete(entry);
  }, [updates]);
}
