import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const fontDir = new URL("../public/fonts/wedding/", import.meta.url);

interface WeddingFontRecord {
  readonly family: string;
  readonly file: string;
  readonly weight: string;
  readonly subset: string;
  readonly sha256: string;
  readonly license: string;
  readonly notice: string;
  readonly noticeSha256: string;
}

test("vendored Arabic faces and notices match the wedding provenance manifest", () => {
  const manifest = JSON.parse(
    readFileSync(new URL("provenance.json", fontDir), "utf8"),
  ) as WeddingFontRecord[];

  assert.deepEqual(
    [...new Set(manifest.map((face) => face.family))],
    ["Amiri", "Cairo", "Tajawal"],
  );
  assert.equal(manifest.filter((face) => face.family === "Cairo").length, 1);
  assert.equal(manifest.find((face) => face.family === "Cairo")?.weight, "200 1000");
  assert.equal(manifest.length, 6);

  for (const face of manifest) {
    const font = readFileSync(new URL(face.file, fontDir));
    const notice = readFileSync(new URL(face.notice, fontDir));
    assert.equal(font.subarray(0, 4).toString("ascii"), "wOF2");
    assert.equal(createHash("sha256").update(font).digest("hex"), face.sha256);
    assert.equal(
      createHash("sha256").update(notice).digest("hex"),
      face.noticeSha256,
    );
    assert.equal(face.license, "OFL-1.1");
    assert.equal(face.subset, "arabic");
  }
});
