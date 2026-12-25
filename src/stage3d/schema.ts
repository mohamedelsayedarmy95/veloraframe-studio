import { z } from "zod";
import { AnimNumberSchema, AnimVec3Schema, Vec3Schema } from "../engine/time/animatable";
import { EaseSchema } from "../engine/time/ease";
import { LengthSchema, TimeRefSchema } from "../engine/time/timeRef";
import { SKIES } from "./environment/skies";
import { GOBOS } from "./lighting/gobo";
import { TRANSITIONS } from "./transitions/kinds";

/**
 * Schema of the 3D stage. src/engine/schema/film.ts composes it into the full FilmSpec.
 */

// ── Color ────────────────────────────────────────────────────────────────────────────────────
export const PaletteRoleSchema = z.enum(["base", "surface", "ink", "primary", "accent", "glow"]);
export type PaletteRole = z.infer<typeof PaletteRoleSchema>;
export const PaletteSchema = z.record(PaletteRoleSchema, z.string().regex(/^#[0-9a-fA-F]{6}$/));
export type Palette = z.infer<typeof PaletteSchema>;

/** "#22d3ee" or a palette role like "palette.primary" (keeps looks swappable). */
export const ColorRefSchema = z.union([
  z.string().regex(/^#[0-9a-fA-F]{6}$/),
  z.templateLiteral(["palette.", PaletteRoleSchema]),
]);
export type ColorRef = z.infer<typeof ColorRefSchema>;

// ── Shapes & materials ───────────────────────────────────────────────────────────────────────
/** Shapes with a shared (u,v) parameterization; any of them can morph into any other. */
export const MorphShapeSchema = z.enum(["sphere", "icosahedron", "roundedBox", "torus", "torusKnot"]);
export type MorphShape = z.infer<typeof MorphShapeSchema>;
export const PrimitiveShapeSchema = z.union([MorphShapeSchema, z.enum(["capsule", "cylinder", "plane", "sweptSheet"])]);
export type PrimitiveShape = z.infer<typeof PrimitiveShapeSchema>;

export const MaterialPresetSchema = z.enum([
  "chrome",
  "liquidChrome",
  "brushedMetal",
  "glass",
  "iridescentGlass",
  "ceramic",
  "obsidian",
  "neonEmissive",
  "wireGlow",
  // Metals
  "gold",
  "roseGold",
  "copper",
  "titanium",
  "blackChrome",
  // Paints and plastics
  "carPaint",
  "pearl",
  "holographic",
  "plastic",
  "softTouch",
  "rubber",
  // Soft and see-through
  "velvet",
  "frostedGlass",
  "gel",
]);
export type MaterialPreset = z.infer<typeof MaterialPresetSchema>;

export const MaterialSchema = z.union([
  MaterialPresetSchema,
  z.object({
    preset: MaterialPresetSchema,
    color: ColorRefSchema.optional(),
    emissive: ColorRefSchema.optional(),
    roughness: AnimNumberSchema.optional(),
    metalness: AnimNumberSchema.optional(),
    emissiveIntensity: AnimNumberSchema.optional(),
    iridescence: AnimNumberSchema.optional(),
  }),
]);
export type MaterialSpec = z.infer<typeof MaterialSchema>;

// ── Nodes ────────────────────────────────────────────────────────────────────────────────────
const EnterSchema = z.object({
  style: z.enum(["scale", "rise", "none"]),
  at: TimeRefSchema.default(0),
  length: LengthSchema.default(0.8),
  ease: EaseSchema.default("appleHero"),
});
const ExitSchema = z.object({
  style: z.enum(["scale", "sink"]),
  at: TimeRefSchema,
  length: LengthSchema.default(0.5),
  ease: EaseSchema.default("smooth"),
});

const NodeCommon = {
  id: z.string().min(1),
  /** Another node of this scene to move with: position, rotation and scale become relative to it. */
  parent: z.string().optional(),
  position: AnimVec3Schema.default([0, 0, 0]),
  /** Degrees, XYZ order. */
  rotation: AnimVec3Schema.default([0, 0, 0]),
  /** Uniform scale. */
  scale: AnimNumberSchema.default(1),
  enter: EnterSchema.optional(),
  exit: ExitSchema.optional(),
};

export const PrimitiveNodeSchema = z.object({
  ...NodeCommon,
  type: z.literal("primitive"),
  shape: PrimitiveShapeSchema,
  /** Optional per-axis geometry dimensions relative to the primitive's nominal size. */
  dimensions: Vec3Schema.refine(
    (values) => values.every((value) => value > 0 && value <= 5),
    "Dimensions must be in (0, 5]",
  ).optional(),
  material: MaterialSchema,
});

export const MorphNodeSchema = z.object({
  ...NodeCommon,
  type: z.literal("morph"),
  /** Shapes in order. keys[i] is when the morph *into* shapes[i] starts (keys[0] is usually 0). */
  shapes: z.array(MorphShapeSchema).min(1),
  keys: z.array(TimeRefSchema).min(1),
  morphLength: LengthSchema.default(0.9),
  ease: EaseSchema.default("appleHero"),
  material: MaterialSchema,
  /** Grid resolution (u around, v pole-to-pole). */
  resolution: z.tuple([z.number().int().min(16), z.number().int().min(8)]).default([384, 192]),
  surfaceNoise: z
    .object({ amount: AnimNumberSchema, frequency: z.number().default(1.6), speed: z.number().default(0.35) })
    .optional(),
});

export const LogoNodeSchema = z.object({
  ...NodeCommon,
  type: z.literal("logo"),
  /** SVG file under public/. */
  src: z.string(),
  /** Extrusion depth, relative to logo width 1. */
  depth: z.number().positive().default(0.12),
  bevel: z.number().nonnegative().default(0.012),
  material: MaterialSchema,
});

const FormTargetSchema = z.union([
  /** Follow a morph, logo or text3d node in the same scene (position, rotation, scale and shape). */
  z.object({ node: z.string() }),
  z.object({ shape: MorphShapeSchema, scale: z.number().default(1) }),
]);

export const ParticlesNodeSchema = z.object({
  ...NodeCommon,
  type: z.literal("particles"),
  count: z.number().int().min(1).max(400_000),
  emitter: z.object({
    shape: z.enum(["sphere", "shell", "box", "disc"]),
    radius: z.number().positive(),
    /** Box half-extents; defaults to radius on every axis. */
    extent: Vec3Schema.optional(),
  }),
  /** World-space particle diameter. */
  size: z.number().positive().default(0.02),
  color: ColorRefSchema,
  colorB: ColorRefSchema.optional(),
  /** HDR multiplier; values above ~1.5 bloom. */
  intensity: AnimNumberSchema.default(2),
  opacity: AnimNumberSchema.default(1),
  drift: z
    .object({ amount: AnimNumberSchema, frequency: z.number().default(0.6), speed: z.number().default(0.25) })
    .optional(),
  /** Vortex angular speed (radians per second near the axis). */
  swirl: AnimNumberSchema.default(0),
  form: z
    .object({
      target: FormTargetSchema,
      /** 0 = free cloud, 1 = fully formed. */
      progress: AnimNumberSchema,
      /** Fraction of the progress range used to stagger particles (0 = all at once). */
      stagger: z.number().min(0).max(0.95).default(0.6),
      jitter: z.number().default(0.01),
    })
    .optional(),
  /** Bokeh strength for out-of-focus particles (in-shader depth of field). */
  bokeh: z.number().nonnegative().default(0.06),
});

// ── Pictures, footage, lettering, copies and models ──────────────────────────────────────────
const UnitSchema = z.number().min(0).max(1);

const SurfaceCommon = {
  ...NodeCommon,
  /** File under public/, or a URL. */
  src: z.string().min(1),
  /** World units; the height follows the picture's shape. */
  width: z.number().positive().default(2),
  /** Width / height of the card. Default: the picture's own; anything else crops to fill. */
  aspect: z.number().positive().optional(),
  /** Which part survives a crop: [0, 0] top left, [1, 1] bottom right. */
  focusPoint: z.tuple([UnitSchema, UnitSchema]).default([0.5, 0.5]),
  /**
   * Pins the picture to the frame instead of the 3D world: a window at `x, y` (top left) of size
   * `w, h`, all as fractions of the frame. The default covers it, in every frame shape and whatever
   * the camera does. `width` and `aspect` are ignored; `position`, `enter` and `exit` count in
   * frame heights. Things nearer to the camera than `distance` are drawn over the picture.
   */
  frame: z
    .object({
      x: z.number().default(0),
      y: z.number().default(0),
      w: z.number().positive().default(1),
      h: z.number().positive().default(1),
      distance: z.number().positive().max(150).default(12),
    })
    .optional(),
  /** Magnifies the picture inside its outline, around the focus point. 1 shows all that the shape allows. */
  zoom: AnimNumberSchema.default(1),
  /** Slides the crop over the picture, added to `focusPoint`. It never runs past the picture's edge. */
  pan: z.tuple([AnimNumberSchema, AnimNumberSchema]).default([0, 0]),
  /** Corner radius as a fraction of the short side (0 to 0.5). */
  radius: z.number().min(0).max(0.5).default(0),
  /** World units. 0 is a sheet of paper; above that the card has a real edge. */
  thickness: z.number().nonnegative().default(0),
  edge: MaterialSchema.default("obsidian"),
  /** Bend in degrees across the width; positive curls the sides toward the viewer. */
  curve: z.number().min(-340).max(340).default(0),
  /**
   * screen: glows, with reflections on its glass. flat: glows, no reflections (cut-outs, titles).
   * glossy and matte: a print, visible only where the scene lights it.
   */
  finish: z.enum(["screen", "flat", "glossy", "matte"]).default("screen"),
  /** cutout: hard transparency from the picture's alpha. soft: smooth alpha. add: light on top. */
  blend: z.enum(["opaque", "cutout", "soft", "add"]).default("opaque"),
  intensity: AnimNumberSchema.default(1),
  opacity: AnimNumberSchema.default(1),
};

export const ImageNodeSchema = z.object({
  ...SurfaceCommon,
  type: z.literal("image"),
  /** Greyscale picture of the same framing, white = near. Gives the image real depth. */
  depthMap: z.string().optional(),
  /** How deep the scene in the picture is, in world units. */
  relief: AnimNumberSchema.default(0.4),
  /** window: the card stays a clean frame you look through. solid: the picture bulges out of the card. */
  reliefMode: z.enum(["window", "solid"]).default("window"),
  /** Window relief only: moves the viewer's eye right and up, for depth without a camera move. */
  sway: z.tuple([AnimNumberSchema, AnimNumberSchema]).default([0, 0]),
});

export const VideoNodeSchema = z.object({
  ...SurfaceCommon,
  type: z.literal("video"),
  /** When the footage starts to run; it holds its first frame until then. */
  at: TimeRefSchema.default(0),
  /** Seconds skipped at the start of the footage. */
  trim: z.number().nonnegative().default(0),
  rate: z.number().positive().default(1),
  /** Repeat this many seconds of footage. */
  loop: z.number().positive().optional(),
});

export const Text3DNodeSchema = z.object({
  ...NodeCommon,
  type: z.literal("text3d"),
  /** Any bundled script, Arabic included. "\n" breaks the line. */
  content: z.string().min(1),
  font: z.enum(["display", "sans", "mono"]).default("display"),
  weight: z.number().int().min(200).max(1000).default(800),
  /** World units per em (a capital letter is about 0.7 of this). */
  size: z.number().positive().default(1),
  /**
   * The largest share of the picture's width the text may span. Longer text shrinks to it, so one
   * spec works in wide, square and tall frames. `false` keeps `size` as it is.
   */
  fit: z.union([z.number().positive().max(4), z.literal(false)]).default(0.86),
  /** Depth and bevel are relative to `size`. */
  depth: z.number().positive().max(3).default(0.22),
  bevel: z.number().min(0).max(0.08).default(0.014),
  align: z.enum(["left", "center", "right"]).default("center"),
  lineHeight: z.number().positive().optional(),
  /** Letter spacing in ems. Left-to-right scripts only. */
  tracking: z.number().default(-0.01),
  material: MaterialSchema,
  animate: z
    .object({
      split: z.enum(["none", "word", "letter"]).default("letter"),
      style: z.enum(["rise", "flip", "drop", "spin", "scatter", "scale"]).default("rise"),
      at: TimeRefSchema.default(0),
      /** Leave again, the same way. */
      out: TimeRefSchema.optional(),
      length: LengthSchema.default(0.9),
      stagger: LengthSchema.default(0.05),
      from: z.enum(["start", "center", "end", "random"]).default("start"),
      ease: EaseSchema.default("appleHero"),
    })
    .optional(),
});

/** What decides how strongly an effector acts on each copy. */
const CloneFieldSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("all") }),
  /** A fixed random amount per copy, −1 to 1, different on each axis. */
  z.object({ type: z.literal("random") }),
  z.object({
    type: z.literal("wave"),
    along: z.enum(["x", "y", "z", "radius"]).default("x"),
    wavelength: z.number().positive().default(3),
    /** Cycles per second. */
    speed: z.number().default(0.4),
  }),
  z.object({ type: z.literal("noise"), frequency: z.number().positive().default(0.7), speed: z.number().default(0.4) }),
  /** The music's frequency bands, low to high along the layout. */
  z.object({
    type: z.literal("spectrum"),
    along: z.enum(["x", "radius", "order"]).default("x"),
    mirror: z.boolean().default(false),
  }),
  /** A ring that runs outward from the centre on each hit. */
  z.object({
    type: z.literal("pulse"),
    on: z.enum(["beat", "downbeat"]).default("downbeat"),
    speed: z.number().positive().default(5),
    width: z.number().positive().default(0.6),
  }),
  z.object({
    type: z.literal("beat"),
    on: z.enum(["beat", "downbeat"]).default("beat"),
    decay: LengthSchema.default(0.2),
  }),
  /** Copies arrive one after another: the effector describes how they look before their turn. */
  z.object({
    type: z.literal("progress"),
    at: TimeRefSchema.default(0),
    length: LengthSchema.default(0.8),
    /** Time between the first copy's start and the last one's. */
    spread: LengthSchema.default(0.8),
    /** Default: from the centre in a grid; first to last where every copy is equally far from it. */
    order: z.enum(["start", "end", "center", "random"]).optional(),
    ease: EaseSchema.default("appleHero"),
    /** Leave instead of arrive. */
    out: z.boolean().default(false),
  }),
]);

