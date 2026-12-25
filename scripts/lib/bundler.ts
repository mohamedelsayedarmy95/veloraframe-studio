import path from "node:path";
import type { BundlerOverrideFn } from "@remotion/bundler";
import { enableTailwind } from "@remotion/tailwind-v4";

export function createBundleOverride(root: string): BundlerOverrideFn {
  const typographyDir = path.join(root, "src", "typography");
  return (config) => {
    const configured = enableTailwind(config);
    return {
      ...configured,
      module: {
        ...configured.module,
        rules: [
          ...(configured.module?.rules ?? []),
          {
            // KineticText imports the network fonts. Give it the bundled ones.
            include: path.join(typographyDir, "KineticText.tsx"),
            resolve: { alias: { "./fonts$": path.join(typographyDir, "localFonts.ts") } },
          },
        ],
      },
    };
  };
}
