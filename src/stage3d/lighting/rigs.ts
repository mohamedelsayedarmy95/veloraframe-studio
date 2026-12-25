import * as THREE from "three";
import { resolveColor } from "../plan";
import type { LightingSpec, Palette } from "../schema";

/**
 * Studio lighting as data. Each rig is a set of emissive "lightformer" panels placed around the
 * subject; the panels are rendered once into a prefiltered (PMREM) environment map, which drives
 * reflections and image-based lighting on every physical material. Strip lights trace the razor
 * highlights on metal edges; softboxes give broad, controlled reflections on glass.
 */

interface Panel {
  size: [number, number];
  position: [number, number, number];
  /** Hex or palette role. */
  color: string;
  intensity: number;
}

const RIGS: Record<LightingSpec["rig"], Panel[]> = {
  stripRim: [
    { size: [0.5, 9], position: [-5, 1, -3], color: "#ffffff", intensity: 9 },
    { size: [0.5, 9], position: [5, 1, -3], color: "#ffffff", intensity: 9 },
    { size: [6, 6], position: [0, 7, 0.5], color: "#ffffff", intensity: 2.4 },
    { size: [4, 2.5], position: [0, 0.5, 7], color: "#ffffff", intensity: 0.35 },
    { size: [12, 0.25], position: [0, -2.5, -6], color: "palette.accent", intensity: 2.5 },
  ],
  studioSoftbox: [
    { size: [4, 4], position: [-5, 3, 4], color: "#fff6ea", intensity: 4.5 },
    { size: [7, 7], position: [0, 7, 0], color: "#ffffff", intensity: 2.8 },
    { size: [3, 4], position: [6, 1, 3], color: "#eaf2ff", intensity: 1.1 },
    { size: [0.8, 7], position: [-4, 1, -6], color: "#ffffff", intensity: 5 },
    { size: [0.8, 7], position: [4, 1, -6], color: "#ffffff", intensity: 5 },
  ],
  neonGels: [
    { size: [0.45, 9], position: [-5, 0, -2], color: "palette.primary", intensity: 10 },
    { size: [0.45, 9], position: [5, 0, -2], color: "palette.accent", intensity: 10 },
    { size: [5, 5], position: [0, 7, 0], color: "#ffffff", intensity: 1 },
    { size: [14, 0.2], position: [0, -1.5, -7], color: "palette.primary", intensity: 5 },
    { size: [3, 2], position: [0, 1, 7], color: "#ffffff", intensity: 0.25 },
  ],
  /** Bright and even, for clean product shots on light ground. */
  highKey: [
    { size: [12, 9], position: [0, 9, 2], color: "#ffffff", intensity: 2.6 },
    { size: [7, 9], position: [-8, 1.5, 3], color: "#ffffff", intensity: 2.2 },
    { size: [7, 9], position: [8, 1.5, 3], color: "#ffffff", intensity: 1.8 },
    { size: [10, 5], position: [0, 1, 9], color: "#ffffff", intensity: 0.9 },
    { size: [16, 10], position: [0, -7, 0], color: "#ffffff", intensity: 0.7 },
    { size: [14, 7], position: [0, 2, -9], color: "#ffffff", intensity: 1.6 },
  ],
  /** One hard side light and near darkness: shape through shadow. */
  singleKey: [
    { size: [2.6, 4.5], position: [-6, 2.6, 2.4], color: "#fff4e6", intensity: 8 },
    { size: [0.35, 6], position: [5.5, 0.5, -4], color: "#cfe0ff", intensity: 3 },
    { size: [5, 5], position: [0, 2, 9], color: "#ffffff", intensity: 0.08 },
  ],
  /** A long bank above, as in car photography: one clean highlight along every top edge. */
  overhead: [
    { size: [10, 3], position: [0, 7, 0.5], color: "#ffffff", intensity: 5.5 },
    { size: [12, 0.35], position: [0, 3.4, -7], color: "#ffffff", intensity: 6 },
    { size: [0.4, 5], position: [-7, 0.5, 2], color: "#ffffff", intensity: 2 },
    { size: [0.4, 5], position: [7, 0.5, 2], color: "#ffffff", intensity: 2 },
    { size: [6, 2], position: [0, 0, 9], color: "#ffffff", intensity: 0.2 },
  ],
  /** Low warm sun from the side against a soft blue sky. */
  goldenHour: [
    { size: [3, 3], position: [-7, 1.6, -1.5], color: "#ffb25e", intensity: 13 },
    { size: [14, 8], position: [0, 9, 0], color: "#9db8e6", intensity: 0.9 },
    { size: [7, 5], position: [7, 1.5, 4], color: "#ffd9b0", intensity: 0.9 },
    { size: [14, 1.6], position: [0, -0.4, -9], color: "#ff9a52", intensity: 2.4 },
    { size: [16, 10], position: [0, -8, 0], color: "#6b4a33", intensity: 0.5 },
  ],
  /** The burning horizon behind the subject, violet above. */
  sunset: [
    { size: [18, 1.4], position: [0, 0.2, -8], color: "#ff6a2b", intensity: 9 },
    { size: [18, 3], position: [0, 3, -8.5], color: "#ff4d6d", intensity: 2.4 },
    { size: [14, 8], position: [0, 9, 0], color: "#6a4bd1", intensity: 0.9 },
    { size: [5, 4], position: [-5, 2, 7], color: "#ffb38a", intensity: 0.7 },
  ],
  /** Cold light from high behind, faint fill in front. */
  moonlight: [
    { size: [3, 3], position: [3.5, 7, -4.5], color: "#bcd3ff", intensity: 12 },
    { size: [0.4, 8], position: [-6, 1, -3], color: "#7fa6ff", intensity: 4 },
    { size: [14, 8], position: [0, 9, 3], color: "#27407a", intensity: 0.8 },
    { size: [6, 4], position: [0, 1, 9], color: "#5a78b8", intensity: 0.16 },
  ],
  /** Two of the film's own colours, one from each side. */
  duotone: [
    { size: [5, 7], position: [-6, 1.2, 1], color: "palette.primary", intensity: 5 },
    { size: [5, 7], position: [6, 1.2, 1], color: "palette.accent", intensity: 5 },
    { size: [0.4, 8], position: [-3.5, 1, -7], color: "palette.accent", intensity: 7 },
    { size: [0.4, 8], position: [3.5, 1, -7], color: "palette.primary", intensity: 7 },
    { size: [5, 2], position: [0, 8, 0], color: "#ffffff", intensity: 1 },
  ],
};

