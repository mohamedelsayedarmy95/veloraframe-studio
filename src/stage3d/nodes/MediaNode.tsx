import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { continueRender, delayRender, Freeze, Internals, staticFile, useRemotionEnvironment } from "remotion";
import { useThree } from "@react-three/fiber";
import { useOffthreadVideoTexture } from "@remotion/three";
import * as THREE from "three";
import { evalNumber } from "../../engine/time/animatable";
import { useFilmTime } from "../../engine/time/FilmTime";
import { resolveTimeRef } from "../../engine/time/timeRef";
import { useAsset } from "../assets";
import { applyMaterialAnimation, createMaterial, materialRecipe } from "../materials/library";
import { useSceneRuntime, useSceneUpdate } from "../runtime";
import type { ImageNodeSpec, VideoNodeSpec } from "../schema";
import { cardGeometry } from "./cardGeometry";
import { coverCrop } from "./crop";
import { frameCardSize } from "./frame";

/**
 * Pictures and footage as objects in the 3D scene: cards with rounded corners, thickness and bend,
 * lit by the scene's lights or glowing like a screen. A depth map turns a flat picture into relief,
 * so a camera move reveals real parallax.
 */

export const mediaUrl = (src: string) => (/^(https?:|data:|blob:)/.test(src) ? src : staticFile(src));

async function loadTexture(src: string): Promise<THREE.Texture> {
  try {
    return await new THREE.TextureLoader().loadAsync(mediaUrl(src));
  } catch (cause) {
    throw new Error(`Image "${src}" failed to load. Put it under public/.`, { cause });
  }
}

const useTexture = (src: string | null) => useAsset(src === null ? null : `image ${src}`, () => loadTexture(src!));

/**
 * Depth behind the glass: walks each view ray into the depth map until it meets the picture. Near
 * things slide over far ones as the camera moves, and the card's outline stays straight.
 */
const WINDOW_VERTEX = /* glsl */ `
#include <begin_vertex>
vec3 ueEye = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz - position;
vUeView = vec3(dot(ueEye, vec3(normal.z, 0.0, -normal.x)), ueEye.y, dot(ueEye, normal));`;
const WINDOW_FRAGMENT = /* glsl */ `
vec2 ueWindow(vec2 uv) {
  float margin = clamp(0.2 * uUeRelief * uUeScale.x, 0.0, 0.12);
  uv = uUeCrop.zw + ((uv - uUeCrop.zw) / uUeCrop.xy * (1.0 - 2.0 * margin) + margin) * uUeCrop.xy;
  vec2 slope = -(vUeView.xy / max(vUeView.z, 0.05) + uUeSway) * uUeRelief * uUeScale * uUeCrop.xy;
  const int STEPS = 48;
  float before = 0.0;
  for (int i = 1; i <= STEPS; i++) {
    float ray = float(i) / float(STEPS);
    float gap = ray - (1.0 - textureLod(uUeDepth, uv + slope * ray, 0.0).r);
    if (gap >= 0.0) {
      float k = gap / max(1e-5, gap - before);
      return uv + slope * (ray - k / float(STEPS));
    }
    before = gap;
  }
  return uv + slope;
}`;

