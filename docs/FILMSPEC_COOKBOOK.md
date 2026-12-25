# FilmSpec cookbook

Short, working scenes for each engine capability. Every block below is one entry of a film's `timeline`; `tests/cookbook.test.ts` compiles all of them, so they match the current schema. Fields and defaults are documented in [stage3d/schema.ts](../src/stage3d/schema.ts), [layer2d/schema.ts](../src/layer2d/schema.ts) and [audio/schema.ts](../src/audio/schema.ts).

A whole film is `{ schemaVersion: "1", id, seed, look, audio, timeline }`. Add it to `src/films/index.ts` and it appears in Remotion Studio in every aspect it lists.

**Looks:** `cyber`, `keynote`, `studio`, `luxe`, `playful`, `dusk`, `noir`, `organic`. A look sets palette, type, springs, lighting, transition and grade. A scene overrides only what it names.

**Times:** `2` seconds, `"3b"` beats, `"50%"` of the scene, `"bar 5"` of the film, `"@scene:name-1b"` before a marker. Lengths also take `"2 bars"`.

**Moving values:** a number can be a track, `{ keys: [{ at: 0, value: 1 }, { at: "2b", value: 3, ease: "smooth" }] }`, or follow the music, `{ base: 1, mod: { source: "bass", amount: 0.5 } }`. Sources: `beat`, `downbeat`, `bass`, `mid`, `treble`, `level`, `onset`.

## 3D lettering, Arabic or Latin

Words shrink to fit the frame (`fit`, default 0.86 of its width), so one size works in every ratio.

```js
{
  id: "title", length: "2 bars",
  world: { nodes: [
    { id: "word", type: "text3d", content: "حركة", material: "gold", animate: { split: "word", style: "flip" } },
    { id: "sub", type: "text3d", content: "MOTION", size: 0.4, position: [0, -0.8, 0], material: "chrome", animate: { split: "letter", style: "rise", stagger: 0.05 } },
  ] },
  camera: { distance: 5, moves: [{ rig: "orbit", degrees: 20 }] },
}
```

## Light you can see

A spot with a `beam` is cut into shafts by whatever stands in it. `gobo` shapes the light: `blinds`, `window`, `leaves`, `slats`, `rings`.

```js
{
  id: "light", length: "2 bars",
  world: {
    lighting: { rig: "goldenHour", intensity: 0.35 },
    lights: [{ type: "spot", position: [-4, 3.6, 2.4], target: { node: "ball" }, color: "#ffc98c", intensity: 2.6, gobo: "window", beam: { strength: 0.3 } }],
    ground: { height: -0.6, roughness: 0.5, reflect: 0.5 },
    nodes: [{ id: "ball", type: "primitive", shape: "sphere", scale: 0.6, material: { preset: "velvet", color: "#7a1f2b" } }],
  },
  camera: { distance: 5, elevation: 12 },
}
```

## Water, a living sky and a sunrise

Backdrops: `aurora`, `nebula`, `studio`, `liquid`, `sunburst`, `dots`, `warp`.

```js
{
  id: "world", length: "2 bars",
  world: {
    lighting: { rig: "moonlight" },
    backdrop: { type: "aurora", base: "#040814", colors: ["#2fe6a0", "#2aa8ff", "#a35bff"], energy: { base: 0.8, mod: { source: "mid", amount: 0.5 } } },
    ground: { height: -0.7, color: "#04070d", ripple: 0.12, roughness: 0.06, reflect: 1, radius: 60 },
    nodes: [{ id: "sun", type: "primitive", shape: "sphere", scale: 0.5, position: { keys: [{ at: 0, value: [-1, -0.5, -9] }, { at: "100%", value: [-1, 1, -9] }] }, material: { preset: "neonEmissive", emissive: "#ff7a3c", emissiveIntensity: 5 } }],
  },
  camera: { distance: 5, target: [0, 0.3, -6], path: { points: [[1.6, -0.2, 5], [0.5, 0, 3.4], [-0.5, 0.3, 1.4]] } },
  post: { rays: { intensity: 0.4, from: { node: "sun" } }, streaks: { intensity: 0.2 } },
}
```

## Copies that dance

`spectrum` needs `audio.music.analysis`. `progress`, `wave`, `noise`, `random`, `pulse` and `beat` do not.

```js
{
  id: "copies", length: "2 bars",
  world: { nodes: [{
    id: "bars", type: "cloner", source: { shape: "roundedBox" }, cloneScale: 0.2, pivot: "bottom", material: "obsidian", color: "palette.primary", colorB: "palette.accent",
    layout: { type: "grid", count: [21, 1, 21], gap: [0.24, 1, 0.24] },
    effectors: [
      { field: { type: "progress", order: "center" }, scale: -1 },
      { field: { type: "spectrum", along: "radius" }, scale: [0, 5, 0], glow: 0.3 },
      { field: { type: "pulse", on: "beat" }, move: [0, 0.2, 0], glow: 1 },
    ],
  }] },
  camera: { distance: 5, elevation: 25 },
}
```