const CloneScaleSchema = z.union([z.number().transform((s): [number, number, number] => [s, s, s]), Vec3Schema]);

export const ClonerNodeSchema = z
  .object({
    ...NodeCommon,
    type: z.literal("cloner"),
    source: z.union([
      z.object({ shape: PrimitiveShapeSchema, dimensions: Vec3Schema.optional() }),
      z.object({
        logo: z.string(),
        depth: z.number().positive().default(0.12),
        bevel: z.number().nonnegative().default(0.012),
      }),
    ]),
    layout: z.discriminatedUnion("type", [
      z.object({
        type: z.literal("grid"),
        count: z.tuple([z.number().int().min(1), z.number().int().min(1), z.number().int().min(1)]),
        gap: Vec3Schema.default([1, 1, 1]),
        /** Offset every other row, like a honeycomb. */
        honeycomb: z.boolean().default(false),
      }),
      /** Copies stand on a circle in the XY plane, pointing outward. */
      z.object({
        type: z.literal("ring"),
        count: z.number().int().min(1),
        radius: z.number().positive(),
        sweep: z.number().default(360),
      }),
      z.object({ type: z.literal("sphere"), count: z.number().int().min(1), radius: z.number().positive() }),
      z.object({
        type: z.literal("helix"),
        count: z.number().int().min(1),
        radius: z.number().positive(),
        height: z.number(),
        turns: z.number().default(2),
      }),
    ]),
    /** Size of one copy. */
    cloneScale: z.number().positive().default(0.4),
    /** bottom: copies grow upward from their base, like the bars of an equalizer. */
    pivot: z.enum(["center", "bottom"]).default("center"),
    material: MaterialSchema,
    color: ColorRefSchema.default("#ffffff"),
    /** Blend to a second colour across the layout. */
    colorB: ColorRefSchema.optional(),
    colorAlong: z.enum(["order", "radius"]).default("radius"),
    /** Where effectors with `tint` push the colour. */
    tint: ColorRefSchema.default("palette.accent"),
    effectors: z
      .array(
        z.object({
          field: CloneFieldSchema,
          strength: AnimNumberSchema.default(1),
          /** World units along the copy's own axes. */
          move: Vec3Schema.default([0, 0, 0]),
          /** Degrees. */
          turn: Vec3Schema.default([0, 0, 0]),
          /** Added to 1 and multiplied: −1 hides a copy, 1 doubles it. */
          scale: CloneScaleSchema.default([0, 0, 0]),
          tint: z.number().default(0),
          /** Light given off in the copy's own colour. */
          glow: z.number().default(0),
        }),
      )
      .default([]),
  })
  .refine((n) => cloneCount(n.layout) <= 8000, "A cloner is limited to 8000 copies.");

