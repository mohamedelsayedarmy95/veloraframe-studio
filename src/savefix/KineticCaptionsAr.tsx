import React, { useMemo } from "react";
import { createTikTokStyleCaptions, type Caption } from "@remotion/captions";
import { spring, useCurrentFrame, useVideoConfig } from "remotion";
import { FONT_ARABIC, FONT_DISPLAY } from "./ArabicFonts";

export interface KineticCaptionsProps {
  captions: Caption[];
  lang?: "ar" | "en";
  accentColor?: string;
  bottomOffsetPx?: number;
  combineTokensWithinMs?: number;
  fontSize?: number;
  maxTokensPerPage?: number;
  clauseGapMs?: number;
}

interface CaptionPage {
  startMs: number;
  durationMs: number;
  tokens: Caption[];
}

function buildClausePages(captions: Caption[], clauseGapMs: number, maxTokensPerPage: number): CaptionPage[] {
  if (captions.length === 0) return [];
  // Group contiguous tokens bounded by natural silence gaps first
  const clauses: Caption[][] = [];
  let cur: Caption[] = [];
  for (const tok of captions) {
    if (cur.length > 0 && tok.startMs - cur[cur.length - 1].endMs > clauseGapMs) {
      clauses.push(cur);
      cur = [];
    }
    cur.push(tok);
  }
  if (cur.length > 0) clauses.push(cur);

  // Split long clauses balanced into <= maxTokensPerPage words per pill
  const pages: CaptionPage[] = [];
  for (const clause of clauses) {
    const numChunks = Math.max(1, Math.ceil(clause.length / maxTokensPerPage));
    const chunkSize = Math.ceil(clause.length / numChunks);
    for (let i = 0; i < clause.length; i += chunkSize) {
      const slice = clause.slice(i, i + chunkSize);
      const startMs = slice[0].startMs;
      const endMs = slice[slice.length - 1].endMs;
      pages.push({ startMs, durationMs: Math.max(120, endMs - startMs), tokens: slice });
    }
  }
  return pages;
}

/**
 * Broadcast-grade kinetic captions driven by @remotion/captions timestamps.
 * Never splits Arabic words at character level or adds letterSpacing so cursive
 * ligatures stay 100% intact.
 */
export const KineticCaptionsLayer: React.FC<KineticCaptionsProps> = ({
  captions,
  lang = "ar",
  accentColor = "#FBBF24",
  bottomOffsetPx = 420,
  combineTokensWithinMs = 1100,
  fontSize = 46,
  maxTokensPerPage,
  clauseGapMs,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const timeMs = (frame / fps) * 1000;

  const { pages } = useMemo(() => {
    if (maxTokensPerPage !== undefined || clauseGapMs !== undefined) {
      return {
        pages: buildClausePages(captions, clauseGapMs ?? 175, maxTokensPerPage ?? 4).map((p) => ({
          startMs: p.startMs,
          durationMs: p.durationMs,
          tokens: p.tokens.map((t) => ({ ...t, fromMs: t.startMs, toMs: t.endMs })),
        })),
      };
    }
    return createTikTokStyleCaptions({
      captions,
      combineTokensWithinMilliseconds: combineTokensWithinMs,
    });
  }, [captions, combineTokensWithinMs, maxTokensPerPage, clauseGapMs]);

  const activePage = pages.find((page, i) => {
    const nextStart = pages[i + 1]?.startMs ?? Infinity;
    const pageEnd = Math.min(page.startMs + page.durationMs + 180, nextStart);
    return timeMs >= page.startMs && timeMs < pageEnd;
  });

  if (!activePage) return null;

  const pageAgeFrames = Math.max(0, ((timeMs - activePage.startMs) / 1000) * fps);
  const enterScale = spring({
    frame: pageAgeFrames,
    fps,
    config: { damping: 16, stiffness: 260, mass: 0.55 },
  });

  const isArabic = lang === "ar";

  return (
    <div
      dir={isArabic ? "rtl" : "ltr"}
      lang={isArabic ? "ar" : "en"}
      style={{
        position: "absolute",
        left: 56,
        right: 56,
        bottom: bottomOffsetPx,
        display: "flex",
        justifyContent: "center",
        pointerEvents: "none",
        zIndex: 80,
      }}
    >
      <div
        style={{
          transform: `scale(${0.92 + enterScale * 0.08})`,
          padding: "14px 26px",
          borderRadius: 24,
          backgroundColor: "rgba(5, 8, 18, 0.84)",
          border: `1.5px solid ${accentColor}55`,
          boxShadow: `0 18px 46px rgba(0,0,0,0.78), 0 0 28px ${accentColor}26`,
          backdropFilter: "blur(10px)",
          textAlign: "center",
          maxWidth: "92%",
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "center",
          alignItems: "center",
          gap: isArabic ? "10px 14px" : "8px 10px",
        }}
      >
        {activePage.tokens.map((token, idx) => {
          const active = timeMs >= token.fromMs && timeMs <= token.toMs + 60;
          const passed = timeMs > token.toMs + 60;
          return (
            <span
              key={`${token.fromMs}-${idx}`}
              style={{
                fontFamily: isArabic ? `"Cairo", ${FONT_ARABIC}` : FONT_DISPLAY,
                fontSize,
                fontWeight: 900,
                lineHeight: 1.25,
                letterSpacing: isArabic ? 0 : "-0.015em",
                color: active ? accentColor : passed ? "#FFFFFF" : "rgba(241, 245, 249, 0.72)",
                textShadow: active ? `0 0 22px ${accentColor}88, 0 4px 12px rgba(0,0,0,0.9)` : "0 4px 12px rgba(0,0,0,0.85)",
                transform: active ? "scale(1.07)" : "scale(1)",
                display: "inline-block",
              }}
            >
              {token.text.trim()}
            </span>
          );
        })}
      </div>
    </div>
  );
};
