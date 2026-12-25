import React, { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useCurrentFrame } from "remotion";
import { createPortal, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { evalNumber, type EvalContext } from "../engine/time/animatable";
import { FilmTimeProvider, useFilmTime, type FilmTime } from "../engine/time/FilmTime";
import { applyCamera, cameraSpeed, solveCamera } from "./camera/rig";
import { Backdrop, backdropBaseColor } from "./environment/Backdrop";
import { Ground } from "./environment/Ground";
import { createSkyMaterial } from "./environment/skyMaterial";
import { applyShadowFlags, Beams, castsShadow, Lights } from "./lighting/Lights";
import { buildEnvironment } from "./lighting/rigs";
import { ClonerNode } from "./nodes/ClonerNode";
import { fitScale } from "./nodes/fit";
import { LogoNode } from "./nodes/LogoNode";
import { ImageNode, VideoNode } from "./nodes/MediaNode";
import { ModelNode } from "./nodes/ModelNode";
import { MorphNode } from "./nodes/MorphNode";
import { ParticlesNode } from "./nodes/ParticlesNode";
import { PrimitiveNode } from "./nodes/PrimitiveNode";
import { Text3DNode } from "./nodes/Text3DNode";
import { pinToFrame } from "./nodes/frame";
import { nodeMatrix } from "./nodes/transform";
import { compositeAt, resolveColor, type FilmPlan, type PlannedScene } from "./plan";
import { ScenePipeline, type PipelineStructure } from "./post/ScenePipeline";
import { SceneRuntimeContext, useSceneRuntime, useSceneUpdate, type SceneRuntime } from "./runtime";
import type { NodeSpec, ResolvedPost } from "./schema";
import { Compositor, type CompositeFrame } from "./transitions/Compositor";

/**
 * The Stage: ONE persistent WebGL context for the whole film.
 *  - Each mounted scene owns a THREE.Scene (+ an fx scene for particles), a camera and a post
 *    pipeline, and renders into its own half-float target.
 *  - The compositor blends one or two scene targets through the active GPU transition and
 *    writes the final, encoded frame.
 *  - A scene can be drawn at any time, not only on whole frames: with motion blur the stage draws
 *    several moments inside the shutter's opening and averages them.
 * Scenes mount only inside their time window (plus premount), keeping GPU memory bounded.
 */

interface SceneHandle {
  /** Evaluates and draws the scene at absolute time t. */
  render: (t: number) => void;
  texture: THREE.Texture;
  grain: number;
  motionBlur: { shutter: number; samples: number } | false;
}

type Registry = Map<string, SceneHandle>;
const DEG = Math.PI / 180;

export const Stage: React.FC<{ plan: FilmPlan; aspect: number; motionBlur?: boolean }> = ({
  plan,
  aspect,
  motionBlur = true,
}) => {
  const frame = useCurrentFrame();
  const registry = useMemo<Registry>(() => new Map(), []);
  const time = useMemo<FilmTime>(
    () => ({ t: frame / plan.fps, frame, fps: plan.fps, grid: plan.grid, seed: plan.seed }),
    [frame, plan],
  );
  const mounted = plan.scenes.filter((s) => frame >= s.mountStart && frame < s.mountEnd);

  return (
    <FilmTimeProvider value={time}>
      {mounted.map((s) => (
        <SceneHost key={s.id} planned={s} plan={plan} aspect={aspect} registry={registry} />
      ))}
      <StageCompositor plan={plan} registry={registry} motionBlur={motionBlur} />
    </FilmTimeProvider>
  );
};

/**
 * The single render orchestrator. R3F calls it on each advance() (Remotion advances once per
 * frame); priority 1 tells R3F not to auto-render. It reads film time from a ref updated during
 * React render — never R3F's clock or delta — so output depends only on the frame number.
 */
const StageCompositor: React.FC<{ plan: FilmPlan; registry: Registry; motionBlur: boolean }> = ({
  plan,
  registry,
  motionBlur,
}) => {
  const gl = useThree((s) => s.gl);
  const time = useFilmTime();
  const latest = useRef(time);
  latest.current = time;
  const compositor = useMemo(() => new Compositor(plan.seed), [plan.seed]);
  useEffect(() => () => compositor.dispose(), [compositor]);

  useFrame(() => {
    const { t, frame } = latest.current;
    const c = compositeAt(plan, t);
    const need = (id: string) => {
      const h = registry.get(id);
      if (!h) throw new Error(`Stage: scene "${id}" is not mounted at frame ${frame}. Check its mount window.`);
      return h;
    };
    const to = need(c.mode === "single" ? c.scene.id : c.to.id);
    const from = c.mode === "transition" && c.from ? need(c.from.id) : null;

    /** Draws the scenes on screen at time `at`, and describes how to blend them. */
    const draw = (at: number): CompositeFrame => {
      if (c.mode === "single") {
        to.render(at);
        return {
          a: to.texture,
          b: null,
          mode: "single",
          progress: 0,
          color: new THREE.Color(),
          frame,
          grain: to.grain,
        };
      }
      from?.render(at);
      to.render(at);
      const { start, end, type, color, direction } = c.transition;
      const progress = at === t ? c.progress : Math.min(1, Math.max(0, (at - start) / (end - start)));
      return {
        a: from ? from.texture : compositor.black,
        b: to.texture,
        mode: type,
        progress,
        direction,
        color: resolveColor(color, plan.palette),
        frame,
        grain: from ? from.grain + (to.grain - from.grain) * progress : to.grain,
      };
    };

    // The shutter opens on the frame and closes `shutter` degrees of a frame later. Which scenes are
    // on screen is decided once, so a hard cut stays hard.
    const blur = motionBlur ? [from, to].map((h) => h?.motionBlur || null).filter((b) => b !== null) : [];
    const samples = Math.max(1, ...blur.map((b) => b.samples));
    if (samples === 1) {
      compositor.render(gl, draw(t));
      return;
    }
    const open = Math.max(...blur.map((b) => b.shutter)) / 360 / plan.fps;
    for (let i = 0; i < samples; i++) compositor.accumulate(gl, draw(t + (open * i) / samples), i, samples);
    const grain = from && c.mode === "transition" ? from.grain + (to.grain - from.grain) * c.progress : to.grain;
    compositor.renderAccumulated(gl, { frame, grain });
  }, 1);

  return null;
};

const SceneHost: React.FC<{ planned: PlannedScene; plan: FilmPlan; aspect: number; registry: Registry }> = ({
  planned,
  plan,
  aspect,
  registry,
}) => {
  const gl = useThree((s) => s.gl);
  const size = useThree((s) => s.size);
  const { spec, post } = planned;
  const shadows = spec.world.lights.some(castsShadow);
  const palette = plan.palette;

  const scene = useMemo(() => new THREE.Scene(), []);
  const fxScene = useMemo(() => new THREE.Scene(), []);
  const camera = useMemo(() => new THREE.PerspectiveCamera(35, aspect, 0.05, 200), [aspect]);

  const envTarget = useMemo(() => {
    const { lighting, backdrop } = spec.world;
    return buildEnvironment(
      gl,
      lighting.rig,
      palette,
      "colors" in backdrop ? createSkyMaterial(backdrop, palette, plan.seed) : undefined,
    );
  }, [gl, spec.world, palette, plan.seed]);
  useEffect(() => () => envTarget.dispose(), [envTarget]);

  const structure: PipelineStructure = {
    dof: post.dof !== false,
    bloom: post.bloom !== false,
    chromaticAberration: post.chromaticAberration !== false,
    vignette: post.vignette !== false,
    rays: post.rays !== false,
    streaks: post.streaks !== false,
    grade: post.grade !== false,
    toneMapping: post.toneMapping,
  };
  const structureKey = JSON.stringify(structure);
  const pipeline = useMemo(
    () => new ScenePipeline(gl, scene, fxScene, camera, structure, { width: size.width, height: size.height }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- structureKey captures `structure`
    [gl, scene, fxScene, camera, structureKey, size.width, size.height],
  );
  useEffect(() => () => pipeline.dispose(), [pipeline]);

  const runtime = useMemo<SceneRuntime>(
    () => ({
      sceneId: planned.id,
      sceneStart: planned.start,
      sceneLength: planned.length,
      markers: plan.markers,
      nodes: spec.world.nodes,
      palette,
      seed: plan.seed,
      resolution: gl.getDrawingBufferSize(new THREE.Vector2()),
      camera,
      fitScale: (node, width, share) =>
        fitScale(
          node,
          width,
          share,
          spec.world.nodes,
          (ctx) => solveCamera(spec.camera, ctx, aspect, plan.seed, planned.id, spec.world.nodes),
          aspect,
          {
            fps: plan.fps,
            grid: plan.grid,
            sceneStart: planned.start,
            sceneLength: planned.length,
            markers: plan.markers,
            audio: plan.audio,
          },
        ),
      lights: new Map(),
      updates: new Set(),
      prepasses: new Set(),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the drawing buffer follows the canvas size
    [planned, plan, gl, camera, aspect, size.width, size.height],
  );

  const render = (t: number) => {
    const ctx: EvalContext = {
      fps: plan.fps,
      grid: plan.grid,
      sceneStart: planned.start,
      sceneLength: planned.length,
      markers: plan.markers,
      audio: plan.audio,
      t: t - planned.start,
    };
    const cam = solveCamera(spec.camera, ctx, aspect, plan.seed, planned.id, spec.world.nodes);
    const camPrev = solveCamera(
      spec.camera,
      { ...ctx, t: ctx.t - 1 / plan.fps },
      aspect,
      plan.seed,
      planned.id,
      spec.world.nodes,
    );
    applyCamera(camera, cam, aspect);
    scene.environmentIntensity = evalNumber(spec.world.lighting.intensity, ctx);
    scene.environmentRotation.set(0, evalNumber(spec.world.lighting.rotation, ctx) * DEG, 0);
    for (const update of runtime.updates) update.run(ctx);
    if (scene.fog instanceof THREE.FogExp2 && spec.world.fog) {
      scene.fog.color.copy(resolveColor(spec.world.fog.color, palette));
      scene.fog.density = evalNumber(spec.world.fog.density, ctx);
    }
    if (shadows) {
      // Shadow maps are drawn once per moment and shared by every pass that follows.
      gl.shadowMap.enabled = true;
      gl.shadowMap.type = THREE.PCFShadowMap;
      gl.shadowMap.autoUpdate = false;
      gl.shadowMap.needsUpdate = true;
      applyShadowFlags(scene);
    }

    const focusDistance =
      post.dof && post.dof.focus !== "target" ? post.dof.focus : cam.position.distanceTo(cam.target);
    const ca = post.chromaticAberration;
    const chromaticOffset = !ca
      ? 0
      : ca.mode === "constant"
        ? 0.0015 * ca.amount
        : ca.amount * (0.0004 + Math.min(0.006, cameraSpeed(cam, camPrev, 1 / plan.fps) * 0.0035));
    pipeline.update({
      exposure: evalNumber(post.exposure, ctx),
      bloom: post.bloom
        ? {
            intensity: evalNumber(post.bloom.intensity, ctx),
            threshold: post.bloom.threshold,
            smoothing: post.bloom.smoothing,
            radius: post.bloom.radius,
          }
        : undefined,
      dof: post.dof
        ? { focusDistance, focusRange: post.dof.range, bokehScale: evalNumber(post.dof.bokeh, ctx) }
        : { focusDistance, focusRange: 1, bokehScale: 0 },
      chromaticOffset,
      vignette: post.vignette || undefined,
      rays: post.rays
        ? {
            intensity: evalNumber(post.rays.intensity, ctx),
            threshold: post.rays.threshold,
            length: post.rays.length,
            color: resolveColor(post.rays.color, palette),
            center: onScreen(raysOrigin(post.rays.from, cam.target, spec.world.nodes, ctx), camera),
          }
        : undefined,
      streaks: post.streaks
        ? {
            intensity: evalNumber(post.streaks.intensity, ctx),
            threshold: post.streaks.threshold,
            length: post.streaks.length,
            color: resolveColor(post.streaks.color, palette),
            center: new THREE.Vector2(0.5, 0.5),
          }
        : undefined,
      grade: post.grade
        ? {
            temperature: evalNumber(post.grade.temperature, ctx),
            tint: evalNumber(post.grade.tint, ctx),
            contrast: evalNumber(post.grade.contrast, ctx),
            saturation: evalNumber(post.grade.saturation, ctx),
            fade: evalNumber(post.grade.fade, ctx),
            split: evalNumber(post.grade.split, ctx),
            shadows: resolveColor(post.grade.shadows, palette),
            highlights: resolveColor(post.grade.highlights, palette),
          }
        : undefined,
    });
    for (const pass of runtime.prepasses) pass.run(gl, scene);
    pipeline.render();
  };

  useLayoutEffect(() => {
    scene.environment = envTarget.texture;
    scene.background = backdropBaseColor(spec.world.backdrop, palette);
    scene.fog = spec.world.fog ? (scene.fog ?? new THREE.FogExp2(0x000000, 0)) : null;
    registry.set(planned.id, {
      render,
      texture: pipeline.target.texture,
      grain: post.grain,
      motionBlur: post.motionBlur,
    });
  });
  useLayoutEffect(() => () => void registry.delete(planned.id), [registry, planned.id]);

  return (
    <SceneRuntimeContext.Provider value={runtime}>
      {createPortal(
        <>
          <Backdrop spec={spec.world.backdrop} />
          <Lights specs={spec.world.lights} />
          {spec.world.ground ? <Ground spec={spec.world.ground} /> : null}
          <SceneNodes layer="main" />
        </>,
        scene,
        { camera },
      )}
      {createPortal(
        <>
          <SceneNodes layer="fx" />
          <Beams specs={spec.world.lights} />
        </>,
        fxScene,
        { camera },
      )}
    </SceneRuntimeContext.Provider>
  );
};

type RaysOrigin = Exclude<ResolvedPost["rays"], false>["from"];

function raysOrigin(from: RaysOrigin, target: THREE.Vector3, nodes: NodeSpec[], ctx: EvalContext): THREE.Vector3 {
  if (from === "target") return target;
  if (Array.isArray(from)) return new THREE.Vector3(...from);
  const node = nodes.find((n) => n.id === from.node);
  if (!node) throw new Error(`Light rays: node "${from.node}" is not in this scene.`);
  return new THREE.Vector3().setFromMatrixPosition(nodeMatrix(node, nodes, ctx).matrix);
}

/** Position in the picture, 0..1 from the bottom left. */
function onScreen(p: THREE.Vector3, camera: THREE.PerspectiveCamera): THREE.Vector2 {
  const v = p.clone().project(camera);
  return new THREE.Vector2(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5);
}

/** Places a node (and everything it draws) in the scene, following its parents. */
const NodeFrame: React.FC<{ node: NodeSpec; children: React.ReactNode }> = ({ node, children }) => {
  const { nodes, camera } = useSceneRuntime();
  const group = useRef<THREE.Group>(null);
  useSceneUpdate((ctx) => {
    const g = group.current;
    if (!g) return;
    const { matrix, visible } = nodeMatrix(node, nodes, ctx);
    if ((node.type === "image" || node.type === "video") && node.frame) pinToFrame(matrix, node.frame, camera);
    g.matrix.copy(matrix);
    g.matrixWorldNeedsUpdate = true;
    g.visible = visible;
  });
  return (
    <group ref={group} matrixAutoUpdate={false}>
      {children}
    </group>
  );
};

/** Node registry: maps each node type to its component. */
function nodeContent(node: NodeSpec): React.ReactNode {
  switch (node.type) {
    case "primitive":
      return <PrimitiveNode spec={node} />;
    case "morph":
      return <MorphNode spec={node} />;
    case "logo":
      return <LogoNode spec={node} />;
    case "particles":
      return <ParticlesNode spec={node} />;
    case "image":
      return <ImageNode spec={node} />;
    case "video":
      return <VideoNode spec={node} />;
    case "text3d":
      return <Text3DNode spec={node} />;
    case "cloner":
      return <ClonerNode spec={node} />;
    case "model":
      return <ModelNode spec={node} />;
    case "group":
      return null;
  }
}

/** Particles live in the fx scene: they are drawn after depth of field. */
const SceneNodes: React.FC<{ layer: "main" | "fx" }> = ({ layer }) => (
  <>
    {useSceneRuntime()
      .nodes.filter((node) => node.type !== "group" && (node.type === "particles") === (layer === "fx"))
      .map((node) => (
        <NodeFrame key={node.id} node={node}>
          {nodeContent(node)}
        </NodeFrame>
      ))}
  </>
);