type CloneLayout =
  | { type: "grid"; count: [number, number, number] }
  | { type: "ring" | "sphere" | "helix"; count: number };
const cloneCount = (layout: CloneLayout) =>
  layout.type === "grid" ? layout.count.reduce((a, b) => a * b, 1) : layout.count;

export const ModelNodeSchema = z.object({
  ...NodeCommon,
  type: z.literal("model"),
  /** .glb or .gltf under public/, or a URL. */
  src: z.string().min(1),
  /** Centre the model and scale its largest side to 1. */
  normalize: z.boolean().default(true),
  /** Replace the file's materials, on every mesh or only on the named ones. */
  material: MaterialSchema.optional(),
  meshes: z.array(z.string()).optional(),
  animation: z
    .object({
      /** Clip name; default the first. */
      clip: z.string().optional(),
      at: TimeRefSchema.default(0),
      trim: LengthSchema.default(0),
      speed: z.number().positive().default(1),
      loop: z.boolean().default(true),
    })
    .optional(),
});

/** Draws nothing: a pivot to parent other nodes to. */
export const GroupNodeSchema = z.object({ ...NodeCommon, type: z.literal("group") });

export const NodeSchema = z.discriminatedUnion("type", [
  GroupNodeSchema,
  PrimitiveNodeSchema,
  MorphNodeSchema,
  LogoNodeSchema,
  ParticlesNodeSchema,
  ImageNodeSchema,
  VideoNodeSchema,
  Text3DNodeSchema,
  ClonerNodeSchema,
  ModelNodeSchema,
]);
export type NodeSpec = z.infer<typeof NodeSchema>;
/** Node types whose surface particles can settle on. */
export const FORM_TARGETS = ["morph", "logo", "text3d"] as const;
export type FormTarget = Extract<NodeSpec, { type: (typeof FORM_TARGETS)[number] }>;
export const isFormTarget = (n: NodeSpec): n is FormTarget => (FORM_TARGETS as readonly string[]).includes(n.type);
export type MorphNodeSpec = z.infer<typeof MorphNodeSchema>;
export type LogoNodeSpec = z.infer<typeof LogoNodeSchema>;
export type ParticlesNodeSpec = z.infer<typeof ParticlesNodeSchema>;
export type PrimitiveNodeSpec = z.infer<typeof PrimitiveNodeSchema>;
export type ImageNodeSpec = z.infer<typeof ImageNodeSchema>;
export type VideoNodeSpec = z.infer<typeof VideoNodeSchema>;
export type Text3DNodeSpec = z.infer<typeof Text3DNodeSchema>;
export type ClonerNodeSpec = z.infer<typeof ClonerNodeSchema>;
export type ModelNodeSpec = z.infer<typeof ModelNodeSchema>;

