import React from "react";
import {
  AbsoluteFill,
  Img,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { FONT_ARABIC, FONT_DISPLAY, FONT_MONO } from "./ArabicFonts";

export const SAVEFIX_COLORS = {
  cyan: "#00f2fe",
  emerald: "#00ffa3",
  gold: "#fbbf24",
  coral: "#fb7185",
  blueGlow: "#38bdf8",
} as const;

export interface SpotlightBox {
  topPct: number;
  heightPct: number;
  color: string;
  startFrame: number;
  label?: string;
}

/**
 * Titanium-obsidian floating device bezel showcasing real SaveFix screenshots
 * with audio-synced spotlight callout regions and optional virtual tap ripples.
 */
export const ObsidianPhoneCard: React.FC<{
  src: string;
  width: number;
  aspectRatio?: number;
  accent: string;
  rotateY?: number;
  rotateX?: number;
  spotlights?: SpotlightBox[];
  tapAtFrame?: number;
  tapPosPct?: { x: number; y: number };
}> = ({
  src,
  width,
  aspectRatio = 2340 / 1080,
  accent,
  rotateY = -10,
  rotateX = 3,
  spotlights = [],
  tapAtFrame,
  tapPosPct = { x: 50, y: 31 },
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const height = Math.round(width * aspectRatio);
  const floatY = Math.sin((frame / fps) * 2.1) * 7;
  const tiltSwayY = Math.sin((frame / fps) * 1.35) * 1.6;
  const tiltSwayX = Math.cos((frame / fps) * 1.05) * 0.7;

  const tapAge = tapAtFrame !== undefined ? frame - tapAtFrame : -1;
  const tapProgress = tapAge >= 0 ? Math.min(1, tapAge / 34) : 0;
  const tapRecoil =
    tapAge >= 0 && tapAge < 18
      ? 1 - 0.016 * Math.sin((tapAge / 18) * Math.PI)
      : 1;

  return (
    <div
      style={{
        width,
        height,
        borderRadius: Math.round(width * 0.115),
        padding: Math.max(6, Math.round(width * 0.028)),
        background: `linear-gradient(145deg, rgba(148,163,184,0.46) 0%, #090e1c 46%, rgba(56,189,248,0.34) 100%)`,
        transform: `perspective(1500px) rotateY(${rotateY + tiltSwayY}deg) rotateX(${rotateX + tiltSwayX}deg) translateY(${floatY}px) scale(${tapRecoil})`,
        boxShadow: `0 28px 75px rgba(0,0,0,0.92), 0 0 46px ${accent}42, inset 0 1px 2px rgba(255,255,255,0.3)`,
        position: "relative",
      }}
    >
      <div
        style={{
          position: "absolute",
          top: Math.round(width * 0.045),
          left: "50%",
          width: Math.max(7, Math.round(width * 0.032)),
          height: Math.max(7, Math.round(width * 0.032)),
          borderRadius: "50%",
          transform: "translateX(-50%)",
          backgroundColor: "#020617",
          zIndex: 20,
        }}
      />
      <div
        style={{
          width: "100%",
          height: "100%",
          borderRadius: Math.round(width * 0.09),
          overflow: "hidden",
          backgroundColor: "#040712",
          position: "relative",
        }}
      >
        <Img
          src={staticFile(src)}
          style={{
            width: "100%",
            height: "100%",
            objectFit: "cover",
            objectPosition: "top center",
          }}
        />

        {spotlights.map((spot, i) => {
          const spotAge = frame - spot.startFrame;
          const p = spring({
            frame: Math.max(0, spotAge),
            fps,
            config: { damping: 15, stiffness: 210 },
          });
          if (spotAge < 0) return null;
          const scanFrac = Math.min(1, spotAge / 26);
          const pulseGlow = 0.85 + 0.15 * Math.sin((spotAge / fps) * 5.0);
          return (
            <div
              key={i}
              style={{
                position: "absolute",
                left: "3.5%",
                right: "3.5%",
                top: `${spot.topPct}%`,
                height: `${spot.heightPct}%`,
                borderRadius: 12,
                border: `2.5px solid ${spot.color}`,
                backgroundColor: `${spot.color}18`,
                boxShadow: `0 0 ${Math.round(26 * pulseGlow)}px ${spot.color}70, inset 0 0 16px ${spot.color}26`,
                opacity: p,
                transform: `scale(${0.96 + p * 0.04})`,
                overflow: "visible",
                pointerEvents: "none",
              }}
            >
              {scanFrac < 1 ? (
                <div
                  style={{
                    position: "absolute",
                    left: 0,
                    right: 0,
                    top: `${scanFrac * 88}%`,
                    height: 3,
                    borderRadius: 999,
                    background: `linear-gradient(90deg, transparent 0%, ${spot.color} 50%, transparent 100%)`,
                    boxShadow: `0 0 14px ${spot.color}`,
                    opacity: 1 - scanFrac * 0.6,
                  }}
                />
              ) : null}
              {spot.label ? (
                <div
                  style={{
                    position: "absolute",
                    bottom: -14,
                    right: 12,
                    padding: "3px 10px",
                    borderRadius: 999,
                    backgroundColor: "#020617f2",
                    border: `1px solid ${spot.color}`,
                    boxShadow: `0 0 12px ${spot.color}44`,
                    fontFamily: FONT_MONO,
                    fontSize: Math.max(9, Math.round(width * 0.032)),
                    fontWeight: 700,
                    color: spot.color,
                    whiteSpace: "nowrap",
                  }}
                >
                  {spot.label}
                </div>
              ) : null}
            </div>
          );
        })}

        {tapAge >= 0 && tapProgress < 1 ? (
          <>
            <div
              style={{
                position: "absolute",
                left: `${tapPosPct.x}%`,
                top: `${tapPosPct.y}%`,
                width: width * 0.16,
                height: width * 0.16,
                borderRadius: "50%",
                transform: `translate(-50%, -50%) scale(${0.45 + tapProgress * 1.55})`,
                border: `3px solid ${SAVEFIX_COLORS.emerald}`,
                backgroundColor: `${SAVEFIX_COLORS.emerald}28`,
                boxShadow: `0 0 26px ${SAVEFIX_COLORS.emerald}`,
                opacity: 1 - tapProgress,
                pointerEvents: "none",
              }}
            />
            <div
              style={{
                position: "absolute",
                left: `${tapPosPct.x}%`,
                top: `${tapPosPct.y}%`,
                width: width * 0.07,
                height: width * 0.07,
                borderRadius: "50%",
                transform: `translate(-50%, -50%) scale(${1 - tapProgress * 0.4})`,
                backgroundColor: "#FFFFFF",
                boxShadow: `0 0 18px ${SAVEFIX_COLORS.emerald}`,
                opacity: Math.max(0, 1 - tapProgress * 1.7),
                pointerEvents: "none",
              }}
            />
          </>
        ) : null}
      </div>
    </div>
  );
};

/** Editorial RTL headline + SaveFix glowing badge chip anchored safely per aspect. */
export const SceneHeader: React.FC<{
  tag: string;
  tagColor: string;
  headlinePre: string;
  headlineAccent: string;
  headlinePost?: string;
  isPortrait: boolean;
}> = ({ tag, tagColor, headlinePre, headlineAccent, headlinePost = "", isPortrait }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = spring({ frame, fps, config: { damping: 18, stiffness: 190, mass: 0.7 } });

  return (
    <div
      dir="rtl"
      lang="ar"
      style={{
        position: "absolute",
        top: isPortrait ? 128 : 78,
        left: isPortrait ? 64 : 88,
        right: isPortrait ? 64 : undefined,
        maxWidth: isPortrait ? undefined : 760,
        opacity: enter,
        transform: `translateY(${(1 - enter) * 22}px)`,
        zIndex: 40,
      }}
    >
      <div
        dir="ltr"
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 10,
          padding: "7px 16px",
          borderRadius: 999,
          backgroundColor: "rgba(6, 12, 24, 0.84)",
          border: `1px solid ${tagColor}66`,
          boxShadow: `0 0 24px ${tagColor}24`,
          marginBottom: 14,
        }}
      >
        <Img src={staticFile("savefix/logo/logo_official_transparent.png")} style={{ width: 22, height: 22 }} />
        <span
          style={{
            fontFamily: FONT_MONO,
            fontSize: isPortrait ? 14 : 15,
            fontWeight: 700,
            color: tagColor,
            letterSpacing: "0.1em",
          }}
        >
          {tag}
        </span>
      </div>
      <div
        style={{
          fontFamily: `"Cairo", ${FONT_ARABIC}`,
          fontSize: isPortrait ? 52 : 50,
          fontWeight: 900,
          lineHeight: 1.18,
          letterSpacing: 0,
          color: "#F8FAFC",
          textShadow: "0 10px 30px rgba(0,0,0,0.85)",
          textAlign: "right",
          maxWidth: isPortrait ? undefined : 680,
        }}
      >
        {headlinePre}
        <span style={{ color: tagColor, textShadow: `0 0 26px ${tagColor}66` }}>{headlineAccent}</span>
        {headlinePost}
      </div>
    </div>
  );
};

