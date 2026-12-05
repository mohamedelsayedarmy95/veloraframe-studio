import { staticFile } from "remotion";

const IMAGE_PATH = /\.(?:avif|gif|jpe?g|png|webp)(?:[?#].*)?$/i;
const ROOTED_OR_ABSOLUTE = /^(?:[a-z][a-z0-9+.-]*:|\/\/|\/)/i;

export interface SafeAsset {
  readonly src: string | null;
  readonly isFallback: boolean;
}

/**
 * Validates a photo prop and resolves repo-relative paths through staticFile().
 * Empty, whitespace-only, and non-image strings become a fallback instead of a
 * broken <Img> or a thrown error.
 */
export function safeAsset(value: string | null | undefined): SafeAsset {
  if (typeof value !== "string") return { src: null, isFallback: true };

  const trimmed = value.trim();
  if (trimmed.length === 0) return { src: null, isFallback: true };
  for (const character of trimmed) {
    if (character.charCodeAt(0) < 32) {
      return { src: null, isFallback: true };
    }
  }
  if (!IMAGE_PATH.test(trimmed)) return { src: null, isFallback: true };

  const suffixIndex = trimmed.search(/[?#]/);
  const path = suffixIndex === -1 ? trimmed : trimmed.slice(0, suffixIndex);
  const suffix = suffixIndex === -1 ? "" : trimmed.slice(suffixIndex);
  const resolved = ROOTED_OR_ABSOLUTE.test(path) ? path : staticFile(path);

  return { src: `${resolved}${suffix}`, isFallback: false };
}