// ── World ────────────────────────────────────────────────────────────────────────────────────
export const BackdropSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("void"), color: ColorRefSchema.default("palette.base") }),
  z.object({
    type: z.literal("gradient"),
    inner: ColorRefSchema,
    outer: ColorRefSchema.default("palette.base"),
  }),
  z.object({
    type: z.literal("grid"),
    line: ColorRefSchema.default("palette.primary"),
    base: ColorRefSchema.default("palette.base"),
    cell: z.number().positive().default(0.5),
    height: z.number().default(-1.2),
    glow: AnimNumberSchema.default(1.4),
    /** Grid scroll speed toward the camera, cells per second. */
    scroll: z.number().default(0),
  }),
  /** Living backdrops (see environment/skies.ts for what each one is). */
  z.object({
    type: z.enum(SKIES),
    base: ColorRefSchema.default("palette.base"),
    /** One to three colours. */
    colors: z.array(ColorRefSchema).min(1).max(3).default(["palette.primary", "palette.accent", "palette.glow"]),
    speed: z.number().default(1),
    /** Size of the pattern's detail: 2 is twice as fine. */
    scale: z.number().positive().default(1),
    /** How strongly it glows and moves. Tie it to the music to make the space breathe. */
    energy: AnimNumberSchema.default(1),
  }),
]);
export type BackdropSpec = z.infer<typeof BackdropSchema>;

