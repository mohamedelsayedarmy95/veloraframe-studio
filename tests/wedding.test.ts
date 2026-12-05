import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { WEDDING_DEFAULT_PROPS } from "../src/compositions/wedding-youssef-mai/defaults";
import { splitArabicDate, toArabicIndicDigits } from "../src/compositions/wedding-youssef-mai/lib/dateLabel";
import { safeAsset } from "../src/compositions/wedding-youssef-mai/lib/safeAsset";
import {
  beatWindows,
  masterScroll,
  sceneProgress,
  sceneWindows,
  scrollOffset,
  timelineProgress,
} from "../src/compositions/wedding-youssef-mai/lib/scroll";
import { seededRandom, seededRange } from "../src/compositions/wedding-youssef-mai/lib/seededRandom";
import { WeddingPropsSchema } from "../src/compositions/wedding-youssef-mai/schema";

describe("wedding schema", () => {
  it("matches the brief defaults", () => {
    const parsed = WeddingPropsSchema.parse(WEDDING_DEFAULT_PROPS);
    assert.equal(parsed.coupleDisplayName, "يوسف & مي");
    assert.equal(parsed.weddingDateArabic, "26 مارس 2026");
    assert.equal(parsed.venueFullLabel, "نادي الجلاء — مصر الجديدة");
    assert.equal(parsed.durationInSeconds, 32);
    assert.equal(parsed.schedule.length, 3);
    assert.ok(parsed.couplePhotoPrimary.endsWith("wedding/couple-1.png"));
    assert.ok(parsed.couplePhotoSecondary.endsWith("wedding/couple-2.png"));
  });

  it("accepts overrides for every editable fact", () => {
    const parsed = WeddingPropsSchema.parse({
      ...WEDDING_DEFAULT_PROPS,
      groomName: "أحمد",
      brideName: "سارة",
      coupleDisplayName: "أحمد & سارة",
      weddingDateArabic: "1 يناير 2027",
      venueFullLabel: "قاعة النيل — القاهرة",
      closingMessage: "ألف مبروك أحمد وسارة",
      rsvpLabel: "سأحضر بكل سرور",
      durationInSeconds: 34,
      schedule: [{ label: "استقبال", time: "٦:٠٠ مساءً" }],
    });
    assert.equal(parsed.groomName, "أحمد");
    assert.equal(parsed.brideName, "سارة");
    assert.equal(parsed.coupleDisplayName, "أحمد & سارة");
    assert.equal(parsed.weddingDateArabic, "1 يناير 2027");
    assert.equal(parsed.venueFullLabel, "قاعة النيل — القاهرة");
    assert.equal(parsed.closingMessage, "ألف مبروك أحمد وسارة");
    assert.equal(parsed.rsvpLabel, "سأحضر بكل سرور");
    assert.equal(parsed.durationInSeconds, 34);
    assert.equal(parsed.schedule.length, 1);
  });

  it("rejects durations outside 30–34 s, empty schedules, and invalid colors", () => {
    assert.equal(
      WeddingPropsSchema.safeParse({
        ...WEDDING_DEFAULT_PROPS,
        durationInSeconds: 29,
      }).success,
      false,
    );
    assert.equal(
      WeddingPropsSchema.safeParse({
        ...WEDDING_DEFAULT_PROPS,
        durationInSeconds: 35,
      }).success,
      false,
    );
    assert.equal(
      WeddingPropsSchema.safeParse({
        ...WEDDING_DEFAULT_PROPS,
        schedule: [],
      }).success,
      false,
    );
    assert.equal(
      WeddingPropsSchema.safeParse({
        ...WEDDING_DEFAULT_PROPS,
        palette: { ...WEDDING_DEFAULT_PROPS.palette, gold: "gold" },
      }).success,
      false,
    );
  });
});

describe("safe asset helper", () => {
  it("resolves a valid repo-relative image path", () => {
    const asset = safeAsset("wedding/couple-1.png");
    assert.equal(asset.isFallback, false);
    assert.ok(asset.src?.endsWith("wedding/couple-1.png"));
  });

  it("falls back for empty, whitespace, and non-image strings", () => {
    assert.deepEqual(safeAsset(""), { src: null, isFallback: true });
    assert.deepEqual(safeAsset("   "), { src: null, isFallback: true });
    assert.deepEqual(safeAsset("wedding/readme.txt"), {
      src: null,
      isFallback: true,
    });
    assert.deepEqual(safeAsset(undefined), { src: null, isFallback: true });
  });

  it("passes through rooted and absolute image URLs and supports query strings", () => {
    assert.equal(safeAsset("/wedding/couple-2.png").src, "/wedding/couple-2.png");
    assert.equal(
      safeAsset("https://example.com/photo.webp").src,
      "https://example.com/photo.webp",
    );
    const query = safeAsset("wedding/couple-1.png?version=2");
    assert.equal(query.isFallback, false);
    assert.ok(query.src?.includes("couple-1.png?version=2"));
  });

  it("rejects control characters without throwing", () => {
    assert.deepEqual(safeAsset("wedding/\u0000.jpg"), {
      src: null,
      isFallback: true,
    });
  });
});