/**
 * Builds the PMREM environment for a rig. Caller owns (and disposes) the returned render target.
 * `sky` surrounds the panels with the scene's living backdrop, so metal and glass reflect the
 * world they stand in.
 */
export function buildEnvironment(
  renderer: THREE.WebGLRenderer,
  rig: LightingSpec["rig"],
  palette: Palette,
  sky?: THREE.Material,
): THREE.WebGLRenderTarget {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000000);
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  for (const panel of RIGS[rig]) {
    const color = panel.color.startsWith("palette.")
      ? resolveColor(panel.color as `palette.${keyof Palette}`, palette)
      : new THREE.Color(panel.color);
    const geometry = new THREE.PlaneGeometry(panel.size[0], panel.size[1]);
    const material = new THREE.MeshBasicMaterial({
      color: color.multiplyScalar(panel.intensity),
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(...panel.position);
    mesh.lookAt(0, 0, 0);
    scene.add(mesh);
    geometries.push(geometry);
    materials.push(material);
  }
  if (sky) {
    const geometry = new THREE.SphereGeometry(40, 48, 32);
    const mesh = new THREE.Mesh(geometry, sky);
    mesh.renderOrder = -1;
    scene.add(mesh);
    geometries.push(geometry);
    materials.push(sky);
  }
  const pmrem = new THREE.PMREMGenerator(renderer);
  const target = pmrem.fromScene(scene, 0.02, 0.1, 50);
  pmrem.dispose();
  geometries.forEach((g) => g.dispose());
  materials.forEach((m) => m.dispose());
  return target;
}