export const LightingSchema = z.object({
  rig: z.enum([
    "stripRim",
    "studioSoftbox",
    "neonGels",
    "highKey",
    "singleKey",
    "overhead",
    "goldenHour",
    "sunset",
    "moonlight",
    "duotone",
  ]),
  intensity: AnimNumberSchema.default(1),
  /** Environment rotation around Y, degrees (animate it for light sweeps across metal). */
  rotation: AnimNumberSchema.default(0),
});
export type LightingSpec = z.infer<typeof LightingSchema>;

const ShadowSchema = z
  .union([
    z.literal(false),
    z.object({ softness: z.number().min(0).max(1).default(0.4), strength: z.number().min(0).max(1).default(1) }),
  ])
  .default({ softness: 0.4, strength: 1 });
const LightCommon = {
  color: ColorRefSchema.default("#ffffff"),
  /** 1 shows a white surface at its own colour, where the light lands. */
  intensity: AnimNumberSchema.default(1),
  position: AnimVec3Schema,
};
const LightTargetSchema = z.union([z.object({ node: z.string() }), AnimVec3Schema]).default([0, 0, 0]);
/** Real lights on top of the rig, which only wraps the scene in studio reflections. */
export const LightSchema = z.discriminatedUnion("type", [
  z.object({
    ...LightCommon,
    type: z.literal("spot"),
    target: LightTargetSchema,
    /** Full cone in degrees. */
    angle: AnimNumberSchema.default(36),
    softness: z.number().min(0).max(1).default(0.5),
    shadow: ShadowSchema,
    /** A pattern in front of the lamp: light falls as blinds, a window, foliage… */
    gobo: z.enum(GOBOS).optional(),
    /** Makes the light itself visible in the air. Objects cut shafts out of it. */
    beam: z
      .object({
        strength: AnimNumberSchema.default(1),
        /** Length relative to the distance to the target. */
        length: z.number().positive().default(1.7),
        /** Unevenness of the haze: 0 is clean air. */
        dust: z.number().min(0).max(1).default(0.45),
        dustScale: z.number().positive().default(0.8),
      })
      .optional(),
  }),
  z.object({
    ...LightCommon,
    type: z.literal("sun"),
    target: LightTargetSchema,
    shadow: ShadowSchema,
    /** Half the width of the area that receives shadows, around the target. */
    extent: z.number().positive().default(5),
  }),
  /** Shines everywhere, at full `intensity` one unit away. Casts no shadow. */
  z.object({ ...LightCommon, type: z.literal("point") }),
]);
export type LightSpec = z.infer<typeof LightSchema>;

