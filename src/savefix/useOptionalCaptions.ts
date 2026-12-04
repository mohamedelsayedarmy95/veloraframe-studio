import { useEffect, useState } from "react";
import { continueRender, delayRender, staticFile } from "remotion";
import type { Caption } from "@remotion/captions";

export function useOptionalCaptions(relativePublicPath: string): Caption[] {
  const [captions, setCaptions] = useState<Caption[]>([]);

  useEffect(() => {
    let active = true;
    const handle = delayRender(`load-captions:${relativePublicPath}`);

    fetch(staticFile(relativePublicPath))
      .then((res) => (res.ok ? res.json() : []))
      .then((data: unknown) => {
        if (active && Array.isArray(data)) {
          setCaptions(data as Caption[]);
        }
      })
      .catch(() => {
        // Fallback safely when generated caption asset is absent in CI
      })
      .finally(() => {
        continueRender(handle);
      });

    return () => {
      active = false;
    };
  }, [relativePublicPath]);

  return captions;
}
