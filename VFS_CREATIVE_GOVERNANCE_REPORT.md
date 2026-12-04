# VeloraFrame Studio Creative Governance V1

Mission `VFS-CREATIVE-GOVERNANCE-01` · 2026-11-23 · Africa/Cairo

**Verdict — PASS for the V1 technical governance workflow.** Creative approval and actual client release remain separate decisions.

## Implementation and files

| Files | Change |
| --- | --- |
| `AGENTS.md`, `CLAUDE.md`, `GEMINI.md` | Added repository entrypoints that refer to the shared standards. Codex discovers the root instructions and follows the document references. Claude Code and Gemini CLI import the constitution using their native file syntax. Sibling directories receive no automatic inheritance. [Codex](https://developers.openai.com/codex/guides/agents-md) · [Claude Code](https://code.claude.com/docs/en/memory#import-additional-files) · [Gemini CLI](https://geminicli.com/docs/cli/gemini-md/) |
| `docs/PRODUCTION_CONSTITUTION.md`, `docs/CINEMATIC_QUALITY_STANDARD.md`, `docs/ENGINE_CAPABILITY_CATALOG.md`, `docs/CREATIVE_ACCEPTANCE_GATES.md` | Added the shared production principles, human review standard, evidence-indexed capability inventory, and operator contract. |
| `docs/ARCHITECTURE.md`, `docs/FACTORY_OPERATOR_PLAYBOOK.md` | Linked the new workflow from the existing architecture and operator documentation. |
| `package.json`, `scripts/validate-production.ts`, `scripts/lib/production.ts` | Added the production validation command. It validates a FilmSpec, delegates brief preflight to Factory, or rechecks a master and its evidence. |
| `scripts/factory.ts`, `scripts/lib/client-render.ts`, `scripts/lib/delivery.ts` | Integrated preflight, automatic full-master evidence, and evidence-gated final handoff into the existing commands. |
| `src/engine/client/brief.ts`, `src/engine/compile/compile.ts` | Shared the existing render-rights schema with delivery and moved detection of mismatched morph shapes and time keys forward into compilation. |
| `tests/production-governance.test.ts`, `tests/factory-render.integration.ts` | Exercised real CLI entrypoints, positive and rejected evidence, exact local handoff, and decoded PNG repeatability. |
| `VFS_CREATIVE_GOVERNANCE_REPORT.md` | Consolidated this mission's verification and scope. |

The [capability catalog](docs/ENGINE_CAPABILITY_CATALOG.md) covers the 3D scene graph, camera and lighting rigs, materials and shaders, post-processing, motion and springs, transitions, 2D and device presentation, typography and RTL, audio and synchronization, editorial recipes, and delivery. Each entry names implementation paths, configuration, examples, verification status, and known costs. The inventory identifies Arabic fallback and legacy FFT visuals separately from validated production paths. No new effects were needed.

## Enforced profiles and boundaries

| Profile | Machine gate | Human gate |
| --- | --- | --- |
| Draft / Preview | Existing supported brief and FilmSpec versions, unique output ratios, positive frame counts, required local media, safe paths, scan and plan checks, operator render-rights declaration, and MP4 conformance where encoded. Previews still support sampled stills and ranges. | Review as needed. Narration and destination loudness targets are optional. |
| Silent Picture Lock | Full 30 fps H.264 High SDR MP4, exact requested frame count, constant cadence, expected aspect dimensions, full decode, silent stream inventory, encoded contact sheet and two same-frame PNGs per aspect. The validator checks hashes and decoded pixels. | Record a review against the exact master hash. Creative approval remains pending. |
| Final Audio Master | The picture contract plus one 48 kHz stereo AAC stream at sample zero for the exact picture duration. Requires the renderer's audio source and cue hash records, checks measured LUFS and dBTP against declared limits, and verifies the master/report/evidence association. | Owner or director records creative approval separately. Operator records audio rights provenance and reviews perceptual sync. |

`pnpm factory render` runs the technical checks. Existing `--profile master` selects silent picture for a non-editorial brief and final audio for an editorial brief. `--production` selects a lifecycle profile explicitly. Full masters automatically produce the technical evidence, and failed rendering or PNG comparison leaves the batch unpublished. The final-audio render is a candidate until approval and evidence are present.

`pnpm factory deliver --release --evidence <file>` verifies a local snapshot of the input against its receipt and evidence before writing the exact master to a final local handoff. The existing `factory deliver` still produces a local-review derivative with publication clearance unestablished, including for eligible older masters. Production preflight and acceptance can also run independently via `pnpm validate:production`. The [acceptance gates](docs/CREATIVE_ACCEPTANCE_GATES.md) include commands and the JSON evidence format.

## Verification

| Local command | Result |
| --- | --- |
| `pnpm run typecheck` | Exit 0. |
| `pnpm run lint` | Exit 0, four existing warnings in `src/looks/index.ts`, `src/stage3d/Stage.tsx`, and `src/stage3d/plan.ts`. |
| `pnpm exec eslint` on all changed TypeScript files | Exit 1 for the pre-existing `no-unsafe-finally` in Factory's report cleanup. The same targeted check on the other changed TypeScript files exited 0. The standard repository ESLint command covers `src`. |
| `pnpm test` | Exit 0, 62 passed, including four governance cases exercising the real CLI. |
| `pnpm run test:factory` | Exit 0, three passed. |
| `pnpm run test:factory-render` | Exit 0, two passed. Independent preview still jobs produced equal decoded pixels. A six-second square master published 180 frames with automatic evidence and passed silent picture lock. |
| `pnpm validate:production --help` | Exit 0, all three documented entrypoints shown. |
| `pnpm exec remotion compositions src/index.ts` | Exit 0, all eight IDs registered. |
| `git diff --check` | Exit 0. Git printed its working-copy LF/CRLF notices. |

Positive fixtures exercised the existing M1 FilmSpec, a supported Client Brief, legacy Factory validation and delivery, a Remotion silent master, and a final local handoff with a synthetic AAC bed and timed effect assembled by the existing mixer. The final handoff preserved the verified MP4 SHA-256.

Negative fixtures rejected an unsupported FilmSpec version, invalid camera, mismatched morph keys, duplicate scenes and ratios, unsafe and missing SVGs, unsafe and missing brief assets, absent rights declaration, incompatible master FPS, master/preview conflicts, partial master requests, a missing audio program, mismatched approval hash, corrupt PNG evidence, missing final approval, out-of-range loudness and peak, a wrong frame count, and malformed MP4 data even when its receipt hash matched. Failed handoffs produced no final batches.

## Compatibility, authority, and remaining risks

- The Factory still accepts v1 brief migration and strict v2. FilmSpec v1, legacy editorial modes, 30/60 fps previews, and the 30 fps Factory Master encoder remain supported. The registration check retained the three M1 IDs, three M2 IDs, `FactoryFilm`, and `GpuProbe`. Valid M1/M2 runtime sources and render presets stayed intact. GitHub Actions was inspected locally. Its existing unit test step includes the new governance tests.
- The recorded pixel gate covers one frame per master aspect and the selected local browser/FFmpeg configuration. It does not qualify cross-machine repeatability or every frame of motion. The final-audio test used a short synthetic encoded picture and the real audio assembler. This mission's full Remotion render was the smallest supported silent square master.
- The owner or director reviews the story, accuracy of the demo, camera and lighting, choreography, typography, mobile readability, and perceived sound and sync. The CLI can confirm the record matches the master, measure technical properties, and confirm required fields. It cannot authenticate the reviewer, verify the underlying legal records, or determine aesthetic quality.
- Project and platform qualification beyond MP4/H.264/AAC SDR, full RTL, and real client creative approval remain open. SaveFix media and private production materials were excluded from validation.

## Final Git status

The mission began on `engine/v1` at `554faa32911f04d77557a0e225aa63d6d010fedc`, equal to the local upstream tracking ref. The final branch points to the same commit. The files listed above are local changes with an empty index. Pre-existing untracked client/project folders, the private SaveFix source, and helper scripts remain outside the mission changes. No commit, merge, push, publication, or archive removal took place.

Working-copy SHA-256 values matched before and after the mission.

| Protected file | SHA-256 |
| --- | --- |
| `src/motion/springPresets.ts` | `5894c28146490a8cb395d7a894aef88c56948d55e1ab792c22233fff98effea5` |
| `src/motion/ChromaticAberration.tsx` | `062a5de4bc3d7d20f2179ec236604862af8616d97a58f0067ed630df74d6cad8` |
| `src/audio/useAudioReactive.ts` | `bc7199b53cc6ae12d5623c345489c930da62b31b1e9386d2bd145a2d487267d8` |
| `src/typography/KineticText.tsx` | `435706b82e419569085f90744f337851c3adc1fb78f755842e6680f7ec0d2007` |
| `src/typography/fonts.ts` | `a7beeca032e3525d9140377414ad71febf207ab2cb81dfa70ce4b951d19cfa8a` |