export const GroundSchema = z.object({
  height: AnimNumberSchema.default(-1),
  center: z.tuple([z.number(), z.number()]).default([0, 0]),
  /** The floor melts into the backdrop at this distance from its centre. */
  radius: z.number().positive().default(12),
  color: ColorRefSchema.default("#0b0c10"),
  /** 0 is a mirror. Above it, reflections soften the higher the reflected thing stands. */
  roughness: z.number().min(0).max(1).default(0.35),
  metalness: z.number().min(0).max(1).default(0),
  reflect: AnimNumberSchema.default(0.8),
  /** Moving water. 0.2 is a wet floor in a breeze, 1 is choppy. */
  ripple: AnimNumberSchema.default(0),
  rippleScale: z.number().positive().default(1.6),
});
export type GroundSpec = z.infer<typeof GroundSchema>;

/** The parts of a world a film can add to its backdrop, rig and nodes. */
export const AtmosphereSchema = {
  lights: z.array(LightSchema).max(6).default([]),
  ground: GroundSchema.optional(),
  /** Haze that swallows distant things: `density` 0.05 is a clear day, 0.3 thick. */
  fog: z.object({ color: ColorRefSchema.default("palette.base"), density: AnimNumberSchema.default(0.08) }).optional(),
};

// ── Camera ───────────────────────────────────────────────────────────────────────────────────
const MoveWindow = {
  from: TimeRefSchema.optional(),
  to: TimeRefSchema.optional(),
  ease: EaseSchema.default("smooth"),
};
export const CameraMoveSchema = z.discriminatedUnion("rig", [
  z.object({ rig: z.literal("orbit"), degrees: z.number(), ...MoveWindow }),
  z.object({ rig: z.literal("pushIn"), amount: z.number(), ...MoveWindow }),
  z.object({ rig: z.literal("pullBack"), amount: z.number(), ...MoveWindow }),
  z.object({ rig: z.literal("crane"), amount: z.number(), ...MoveWindow }),
  z.object({ rig: z.literal("truck"), amount: z.number(), ...MoveWindow }),
  /** Changes the lens to `lens` mm while moving to keep the subject's size: the space behind it stretches. */
  z.object({ rig: z.literal("dollyZoom"), lens: z.number().positive(), ...MoveWindow }),
  z.object({ rig: z.literal("handheld"), amount: z.number(), frequency: z.number().default(0.35) }),
  z.object({
    rig: z.literal("impulse"),
    on: z.enum(["beat", "downbeat"]),
    /** Fractional push toward the subject on each hit. */
    scale: z.number().default(0.015),
    /** Roll kick in degrees, alternating direction per hit. */
    roll: z.number().default(0.6),
    decay: LengthSchema.default(0.22),
  }),
]);
export type CameraMove = z.infer<typeof CameraMoveSchema>;

export const CameraSchema = z.object({
  /** Focal length in mm (full-frame equivalent, applied to the frame's short side). */
  lens: AnimNumberSchema.default(50),
  /** A point, or a node to keep in view wherever it goes. */
  target: z
    .union([z.object({ node: z.string(), offset: Vec3Schema.default([0, 0, 0]) }), AnimVec3Schema])
    .default([0, 0, 0]),
  azimuth: z.number().default(0),
  elevation: z.number().default(8),
  /** Explicit distance, or frame a bounding radius so it fills `fill` of the short side. */
  distance: z.union([
    z.number().positive(),
    z.object({ radius: z.number().positive(), fill: z.number().min(0.05).max(1.5) }),
  ]),
  /** Tilts the horizon, degrees. */
  roll: AnimNumberSchema.optional(),
  /** Flies along a smooth curve through these points instead of standing at azimuth/elevation/distance. */
  path: z.object({ points: z.array(Vec3Schema).min(2), ...MoveWindow }).optional(),
  moves: z.array(CameraMoveSchema).default([]),
});
export type CameraSpec = z.infer<typeof CameraSchema>;

// ── Post ─────────────────────────────────────────────────────────────────────────────────────
// Post settings are written as *overrides* (every field optional, no zod defaults) and resolved
// in order DEFAULT_POST ← film.post ← scene.post by resolvePost(), so a scene that only sets
// bloom.intensity keeps the film's threshold, radius and everything else.
const BloomSchema = z.object({
  intensity: AnimNumberSchema.optional(),
  threshold: z.number().optional(),
  smoothing: z.number().optional(),
  radius: z.number().optional(),
});
const DofSchema = z.object({
  /** "target" = camera target distance, so focus follows the camera rig. */
  focus: z.union([z.literal("target"), z.number().positive()]).optional(),
  range: z.number().positive().optional(),
  bokeh: AnimNumberSchema.optional(),
});
const ChromaticSchema = z.object({
  /** "motion" scales with camera velocity and beat impulses; "constant" is a fixed lens defect. */
  mode: z.enum(["motion", "constant"]).optional(),
  amount: z.number().optional(),
});
const VignetteSchema = z.object({ darkness: z.number().optional(), offset: z.number().optional() });

