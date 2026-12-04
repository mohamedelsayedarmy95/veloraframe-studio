import { continueRender, delayRender, staticFile } from "remotion";
import { FONT_FAMILIES } from "../typography/localFonts";

let cachedLoad: Promise<void> | null = null;

export const FONT_ARABIC = `"SaveFixCairo", "NotoSansArabic", "Segoe UI", Tahoma, sans-serif`;
export const FONT_DISPLAY = FONT_FAMILIES.display;
export const FONT_MONO = FONT_FAMILIES.mono;

/**
 * Loads bundled NotoSansArabic locally + Cairo from @remotion/google-fonts or fallback
 * deterministically before Remotion captures a frame.
 */
export function ensureSaveFixFontsLoaded(): Promise<void> {
  if (cachedLoad) return cachedLoad;
  if (typeof document === "undefined") return Promise.resolve();

  const handle = delayRender("Loading SaveFix Arabic & Display fonts");
  cachedLoad = (async () => {
    try {
      const localArabic = new FontFace(
        "NotoSansArabic",
        `url("${staticFile("fonts/NotoSansArabic.ttf")}") format("truetype")`,
        { style: "normal", weight: "100 900" },
      );
      const loadedLocal = await localArabic.load();
      document.fonts.add(loadedLocal);

      // Load Cairo dynamically from @remotion/google-fonts if reachable, fallback gracefully to NotoSansArabic.
      try {
        const cairoMod = await import("@remotion/google-fonts/Cairo");
        const { waitUntilDone } = cairoMod.loadFont("normal", {
          weights: ["600", "700", "800", "900"],
          subsets: ["arabic", "latin"],
        });
        await waitUntilDone();
        const cairoFace = Array.from(document.fonts).find((f) => f.family.includes("Cairo") && f.status === "loaded");
        if (cairoFace) {
          document.documentElement.style.setProperty("--sf-ar-font", `"${cairoFace.family}"`);
        }
      } catch {
        // Offline/network fallback already covered by bundled NotoSansArabic.ttf
      }

      const displayFaces = [
        { fam: "Inter", file: "fonts/inter-latin.woff2", weights: ["400", "600", "700", "800", "900"] },
        { fam: "Archivo", file: "fonts/archivo-latin.woff2", weights: ["700", "800", "900"] },
        { fam: "JetBrains Mono", file: "fonts/jetbrainsmono-latin.woff2", weights: ["500", "700"] },
      ];
      await Promise.all(
        displayFaces.flatMap((d) =>
          d.weights.map(async (w) => {
            const f = new FontFace(d.fam, `url("${staticFile(d.file)}") format("woff2")`, { style: "normal", weight: w });
            const res = await f.load();
            document.fonts.add(res);
          }),
        ),
      );
    } finally {
      continueRender(handle);
    }
  })();

  return cachedLoad;
}