## Pictures and footage as objects, recomposed for vertical

`adapt` replaces fields for one frame shape. It cannot change timing.

```js
{
  id: "pictures", length: "2 bars",
  transitionIn: { type: "whipPan", length: "1b", direction: "right" },
  world: { nodes: [
    { id: "photo", type: "image", src: "engine-media/ridge.png", depthMap: "engine-media/ridge-depth.png", relief: 1, width: 2.7, position: [-0.6, 0.2, 0] },
    { id: "clip", type: "video", src: "engine-media/loop.mp4", loop: 4, width: 1.6, curve: 26, edge: "gold", position: [1.2, 0, 0.75] },
  ] },
  camera: { distance: 6 },
  adapt: { "9x16": { camera: { distance: 6.4 }, nodes: { photo: { position: [0, 1, 0] }, clip: { position: [0, -0.6, 0.5] } } } },
}
```

## Pictures that fill the frame

`frame` pins a picture to a part of the frame, in fractions of its size, whatever the camera does. `zoom` and `pan` move inside the picture, and never past its edge.

```js
{
  id: "pair", length: "1 bar",
  world: {
    nodes: [
      {
        id: "left", type: "image", src: "engine-media/ridge.png", finish: "flat", radius: 0, thickness: 0,
        frame: { x: 0, y: 0, w: 0.6, h: 1 }, focusPoint: [0.62, 0.4],
        zoom: { keys: [{ at: 0, value: 1 }, { at: "100%", value: 1.15, ease: "linear" }] },
      },
      {
        id: "right", type: "image", src: "engine-media/ridge.png", finish: "flat", radius: 0, thickness: 0,
        frame: { x: 0.605, y: 0, w: 0.395, h: 1 }, zoom: 1.3,
        depthMap: "engine-media/ridge-depth.png", relief: 0.07,
        sway: [{ keys: [{ at: 0, value: -0.4 }, { at: "100%", value: 0.4, ease: "linear" }] }, 0],
      },
    ],
  },
  camera: { distance: 5 },
  overlay: [{ kind: "text", role: "title", content: "Two views", anchor: "bottomLeft", backdrop: { style: "scrim", strength: 0.6 } }],
}
```

`pnpm direct <folder> --title "…"` writes whole films this way from a folder of pictures.

## Speed, with real motion blur

Previews skip motion blur unless `pnpm preview <id> --blur` asks for it.

```js
{
  id: "speed", length: "1 bars",
  transitionIn: { type: "spin", length: "1b" },
  world: { nodes: [
    { id: "pivot", type: "group", rotation: { keys: [{ at: 0, value: [0, 0, 0] }, { at: "100%", value: [0, 0, 720], ease: "smooth" }] } },
    { id: "blades", type: "cloner", parent: "pivot", source: { shape: "capsule" }, cloneScale: 0.17, material: "titanium", layout: { type: "ring", count: 14, radius: 1.1 } },
  ] },
  camera: { distance: 5.5, moves: [{ rig: "dollyZoom", lens: 90 }] },
  post: { motionBlur: { shutter: 200, samples: 16 } },
}
```

## Arabic type that keeps its joins

```js
{
  id: "words", length: "2 bars",
  overlay: [
    { kind: "text", role: "display", content: "الحركة تتكلم عربي", reveal: "kashida", emphasis: ["عربي"], at: "1b", out: "5b" },
    { kind: "counter", to: 2026, digits: "arabic", grouping: false, at: "5b" },
  ],
}
```

## Sound

```js
{
  audio: {
    quantize: "bar",
    music: { src: "engine-audio/showcase.wav", analysis, fadeOut: "2b", license: "where it came from and its terms" },
    sfx: [{ src: "engine-audio/whoosh.wav", at: "@scene:drop-0.5b", gainDb: -6 }],
  },
}
```

| Command | Result |
| --- | --- |
| `pnpm audio:analyze <file>` | Tempo, beats and frequency bands as JSON, for `music.analysis` |
| `pnpm score` | The engine's own test track and sound effects |
| `pnpm voice <lines.json>` | Offline draft voice-over with word timings for captions |
| `pnpm media` | Original test pictures, footage and model |
| `pnpm preview <composition id or film.json>` | Fast half-size video with sound. `--final` renders the finished film |
| `pnpm direct <folder> --title "…"` | A film from a folder of pictures |
| `pnpm qc <file.mp4>` | Black, frozen and silent stretches, loudness and true peak |