const SmearSchema = {
  intensity: AnimNumberSchema.optional(),
  /** Only light brighter than this is dragged out. 1 is a white surface; glowing things are above it. */
  threshold: z.number().positive().optional(),
  /** Fraction of the frame. */
  length: z.number().min(0.02).max(1).optional(),
  color: ColorRefSchema.optional(),
};
/** Shafts of light streaming out of the bright parts of the picture, away from a point. */
const RaysSchema = z.object({
  ...SmearSchema,
  from: z.union([z.literal("target"), z.object({ node: z.string() }), Vec3Schema]).optional(),
});
/** Horizontal flares, as from an anamorphic lens. */
const StreaksSchema = z.object(SmearSchema);
const GradeSchema = z.object({
  /** −1 cold to 1 warm. */
  temperature: AnimNumberSchema.optional(),
  /** −1 green to 1 magenta. */
  tint: AnimNumberSchema.optional(),
  /** −1 flat to 1 hard. */
  contrast: AnimNumberSchema.optional(),
  /** 0 is black and white. */
  saturation: AnimNumberSchema.optional(),
  /** Lifts the blacks, like a faded print. */
  fade: AnimNumberSchema.optional(),
  /** Split toning: a colour for the dark half and one for the bright half. */
  shadows: ColorRefSchema.optional(),
  highlights: ColorRefSchema.optional(),
  split: AnimNumberSchema.optional(),
});

const MotionBlurSchema = z.object({
  /** Shutter angle in degrees. 180 is the film standard; 360 smears the whole frame. */
  shutter: z.number().min(1).max(360).optional(),
  samples: z.number().int().min(2).max(64).optional(),
});

const ToneMappingSchema = z.enum(["aces", "agx", "neutral", "linear"]);
export type ToneMapping = z.infer<typeof ToneMappingSchema>;

export const PostSchema = z.object({
  /**
   * aces and agx are film-like. neutral keeps colours true up to the highlights. linear changes
   * nothing, so a `flat` picture is shown with its own colours; brighter light clips.
   */
  toneMapping: ToneMappingSchema.optional(),
  exposure: AnimNumberSchema.optional(),
  bloom: z.union([BloomSchema, z.literal(false)]).optional(),
  dof: z.union([DofSchema, z.literal(false)]).optional(),
  chromaticAberration: z.union([ChromaticSchema, z.literal(false)]).optional(),
  vignette: z.union([VignetteSchema, z.literal(false)]).optional(),
  rays: z.union([RaysSchema, z.literal(false)]).optional(),
  streaks: z.union([StreaksSchema, z.literal(false)]).optional(),
  grade: z.union([GradeSchema, z.literal(false)]).optional(),
  /** Film grain amplitude in display units (0.02–0.05 is subtle). Seeded, frame-stable. */
  grain: z.number().min(0).max(0.2).optional(),
  /**
   * Real motion blur for the 3D stage: draws `samples` moments inside the shutter's opening and
   * averages them. Costs `samples` renders per frame, so previews and Studio skip it.
   */
  motionBlur: z.union([MotionBlurSchema, z.literal(false)]).optional(),
});
export type PostOverride = z.infer<typeof PostSchema>;

type AnimNumber = z.infer<typeof AnimNumberSchema>;
export interface ResolvedPost {
  toneMapping: ToneMapping;
  exposure: AnimNumber;
  bloom: { intensity: AnimNumber; threshold: number; smoothing: number; radius: number } | false;
  dof: { focus: "target" | number; range: number; bokeh: AnimNumber } | false;
  chromaticAberration: { mode: "motion" | "constant"; amount: number } | false;
  vignette: { darkness: number; offset: number } | false;
  rays:
    | {
        intensity: AnimNumber;
        threshold: number;
        length: number;
        color: ColorRef;
        from: "target" | { node: string } | [number, number, number];
      }
    | false;
  streaks: { intensity: AnimNumber; threshold: number; length: number; color: ColorRef } | false;
  grade:
    | {
        temperature: AnimNumber;
        tint: AnimNumber;
        contrast: AnimNumber;
        saturation: AnimNumber;
        fade: AnimNumber;
        shadows: ColorRef;
        highlights: ColorRef;
        split: AnimNumber;
      }
    | false;
  grain: number;
  motionBlur: { shutter: number; samples: number } | false;
}