/** IronLink-style non-wrapping telemetry cards stacked with clean stagger springs. */
export const TelemetryPillStrip: React.FC<{
  items: Array<{ label: string; value: string; color: string }>;
  isPortrait: boolean;
}> = ({ items, isPortrait }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: isPortrait ? 14 : 16,
        width: isPortrait ? 310 : 540,
      }}
    >
      {items.map((item, idx) => {
        const localFrame = Math.max(0, frame - (10 + idx * 8));
        const p = spring({
          frame: localFrame,
          fps,
          config: { damping: 15, stiffness: 185 },
        });
        const shineX = interpolate(localFrame, [4, 28], [-60, 140], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });
        const pulseDot = 0.65 + 0.35 * Math.sin((frame / fps) * 4.5 + idx * 1.2);
        return (
          <div
            key={item.label}
            style={{
              padding: isPortrait ? "14px 18px" : "16px 22px",
              borderRadius: 16,
              backgroundColor: "rgba(6, 11, 23, 0.88)",
              border: `1px solid ${item.color}4A`,
              borderLeft: `4px solid ${item.color}`,
              boxShadow: `0 16px 38px rgba(0,0,0,0.78), 0 0 24px ${item.color}20`,
              opacity: p,
              transform: `translateX(${(1 - p) * -22}px) scale(${0.96 + p * 0.04})`,
              position: "relative",
              overflow: "hidden",
            }}
          >
            {localFrame > 4 && localFrame < 28 ? (
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  background: `linear-gradient(105deg, transparent ${shineX - 25}%, rgba(255,255,255,0.14) ${shineX}%, transparent ${shineX + 25}%)`,
                  pointerEvents: "none",
                }}
              />
            ) : null}
            <div style={{ display: "flex", alignItems: "center", gap: 7, fontFamily: FONT_MONO, fontSize: 13, fontWeight: 700, color: "#94A3B8", letterSpacing: "0.08em" }}>
              <span
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: "50%",
                  backgroundColor: item.color,
                  boxShadow: `0 0 8px ${item.color}`,
                  opacity: pulseDot,
                  flexShrink: 0,
                }}
              />
              <span>{item.label}</span>
            </div>
            <div style={{ fontFamily: FONT_DISPLAY, fontSize: isPortrait ? 26 : 32, fontWeight: 900, color: item.color, marginTop: 4 }}>
              {item.value}
            </div>
          </div>
        );
      })}
    </div>
  );
};

