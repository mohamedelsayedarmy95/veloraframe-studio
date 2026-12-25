# Contributing

1. Open an issue first for a large change, so the approach can be agreed.
2. Create a branch from `main` and keep each pull request to one topic.
3. Run `pnpm format`, `pnpm lint`, `pnpm test` and `pnpm test:factory` before you open the pull request. If you changed rendering, also run `pnpm determinism <CompositionId>`.

## Rules for the engine

- Every animated value must be a pure function of the current frame. Do not use `Math.random`, clock reads or helpers that animate themselves.
- Keep the engine general. Films for a specific product or client belong in their own project.
- When you add a capability, add an example to the [cookbook](docs/FILMSPEC_COOKBOOK.md). The tests compile every example there.
- Do not commit client media, personal files, credentials or rendered videos.