describe("seeded pseudo-random", () => {
  it("is stable for the same frame and different for another frame", () => {
    assert.equal(seededRandom(42), seededRandom(42));
    assert.notEqual(seededRandom(42), seededRandom(43));
    assert.equal(seededRange(42, 5, 9), seededRange(42, 5, 9));
  });

  it("stays inside the requested range", () => {
    for (const seed of [0, 1, 42, 1920]) {
      const value = seededRandom(seed);
      assert.ok(value >= 0 && value < 1);
      const ranged = seededRange(seed, -10, 10);
      assert.ok(ranged >= -10 && ranged < 10);
    }
  });
});

describe("master scroll and scene mapping", () => {
  it("maps the 1920-frame reference to the five documented beats", () => {
    assert.deepEqual(
      beatWindows(1920).map((beat) => [beat.start, beat.end]),
      [
        [0, 180],
        [180, 540],
        [540, 900],
        [900, 1440],
        [1440, 1920],
      ],
    );
  });

  it("scales beats for a 30 s duration and keeps scene overlaps", () => {
    assert.deepEqual(
      beatWindows(1800).map((beat) => [beat.start, beat.end]),
      [
        [0, 169],
        [169, 506],
        [506, 844],
        [844, 1350],
        [1350, 1800],
      ],
    );
    assert.deepEqual(
      sceneWindows(1920).map((scene) => [
        scene.sequenceStart,
        scene.sequenceLength,
      ]),
      [
        [0, 180],
        [150, 390],
        [510, 390],
        [870, 570],
        [1410, 510],
      ],
    );
  });

  it("is monotonic, clamped, and reaches exactly one at the end", () => {
    assert.equal(masterScroll(0, 60, 1920), 0);
    assert.ok(Math.abs(masterScroll(1920, 60, 1920) - 1) < 1e-9);

    let previous = 0;
    for (let frame = 0; frame <= 1920; frame += 30) {
      const value = masterScroll(frame, 60, 1920);
      assert.ok(value >= previous - 1e-9);
      assert.ok(value >= 0 && value <= 1);
      previous = value;
    }
  });

  it("clamps offsets and scene progress at both ends", () => {
    assert.equal(scrollOffset(-1, 100), 0);
    assert.equal(scrollOffset(0, 100), 0);
    assert.equal(scrollOffset(0.5, 100), 50);
    assert.equal(scrollOffset(1, 100), 100);
    assert.equal(scrollOffset(2, 100), 100);

    assert.equal(sceneProgress(-1, 0, 10), 0);
    assert.equal(sceneProgress(5, 0, 10), 0.5);
    assert.equal(sceneProgress(11, 0, 10), 1);
    assert.equal(sceneProgress(5, 10, 10), 1);
  });

  it("advances the chrome rail linearly and clamps at the final frame", () => {
    assert.equal(timelineProgress(0, 1920), 0);
    assert.ok(Math.abs(timelineProgress(959.5, 1920) - 0.5) < 1e-9);
    assert.equal(timelineProgress(1919, 1920), 1);
    assert.equal(timelineProgress(2500, 1920), 1);
    assert.equal(timelineProgress(-10, 1920), 0);
  });
});

describe("date label helpers", () => {
  it("splits the recommended Latin-day / Arabic-month / Latin-year form", () => {
    assert.deepEqual(splitArabicDate("26 مارس 2026"), {
      day: "26",
      month: "مارس",
      year: "2026",
      isSplit: true,
    });
  });

  it("keeps an Arabic-Indic date as one text run", () => {
    assert.deepEqual(splitArabicDate("٢٦ مارس ٢٠٢٦"), {
      day: "",
      month: "٢٦ مارس ٢٠٢٦",
      year: "",
      isSplit: false,
    });
  });

  it("converts the decorative year to Arabic-Indic digits", () => {
    assert.equal(toArabicIndicDigits("2026"), "٢٠٢٦");
  });
});