export const SceneFadeWrapper: React.FC<{ durationFrames: number; children: React.ReactNode }> = ({ durationFrames, children }) => {
  const frame = useCurrentFrame();
  const fadeOut = interpolate(frame, [Math.max(0, durationFrames - 16), durationFrames], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  return <AbsoluteFill style={{ opacity: fadeOut }}>{children}</AbsoluteFill>;
};

/** Grand Finale brand lockup positioned below the extruded 3D emblem & particle halo. */
export const SaveFixEmblemCtaOverlay: React.FC<{
  isPortrait: boolean;
  topLabel?: string;
  taglinePre?: string;
  taglineAccent?: string;
  badgeRevealFrame?: number;
}> = ({
  isPortrait,
  topLabel = "ENCRYPTED • LOCAL-FIRST • BIOMETRIC LOCK",
  taglinePre = "حياتك، طاقتك، وفلوسك في ",
  taglineAccent = "عقل واحد مشفّر.",
  badgeRevealFrame = 150,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const pop = spring({ frame: Math.max(0, frame - 36), fps, config: { damping: 15, stiffness: 160 } });
  const badgePop = spring({ frame: Math.max(0, frame - badgeRevealFrame), fps, config: { damping: 14, stiffness: 175 } });

  return (
    <AbsoluteFill style={{ pointerEvents: "none", zIndex: 45 }}>
      <div
        style={{
          position: "absolute",
          top: isPortrait ? 132 : 64,
          left: isPortrait ? 64 : 88,
          opacity: pop,
        }}
      >
        <div style={{ fontFamily: FONT_MONO, fontSize: 16, fontWeight: 700, color: SAVEFIX_COLORS.emerald, letterSpacing: "0.14em" }}>
          {topLabel}
        </div>
      </div>

      <div
        style={{
          position: "absolute",
          left: isPortrait ? 56 : 88,
          right: isPortrait ? 56 : 88,
          bottom: isPortrait ? 470 : 146,
          display: "flex",
          flexDirection: isPortrait ? "column" : "row",
          alignItems: isPortrait ? "center" : "flex-end",
          justifyContent: "space-between",
          gap: isPortrait ? 20 : 48,
          opacity: pop,
          transform: `translateY(${(1 - pop) * 28}px)`,
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: isPortrait ? "center" : "flex-start",
            textAlign: isPortrait ? "center" : "left",
          }}
        >
          <div style={{ display: "inline-flex", alignItems: "center", gap: 18 }}>
            <Img
              src={staticFile("savefix/logo/logo_official_transparent.png")}
              style={{
                width: isPortrait ? 92 : 96,
                height: isPortrait ? 92 : 96,
                filter: "drop-shadow(0 0 28px rgba(0,255,163,0.62))",
              }}
            />
            <div>
              <div
                style={{
                  fontFamily: FONT_DISPLAY,
                  fontSize: isPortrait ? 72 : 76,
                  fontWeight: 900,
                  lineHeight: 0.96,
                  color: "#FFFFFF",
                }}
              >
                SaveFix
              </div>
              <div style={{ fontFamily: FONT_MONO, fontSize: 16, fontWeight: 700, color: SAVEFIX_COLORS.gold, marginTop: 6 }}>
                5.0★ GOOGLE PLAY • LIFE BRAIN OS
              </div>
            </div>
          </div>

          <div
            dir="rtl"
            lang="ar"
            style={{
              marginTop: 18,
              fontFamily: `"Cairo", ${FONT_ARABIC}`,
              fontSize: isPortrait ? 34 : 40,
              fontWeight: 800,
              lineHeight: 1.28,
              letterSpacing: 0,
              color: "#E2E8F0",
              maxWidth: isPortrait ? 920 : undefined,
            }}
          >
            {taglinePre}
            <span style={{ color: SAVEFIX_COLORS.emerald }}>
              {taglineAccent.includes("Google Play") ? (
                <>
                  {taglineAccent.replace("Google Play", "")}
                  <span style={{ whiteSpace: "nowrap" }}>Google Play</span>
                </>
              ) : (
                taglineAccent
              )}
            </span>
          </div>
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: isPortrait ? "center" : "flex-end",
            gap: 14,
            opacity: badgePop,
            transform: `scale(${0.92 + badgePop * 0.08})`,
          }}
        >
          <div
            style={{
              padding: "12px 24px",
              borderRadius: 999,
              backgroundColor: "rgba(6, 15, 29, 0.92)",
              border: `1.5px solid ${SAVEFIX_COLORS.cyan}`,
              boxShadow: `0 0 28px ${SAVEFIX_COLORS.cyan}40`,
              display: "inline-flex",
              alignItems: "center",
              gap: 12,
            }}
          >
            <span style={{ fontFamily: FONT_DISPLAY, fontSize: 22, fontWeight: 800, color: "#FFFFFF" }}>SaveFix</span>
            <span style={{ color: SAVEFIX_COLORS.cyan, fontSize: 18 }}>•</span>
            <span dir="rtl" style={{ fontFamily: `"Cairo", ${FONT_ARABIC}`, fontSize: 22, fontWeight: 800, color: SAVEFIX_COLORS.emerald }}>
              سيف فيكس
            </span>
          </div>
          <Img
            src={staticFile("savefix/logo/google_play_badge_tight.png")}
            style={{ height: isPortrait ? 72 : 76, objectFit: "contain", filter: "drop-shadow(0 12px 28px rgba(0,242,254,0.38))" }}
          />
        </div>
      </div>
    </AbsoluteFill>
  );
};
