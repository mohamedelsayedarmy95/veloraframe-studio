import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { compileFilm } from "../src/engine/compile/compile";
import { m1CoreTest } from "../src/films/m1-core-test";
import { m4Arabic } from "../src/films/m4-arabic";
import { formatNumber } from "../src/layer2d/layout";
import { directionOf, hasArabic, kashidaPoint, textUnits } from "../src/layer2d/text/arabic";

describe("Arabic typography", () => {
  it("picks the reading direction from the content, not from the first word", () => {
    assert.equal(directionOf("الحركة تتكلم"), "rtl");
    assert.equal(directionOf("Motion محرك الحركة الواحد"), "rtl");
    assert.equal(directionOf("One engine for everything, عربي"), "ltr");
    assert.equal(directionOf("2026"), "ltr");
  });
  it("keeps every word whole and covers the text exactly", () => {
    const text = "الكلمةُ العربية\nتتحرك كاملة";
    const units = textUnits(text);
    assert.deepEqual(
      units.map((u) => u.text),
      ["الكلمةُ", "العربية", "تتحرك", "كاملة"],
    );
    assert.deepEqual(
      units.map((u) => u.newline),
      [false, false, true, false],
    );
    for (const u of units) assert.equal(text.slice(u.start, u.start + u.text.length), u.text);
  });
  it("keeps a Latin phrase together inside an Arabic line, and only there", () => {
    assert.deepEqual(
      textUnits("محرك Motion Engine 3 واحد").map((u) => u.text),
      ["محرك", "Motion Engine 3", "واحد"],
    );
    assert.deepEqual(
      textUnits("Motion Engine").map((u) => u.text),
      ["Motion", "Engine"],
    );
  });
  it("stretches only where letters join", () => {
    const parts = (w: string) => {
      const at = kashidaPoint(w);
      return at === null ? null : [w.slice(0, at), w.slice(at)];
    };
    assert.deepEqual(parts("عربي"), ["عرب", "ي"]);
    assert.deepEqual(parts("الحركة"), ["الحرك", "ة"]);
    assert.equal(parts("دور"), null, "no letter of this word joins forward");
    assert.equal(parts("لا"), null, "lam-alef is one shape");
    assert.deepEqual(parts("مَلِك"), ["مَلِ", "ك"], "vowel marks stay on their letter");
  });
  it("writes Arabic digits and separators", () => {
    assert.equal(formatNumber(1234.5, 1, "arabic"), "١٬٢٣٤٫٥");
    assert.equal(formatNumber(2026, 0, "arabic", false), "٢٠٢٦");
    assert.equal(formatNumber(1234.5, 1), "1,234.5");
  });
  it("asks for the Arabic typeface only when a film needs it", () => {
    assert.equal(compileFilm(m4Arabic).usesArabic, true);
    assert.equal(compileFilm(m1CoreTest).usesArabic, false);
    assert.ok(hasArabic("ﻻ"));
  });
  it("lets a line of narration start after the previous one, with captions that never overlap", () => {
    const film = compileFilm(m4Arabic);
    assert.ok(Math.abs(film.markers["voice:two"] - film.markers["voice:one:end"] - 0.5) < 1e-6);
    film.captions.slice(1).forEach((p, i) => assert.ok(p.start >= film.captions[i].end - 1e-6));
    for (const p of film.captions) for (const w of p.words) assert.ok(w.start >= p.start && w.start < p.end);
  });
});
