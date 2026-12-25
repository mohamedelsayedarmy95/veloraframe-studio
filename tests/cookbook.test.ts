import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import type { AudioAnalysis } from "../src/audio/analysis";
import { compileFilm } from "../src/engine/compile/compile";
import type { FilmSpecInput } from "../src/engine/schema/film";
import analysis from "../src/films/showcase.analysis.json";

/** The cookbook's examples are run as written, so the page cannot drift from the schema. */
const page = fs.readFileSync(new URL("../docs/FILMSPEC_COOKBOOK.md", import.meta.url), "utf8").replaceAll("\r\n", "\n");
const blocks = [...page.matchAll(/^## (.+)\n[\s\S]*?```js\n([\s\S]*?)```/gm)].map(([, title, code]) => ({
  title,
  value: new Function("analysis", `return (${code});`)(analysis) as Partial<FilmSpecInput> & { id?: string },
}));
const scenes = blocks.filter((b) => b.value.id) as unknown as Array<{
  title: string;
  value: FilmSpecInput["timeline"][number];
}>;

test("the cookbook has examples", () => assert.ok(scenes.length >= 7));

for (const { title, value } of scenes) {
  test(`cookbook: ${title}`, () => {
    assert.doesNotThrow(() =>
      compileFilm({
        schemaVersion: "1",
        id: "cookbook",
        seed: 1,
        look: "keynote",
        audio: { music: { src: "a.wav", analysis: analysis as AudioAnalysis } },
        timeline: [value],
      }),
    );
  });
}

test("cookbook: Sound", () => {
  const { audio } = blocks.find((b) => b.title === "Sound")!.value;
  const { audio: plan } = compileFilm({
    schemaVersion: "1",
    id: "cookbook",
    seed: 1,
    look: "keynote",
    audio: audio!,
    timeline: [
      { id: "intro", length: "2 bars" },
      { id: "drop", length: "2 bars" },
    ],
  });
  assert.deepEqual(plan.clips.map((c) => c.kind).sort(), ["music", "sfx"]);
});
