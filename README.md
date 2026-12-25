# VeloraFrame Studio

[![Quality](https://github.com/mohamedelsayedarmy95/veloraframe-studio/actions/workflows/quality.yml/badge.svg)](https://github.com/mohamedelsayedarmy95/veloraframe-studio/actions/workflows/quality.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

Describe a film as data and render it as cinematic 3D motion graphics. VeloraFrame turns one typed specification into a finished video with sound, in 16:9, 9:16 and 1:1. It is built on [Remotion](https://www.remotion.dev), [React Three Fiber](https://r3f.docs.pmnd.rs) and Three.js.

![Twelve frames from the built-in showcase film](docs/assets/showcase.jpg)

*Frames from [`showcase`](src/films/showcase.ts), a 30-second film made only from a specification.*

## What it can do

- **3D scenes:** lettering, logos, GLB models, particles, cloners, morphs, and images and video in depth.
- **Cinema finishing:** lights with shadows and visible beams, reflective floors, depth of field, motion blur and color grading.
- **Arabic and Latin type:** letter and word animation that keeps Arabic letters joined, with right-to-left layout.
- **Films from pictures:** a folder of photos becomes an edited film with its own music, in every aspect.
- **Sound:** music, voice-over and effects on the timeline. Any animated value can follow the beat.
- **Repeatable output:** every value depends only on the frame, and a command checks that frames render identically.

The [capability catalog](docs/ENGINE_CAPABILITY_CATALOG.md) lists everything.

## Get started

You need the Node version in [.nvmrc](.nvmrc), and FFmpeg with FFprobe on your PATH.

```sh
git clone https://github.com/mohamedelsayedarmy95/veloraframe-studio.git
cd veloraframe-studio
corepack enable
pnpm install --frozen-lockfile
pnpm score
pnpm dev
```

`pnpm score` generates the demo music, which is not stored in Git. `pnpm dev` opens Remotion Studio with the built-in films.

The `m4-arabic` film also needs a draft voice-over, which uses the speech voices built into Windows:

```sh
pnpm voice src/films/voice/m4-arabic.lines.json
```

## Make a film

Create `src/films/hello.ts`:

```ts
import type { FilmSpecInput } from "../engine/schema/film";

export const hello: FilmSpecInput = {
  schemaVersion: "1",
  id: "hello",
  seed: 1,
  look: "luxe",
  audio: { grid: { bpm: 120 } },
  timeline: [
    {
      id: "title",
      length: "2 bars",
      world: {
        lighting: { rig: "goldenHour" },
        backdrop: { type: "aurora", base: "#040814", colors: ["#2fe6a0", "#2aa8ff", "#a35bff"] },
        ground: { height: -0.7, color: "#04070d", ripple: 0.12, roughness: 0.06, reflect: 1 },
        nodes: [{ id: "word", type: "text3d", content: "HELLO", material: "gold", animate: { split: "letter", style: "rise" } }],
      },
      camera: { distance: 5, moves: [{ rig: "orbit", degrees: 20 }] },
    },
  ],
};
```

Add `hello` to the list in [src/films/index.ts](src/films/index.ts), then run `pnpm preview hello-16x9`. The [FilmSpec cookbook](docs/FILMSPEC_COOKBOOK.md) has a short working example of each capability.

## Make a film from pictures

```sh
pnpm direct path/to/photos --title "Summer" --subtitle "2026"
pnpm preview public/photo-films/photos/film.json --aspect 9x16 --final
pnpm qc out/final/photos-9x16.mp4
```

`pnpm direct` measures each picture and leaves out near-duplicates and blurred shots. It matches the colors, frames every shot around its subject, cuts on the beat and writes music to the film's length. Use `--music track.mp3` for your own track. The result is an ordinary film specification in JSON, so you can edit it before rendering. Everything runs on your machine, the original files are not changed, and the output folder is not stored in Git. All options are listed at the top of [scripts/direct.ts](scripts/direct.ts).

## Commands

| Command | What it does |
| :--- | :--- |
| `pnpm dev` | Open Remotion Studio |
| `pnpm preview <CompositionId>` | Render a half-size review video with sound into `out/preview` |
| `pnpm preview <id or film.json> --final` | Render the finished film with sound into `out/final` |
| `pnpm direct <folder> --title <text>` | Make a film from a folder of pictures |
| `pnpm qc <file.mp4>` | Check a video for black or frozen parts, missing sound and loudness |
| `pnpm audio:analyze <file>` | Read the tempo, beats and frequency bands of a track |
| `pnpm score` / `pnpm media` | Rebuild the demo music / demo pictures and model |
| `pnpm voice <lines.json>` | Make a draft voice-over with word timings (Windows) |
| `pnpm factory` | Build product films from a client brief ([guide](docs/FACTORY_OPERATOR_PLAYBOOK.md)) |
| `pnpm determinism <CompositionId>` | Check that frames render identically |
| `pnpm probe` | Find the best headless GPU backend for your machine |
| `pnpm format` / `pnpm lint` / `pnpm test` | Format the code / lint and type check / unit tests |

## Platform support

The project is developed and tested on Windows. The voice command needs Windows. Other platforms have not been tested.

## Documentation

- [FilmSpec cookbook](docs/FILMSPEC_COOKBOOK.md)
- [Capability catalog](docs/ENGINE_CAPABILITY_CATALOG.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Factory playbook](docs/FACTORY_OPERATOR_PLAYBOOK.md) and [Relay example](examples/studio-cut-demo/README.md)
- [Contributing](CONTRIBUTING.md)

## License

The code is available under the [MIT License](LICENSE).

Remotion has [its own license](https://www.remotion.dev/license), and some companies need to buy one. The bundled fonts use the SIL Open Font License. Their notices are in [public/fonts](public/fonts).
