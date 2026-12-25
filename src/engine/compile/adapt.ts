import type { AspectId } from "../../stage3d/schema";
import type { FilmSpecInput } from "../schema/film";

type Scene = FilmSpecInput["timeline"][number];
type Patches = Record<string, object> | undefined;

/** Lays `patches` over the items with those ids. Ids that match nothing are reported. */
function patchById<T extends { id?: string }>(items: T[], patches: Patches, path: string, issues: string[]): T[] {
  if (!patches) return items;
  for (const id of Object.keys(patches)) {
    if (!items.some((item) => item.id === id)) issues.push(`${path}.${id}: nothing in this scene has the id "${id}".`);
  }
  return items.map((item) =>
    item.id !== undefined && item.id in patches ? { ...item, ...patches[item.id], id: item.id } : item,
  );
}

/**
 * The film as it is meant for one frame shape: every scene's `adapt[aspect]` laid over the scene.
 * Fields named there replace the scene's own; everything else stays.
 */
export function adaptFilm(input: FilmSpecInput, aspect: AspectId): { film: FilmSpecInput; issues: string[] } {
  const issues: string[] = [];
  const timeline = input.timeline.map((scene, i): Scene => {
    const { adapt, ...rest } = scene;
    const change = adapt?.[aspect];
    if (!change) return rest;
    const path = `timeline.${i}.adapt.${aspect}`;
    return {
      ...rest,
      camera: change.camera ? { distance: 5, ...rest.camera, ...change.camera } : rest.camera,
      world: change.nodes
        ? { ...rest.world, nodes: patchById(rest.world?.nodes ?? [], change.nodes, `${path}.nodes`, issues) }
        : rest.world,
      overlay: change.overlay ? patchById(rest.overlay ?? [], change.overlay, `${path}.overlay`, issues) : rest.overlay,
    };
  });
  return { film: { ...input, timeline }, issues };
}
