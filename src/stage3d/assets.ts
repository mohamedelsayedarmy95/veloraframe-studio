import { useEffect, useLayoutEffect, useState } from "react";
import { cancelRender, continueRender, delayRender } from "remotion";
import { useThree } from "@react-three/fiber";

/**
 * Asynchronous scene content (logos, images, models, traced text). Loaded once per page and shared.
 * The render is held until the asset exists and the canvas has been drawn with it, so no frame is
 * ever captured with something missing.
 */
interface Entry {
  promise: Promise<unknown>;
  value?: unknown;
}
const cache = new Map<string, Entry>();

export function loadAsset<T>(key: string, load: () => Promise<T>): Promise<T> {
  let entry = cache.get(key);
  if (!entry) {
    const created: Entry = { promise: load().then((value) => (created.value = value)) };
    cache.set(key, created);
    entry = created;
  }
  return entry.promise as Promise<T>;
}

/** `key` must identify the asset completely and stay the same while the component is mounted. Null loads nothing. */
export function useAsset<T>(key: string | null, load: () => Promise<T>): T | null {
  const ready = () => (key === null ? null : ((cache.get(key)?.value as T | undefined) ?? null));
  const [asset, setAsset] = useState<T | null>(ready);
  const [handle] = useState<number | null>(() =>
    key !== null && ready() === null ? delayRender(`Loading ${key}`) : null,
  );
  const advance = useThree((s) => s.advance);

  useEffect(() => {
    if (key === null || asset !== null) return;
    let alive = true;
    loadAsset(key, load)
      .then((value) => alive && setAsset(value))
      .catch((err: Error) => cancelRender(err));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` identifies what `load` loads
  }, [key, asset]);

  useLayoutEffect(() => {
    if (asset !== null && handle !== null) {
      advance(performance.now()); // draw the canvas again before the frame is captured
      continueRender(handle);
    }
  }, [asset, handle, advance]);

  // A component that unmounts early must not hold the render for ever.
  useEffect(() => () => void (handle !== null && continueRender(handle)), [handle]);

  return asset;
}