const DEFAULT_BLOOM = { intensity: 1, threshold: 0.85, smoothing: 0.2, radius: 0.75 };
const DEFAULT_DOF = { focus: "target" as const, range: 1.2, bokeh: 2 };
const DEFAULT_CA = { mode: "motion" as const, amount: 1 };
const DEFAULT_VIGNETTE = { darkness: 0.55, offset: 0.3 };
const DEFAULT_RAYS = {
  intensity: 0.8,
  threshold: 1,
  length: 0.45,
  color: "#ffffff" as ColorRef,
  from: "target" as const,
};
const DEFAULT_STREAKS = { intensity: 0.6, threshold: 1.6, length: 0.4, color: "#8fb8ff" as ColorRef };
const DEFAULT_GRADE = {
  temperature: 0,
  tint: 0,
  contrast: 0,
  saturation: 1,
  fade: 0,
  shadows: "#1c3d5a" as ColorRef,
  highlights: "#ffd9a8" as ColorRef,
  split: 0,
};
const DEFAULT_MOTION_BLUR = { shutter: 180, samples: 8 };

export const DEFAULT_POST: ResolvedPost = {
  toneMapping: "aces",
  exposure: 1,
  bloom: DEFAULT_BLOOM,
  dof: false,
  chromaticAberration: false,
  vignette: DEFAULT_VIGNETTE,
  rays: false,
  streaks: false,
  grade: false,
  grain: 0.03,
  motionBlur: false,
};

const strip = <T extends object>(o: T) =>
  Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as Partial<T>;

function mergeEffect<T extends object>(base: T | false, over: Partial<T> | false | undefined, defaults: T): T | false {
  if (over === undefined) return base;
  if (over === false) return false;
  return { ...defaults, ...(base === false ? {} : base), ...strip(over) };
}

/** DEFAULT_POST ← each override in order. */
export function resolvePost(...overrides: Array<PostOverride | undefined>): ResolvedPost {
  return overrides.reduce<ResolvedPost>((acc, o) => {
    if (!o) return acc;
    return {
      toneMapping: o.toneMapping ?? acc.toneMapping,
      exposure: o.exposure ?? acc.exposure,
      bloom: mergeEffect(acc.bloom, o.bloom, DEFAULT_BLOOM),
      dof: mergeEffect(acc.dof, o.dof, DEFAULT_DOF),
      chromaticAberration: mergeEffect(acc.chromaticAberration, o.chromaticAberration, DEFAULT_CA),
      vignette: mergeEffect(acc.vignette, o.vignette, DEFAULT_VIGNETTE),
      rays: mergeEffect<Exclude<ResolvedPost["rays"], false>>(acc.rays, o.rays, DEFAULT_RAYS),
      streaks: mergeEffect<Exclude<ResolvedPost["streaks"], false>>(acc.streaks, o.streaks, DEFAULT_STREAKS),
      grade: mergeEffect<Exclude<ResolvedPost["grade"], false>>(acc.grade, o.grade, DEFAULT_GRADE),
      grain: o.grain ?? acc.grain,
      motionBlur: mergeEffect(acc.motionBlur, o.motionBlur, DEFAULT_MOTION_BLUR),
    };
  }, DEFAULT_POST);
}

// ── Transitions, scenes, film ────────────────────────────────────────────────────────────────
export const TransitionSchema = z.object({
  type: z.enum(TRANSITIONS),
  length: LengthSchema.default("1b"),
  color: ColorRefSchema.default("palette.glow"),
  /** Where the movement heads, for the transitions that have a direction. */
  direction: z.enum(["left", "right", "up", "down"]).default("left"),
});
export type TransitionSpec = z.infer<typeof TransitionSchema>;

export const SceneSchema = z.object({
  id: z.string().min(1),
  length: LengthSchema,
  /** Transition from the previous scene (scene 0: from black). Centered on the cut. */
  transitionIn: TransitionSchema.optional(),
  world: z.object({
    backdrop: BackdropSchema.default({ type: "void", color: "palette.base" }),
    lighting: LightingSchema,
    ...AtmosphereSchema,
    nodes: z.array(NodeSchema),
  }),
  camera: CameraSchema,
  /** Per-scene overrides of the film's post settings. */
  post: PostSchema.optional(),
});
export type SceneSpec = z.infer<typeof SceneSchema>;

export const Film3DSchema = z.object({
  id: z.string().min(1),
  seed: z.number().int(),
  fps: z.number().int().positive().default(60),
  grid: z.object({
    bpm: z.number().positive(),
    offset: z.number().default(0),
    beatsPerBar: z.number().int().default(4),
  }),
  palette: PaletteSchema,
  /** Look-level post defaults, applied beneath `post` (set by the FilmSpec compiler). */
  lookPost: PostSchema.optional(),
  post: PostSchema.optional(),
  scenes: z.array(SceneSchema).min(1),
});
export type Film3DSpec = z.infer<typeof Film3DSchema>;
export type Film3DInput = z.input<typeof Film3DSchema>;

export const ASPECTS = {
  "16x9": { width: 1920, height: 1080 },
  "9x16": { width: 1080, height: 1920 },
  "1x1": { width: 1080, height: 1080 },
} as const;
export type AspectId = keyof typeof ASPECTS;
