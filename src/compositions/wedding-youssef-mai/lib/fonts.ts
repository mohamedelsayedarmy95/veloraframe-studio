import { cancelRender, continueRender, delayRender, staticFile } from "remotion";
import { loadLocalFonts } from "../../../typography/localFonts";

interface WeddingFace {
  readonly family: string;
  readonly file: string;
  readonly weight: string;
}

const WEDDING_FACES: readonly WeddingFace[] = [
  { family: "Amiri", file: "amiri-400-arabic.woff2", weight: "400" },
  { family: "Amiri", file: "amiri-700-arabic.woff2", weight: "700" },
  { family: "Cairo", file: "cairo-arabic.woff2", weight: "200 1000" },
  { family: "Tajawal", file: "tajawal-400-arabic.woff2", weight: "400" },
  { family: "Tajawal", file: "tajawal-500-arabic.woff2", weight: "500" },
  { family: "Tajawal", file: "tajawal-700-arabic.woff2", weight: "700" },
];

let cachedLoad: Promise<void> | null = null;

/**
 * Loads the vendored Arabic subsets plus the Latin faces used for numerals. Files are
 * served from public/fonts, so the render never reaches the network.
 */
export function ensureWeddingFontsLoaded(): Promise<void> {
  if (cachedLoad) return cachedLoad;
  if (typeof document === "undefined") return Promise.resolve();

  const handle = delayRender("Loading Youssef & Mai wedding fonts");
  cachedLoad = Promise.all([
    loadLocalFonts(document),
    ...WEDDING_FACES.map(async ({ family, file, weight }) => {
      const face = new FontFace(
        family,
        `url("${staticFile(`fonts/wedding/${file}`)}") format("woff2")`,
        { style: "normal", weight },
      );
      const loaded = await face.load();
      document.fonts.add(loaded);
    }),
  ])
    .then(() => {
      continueRender(handle);
    })
    .catch((error: unknown) => {
      cachedLoad = null;
      cancelRender(
        error instanceof Error
          ? error
          : new Error("Could not load bundled wedding fonts"),
      );
    });

  return cachedLoad;
}