function lookThrough(material: THREE.MeshPhysicalMaterial, uniforms: Record<string, THREE.IUniform>) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vUeView;")
      .replace("#include <begin_vertex>", WINDOW_VERTEX);
    const chunk = (name: "map_fragment" | "emissivemap_fragment", uv: string) =>
      THREE.ShaderChunk[name].replaceAll(uv, "ueUv");
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>\nvarying vec3 vUeView;\nuniform sampler2D uUeDepth;\nuniform float uUeRelief;\nuniform vec2 uUeSway;\nuniform vec2 uUeScale;\nuniform vec4 uUeCrop;\n${WINDOW_FRAGMENT}`,
      )
      .replace("#include <map_fragment>", `vec2 ueUv = ueWindow(vMapUv);\n${chunk("map_fragment", "vMapUv")}`)
      .replace("#include <emissivemap_fragment>", chunk("emissivemap_fragment", "vEmissiveMapUv"));
  };
  material.customProgramCacheKey = () => "ue-window";
}

type SurfaceSpec = ImageNodeSpec | VideoNodeSpec;

/** Material of the picture side. `flat` and `screen` give off their own light; `glossy` and `matte` need the scene's. */
function surfaceMaterial(spec: SurfaceSpec): THREE.MeshPhysicalMaterial {
  const glowing = spec.finish === "screen" || spec.finish === "flat";
  return new THREE.MeshPhysicalMaterial({
    color: glowing ? 0x000000 : 0xffffff,
    emissive: glowing ? 0xffffff : 0x000000,
    metalness: 0,
    roughness: { flat: 1, screen: 0.35, glossy: 0.45, matte: 0.95 }[spec.finish],
    specularIntensity: { flat: 0, screen: 0.2, glossy: 1, matte: 1 }[spec.finish],
    envMapIntensity: spec.finish === "flat" ? 0 : 1,
    clearcoat: { flat: 0, screen: 0.5, glossy: 1, matte: 0 }[spec.finish],
    clearcoatRoughness: 0.06,
    alphaTest: spec.blend === "cutout" ? 0.5 : 0,
    alphaToCoverage: spec.blend === "cutout",
    blending: spec.blend === "add" ? THREE.AdditiveBlending : THREE.NormalBlending,
    depthWrite: spec.blend === "opaque" || spec.blend === "cutout",
    side: spec.thickness > 0 ? THREE.FrontSide : THREE.DoubleSide,
  });
}

/** The card itself, for any texture. `aspect` is the picture's own width / height. */
const Card: React.FC<{
  spec: SurfaceSpec;
  texture: THREE.Texture;
  relief: THREE.Texture | null;
  pictureAspect: number;
}> = ({ spec, texture, relief, pictureAspect }) => {
  const { palette, camera } = useSceneRuntime();
  const pinned = spec.frame ? frameCardSize(spec.frame, camera.aspect) : null;
  const aspect = pinned ? pinned.width / pinned.height : (spec.aspect ?? pictureAspect);
  const width = pinned?.width ?? spec.width;
  const solid = relief !== null && "reliefMode" in spec && spec.reliefMode === "solid";
  const geometry = useMemo(() => {
    const height = width / aspect;
    const fine = 320;
    return cardGeometry({
      width,
      height,
      radius: spec.radius * Math.min(width, height),
      thickness: spec.thickness,
      curve: spec.curve,
      segments: solid ? [fine, Math.max(8, Math.round(fine / aspect))] : [spec.curve === 0 ? 1 : 64, 1],
    });
  }, [width, spec.radius, spec.thickness, spec.curve, aspect, solid]);
  const depth = useMemo(
    () => ({
      uUeDepth: { value: relief },
      uUeRelief: { value: 0 },
      uUeSway: { value: new THREE.Vector2() },
      uUeScale: { value: new THREE.Vector2(1 / width, aspect / width) },
      uUeCrop: { value: new THREE.Vector4(1, 1, 0, 0) },
    }),
    [relief, width, aspect],
  );
  const surface = useMemo(() => {
    const material = surfaceMaterial(spec);
    if (relief && !solid) lookThrough(material, depth);
    return material;
  }, [spec, relief, solid, depth]);
  const body = useMemo(() => createMaterial(materialRecipe(spec.edge, palette)), [spec.edge, palette]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => surface.dispose(), [surface]);
  useEffect(() => () => body.dispose(), [body]);

  useLayoutEffect(() => {
    for (const map of [texture, relief]) {
      if (!map) continue;
      map.anisotropy = 8;
    }
    if (texture.colorSpace !== THREE.SRGBColorSpace) {
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.needsUpdate = true;
    }
    const first = surface.map === null;
    surface.map = texture;
    surface.emissiveMap = surface.emissive.r > 0 ? texture : null;
    surface.displacementMap = solid ? relief : null;
    if (first) surface.needsUpdate = true;
  }, [texture, relief, solid, surface]);

  useSceneUpdate((ctx) => {
    const [fx, fy] = spec.focusPoint;
    const focus = [fx + evalNumber(spec.pan[0], ctx), fy + evalNumber(spec.pan[1], ctx)] as const;
    const crop = coverCrop(aspect, pictureAspect, focus, evalNumber(spec.zoom, ctx));
    for (const map of [texture, relief]) {
      map?.repeat.set(...crop.repeat);
      map?.offset.set(...crop.offset);
    }
    depth.uUeCrop.value.set(...crop.repeat, ...crop.offset);
    const opacity = evalNumber(spec.opacity, ctx);
    const transparent = spec.blend === "soft" || spec.blend === "add" || opacity < 1;
    if (surface.transparent !== transparent) {
      surface.transparent = transparent;
      surface.needsUpdate = true;
    }
    surface.opacity = opacity;
    const intensity = evalNumber(spec.intensity, ctx);
    if (surface.emissiveMap) surface.emissiveIntensity = intensity;
    else surface.color.setScalar(intensity);
    if (relief && "relief" in spec) {
      depth.uUeRelief.value = evalNumber(spec.relief, ctx);
      depth.uUeSway.value.set(evalNumber(spec.sway[0], ctx), evalNumber(spec.sway[1], ctx));
      surface.displacementScale = solid ? depth.uUeRelief.value : 0;
      surface.displacementBias = -surface.displacementScale / 2;
    }
    if (body.transparent !== opacity < 1) {
      body.transparent = opacity < 1;
      body.needsUpdate = true;
    }
    body.opacity = opacity;
    applyMaterialAnimation(body, spec.edge, ctx);
  });

  return <mesh geometry={geometry} material={spec.thickness > 0 ? [surface, body] : surface} />;
};

const sizeOf = (texture: THREE.Texture) => {
  const image = texture.image as { width: number; height: number; videoWidth?: number; videoHeight?: number };
  return (image.videoWidth ?? image.width) / (image.videoHeight ?? image.height);
};

export const ImageNode: React.FC<{ spec: ImageNodeSpec }> = ({ spec }) => {
  const source = useTexture(spec.src);
  const depth = useTexture(spec.depthMap ?? null);
  // The loaded picture is shared; the crop is this card's own.
  const texture = useMemo(() => source?.clone() ?? null, [source]);
  const relief = useMemo(() => depth?.clone() ?? null, [depth]);
  useEffect(() => () => texture?.dispose(), [texture]);
  useEffect(() => () => relief?.dispose(), [relief]);
  if (!texture || (spec.depthMap && !relief)) return null;
  return <Card spec={spec} texture={texture} relief={relief} pictureAspect={sizeOf(texture)} />;
};

export const VideoNode: React.FC<{ spec: VideoNodeSpec }> = ({ spec }) => {
  const { isRendering } = useRemotionEnvironment();
  const { t, fps, grid } = useFilmTime();
  const { sceneStart, sceneLength, markers } = useSceneRuntime();
  // Position in the footage, on whole footage-time steps: it holds the first frame until it starts.
  const start = sceneStart + resolveTimeRef(spec.at, { fps, grid, sceneStart, sceneLength, markers });
  let seconds = Math.max(0, t - start) * spec.rate;
  if (spec.loop !== undefined) seconds %= spec.loop;
  seconds += spec.trim;
  return isRendering ? (
    <Freeze frame={seconds * fps}>
      <RenderedFootage spec={spec} seconds={seconds} />
    </Freeze>
  ) : (
    <LiveFootage spec={spec} seconds={seconds} />
  );
};

/** Final renders: the exact frame, extracted by Remotion's compositor. */
const RenderedFootage: React.FC<{ spec: VideoNodeSpec; seconds: number }> = ({ spec, seconds }) => {
  const texture = useOffthreadVideoTexture({ src: mediaUrl(spec.src), transparent: spec.blend !== "opaque" });
  const advance = useThree((s) => s.advance);
  const pending = useRef<number | null>(null);
  // Off in sound-only renders, where Remotion never delivers a picture to wait for.
  const pictureWanted = Internals.useVideoEnabled();
  useLayoutEffect(() => {
    if (!pictureWanted) return;
    const handle = delayRender(`Footage ${spec.src} at ${seconds.toFixed(3)} s`);
    pending.current = handle;
    return () => continueRender(handle);
  }, [spec.src, seconds, pictureWanted]);
  useLayoutEffect(() => {
    if (!texture || pending.current === null) return;
    advance(performance.now()); // the picture arrived after the canvas was drawn: draw it again
    continueRender(pending.current);
  }, [texture, advance]);
  return texture ? <Card spec={spec} texture={texture} relief={null} pictureAspect={sizeOf(texture)} /> : null;
};

/** Studio preview: a normal video element that follows the playhead. */
const LiveFootage: React.FC<{ spec: VideoNodeSpec; seconds: number }> = ({ spec, seconds }) => {
  const advance = useThree((s) => s.advance);
  const [ready, setReady] = useState(false);
  const { video, texture } = useMemo(() => {
    const element = document.createElement("video");
    element.muted = true;
    element.preload = "auto";
    element.crossOrigin = "anonymous";
    element.src = mediaUrl(spec.src);
    return { video: element, texture: new THREE.Texture(element) };
  }, [spec.src]);
  useEffect(() => {
    const show = () => {
      texture.needsUpdate = true;
      setReady(true);
      advance(performance.now());
    };
    video.addEventListener("loadeddata", show);
    video.addEventListener("seeked", show);
    return () => {
      video.removeEventListener("loadeddata", show);
      video.removeEventListener("seeked", show);
      video.src = "";
      texture.dispose();
    };
  }, [video, texture, advance]);
  useEffect(() => {
    video.currentTime = seconds;
  }, [video, seconds]);
  return ready ? <Card spec={spec} texture={texture} relief={null} pictureAspect={sizeOf(texture)} /> : null;
};
