import React, { useEffect } from "react";
import {
  AbsoluteFill,
  Audio,
  Img,
  Loop,
  OffthreadVideo,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { CameraMotionBlur } from "@remotion/motion-blur";
import { Circle, Spark } from "@remotion/shapes";
import { TransitionSeries, blurSlide, crossZoom, filmBurn, linearTiming } from "@remotion/transitions";
import type { Caption } from "@remotion/captions";
import { ensureSaveFixFontsLoaded, FONT_ARABIC, FONT_MONO } from "./ArabicFonts";
import { KineticCaptionsLayer } from "./KineticCaptionsAr";
import {
  ObsidianPhoneCard,
  SAVEFIX_COLORS,
  SaveFixEmblemCtaOverlay,
  SceneFadeWrapper,
  SceneHeader,
  TelemetryPillStrip,
} from "./SaveFixKit";

export interface DecemberSpotlightSpec {
  topPct: number;
  heightPct: number;
  label?: string;
}

export interface DecemberReelSpec {
  id: string;
  compId: string;
  date: string;
  titleAr: string;
  hookType: "hf" | "fisco" | "flow";
  hookSrc: string;
  hookCardTop: string;
  hookCardBig: string;
  stagePlate: string;
  voiceMode: "shakir" | "salma" | "ashraf" | "tarek" | "ghozlan" | "duo";
  accent: string;
  screenA: string;
  screenB: string;
  spotlightA: DecemberSpotlightSpec;
  spotlightB: DecemberSpotlightSpec;
  tapB: { x: number; y: number };
  headerTag: string;
  headerPre: string;
  headerAccent: string;
  pills: Array<{ label: string; value: string; color: string }>;
  ctaPre: string;
  pinnedComment: string;
  audioSrc: string;
  durationSec: number;
  durationFrames: number;
  sceneFrames: [number, number, number, number];
  captions: Array<Caption & { speaker?: string }>;
}

const TRANSITION_FRAMES = 15;

const FISCO_POSE_MAP: Record<string, string> = {
  "savefix/fisco/fisco_anim_talk_wink.gif": "savefix/fisco/fisco_pose_playful_left.png",
  "savefix/fisco/fisco_hover_playful_left.gif": "savefix/fisco/fisco_3q_left.png",
  "savefix/fisco/fisco_hover_front.gif": "savefix/fisco/fisco_front.png",
};

const HookScene: React.FC<{ spec: DecemberReelSpec; durationFrames: number }> = ({ spec, durationFrames }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  if (spec.hookType === "hf") {
    const scale = interpolate(frame, [0, durationFrames], [1.0, 1.045], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
    return (
      <AbsoluteFill style={{ backgroundColor: "#040712" }}>
        <Loop durationInFrames={270}>
          <OffthreadVideo
            src={staticFile(spec.hookSrc)}
            style={{ width: "100%", height: "100%", objectFit: "cover", transform: `scale(${scale})` }}
          />
        </Loop>
        <AbsoluteFill
          style={{
            background: "linear-gradient(180deg, rgba(2,6,23,0.12) 0%, rgba(2,6,23,0) 35%, rgba(2,6,23,0) 68%, rgba(2,6,23,0.72) 100%)",
          }}
        />
      </AbsoluteFill>
    );
  }

  if (spec.hookType === "flow") {
    const zoom = interpolate(frame, [0, durationFrames], [1.02, 1.09], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
    return (
      <AbsoluteFill style={{ backgroundColor: "#040712" }}>
        <OffthreadVideo
          src={staticFile(spec.hookSrc)}
          startFrom={30}
          style={{
            width: "100%",
            height: "100%",
            objectFit: "cover",
            transformOrigin: "44% 38%",
            transform: `scale(${zoom})`,
          }}
        />
        <AbsoluteFill
          style={{
            background: "linear-gradient(180deg, rgba(3,7,18,0.82) 0%, rgba(3,7,18,0.10) 30%, rgba(3,7,18,0.12) 66%, rgba(3,7,18,0.84) 100%)",
          }}
        />
        <SceneHeader
          tag={`SAVEFIX • ${spec.id}`}
          tagColor={spec.accent}
          headlinePre={spec.headerPre}
          headlineAccent={spec.headerAccent}
          isPortrait
        />
      </AbsoluteFill>
    );
  }

  // Deterministic 3D Fisco Mascot Stage (Format D Comedy Roast)
  const posePng = FISCO_POSE_MAP[spec.hookSrc] ?? "savefix/fisco/fisco_pose_playful_left.png";
  const enterMascot = spring({ frame: Math.max(0, frame - 4), fps, config: { damping: 13, stiffness: 175 } });
  const enterBubble = spring({ frame: Math.max(0, frame - 14), fps, config: { damping: 14, stiffness: 190 } });
  const bubbleShineX = interpolate(frame, [16, 48], [-60, 140], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const bobY = Math.sin((frame / fps) * 3.1) * 14;
  const tiltDeg = Math.sin((frame / fps) * 2.2) * 3.5;
  const haloSpin = frame * 0.65;
  const auraPulse = 0.88 + 0.12 * Math.sin((frame / fps) * 4.2);

  return (
    <AbsoluteFill
      style={{
        background: `radial-gradient(circle at 50% 38%, #1E293B 0%, #091224 55%, #030712 100%)`,
      }}
    >
      {/* Kinetic glowing @remotion/shapes dual orbital rings */}
      <div
        style={{
          position: "absolute",
          left: "50%",
          top: "40%",
          transform: `translate(-50%, -50%) rotate(${haloSpin}deg) scale(${(0.85 + enterMascot * 0.15) * auraPulse})`,
          opacity: 0.58 * enterMascot,
        }}
      >
        <Circle radius={310} fill="transparent" stroke={spec.accent} strokeWidth={3} strokeDasharray="18 14" />
      </div>
      <div
        style={{
          position: "absolute",
          left: "50%",
          top: "40%",
          transform: `translate(-50%, -50%) rotate(${-haloSpin * 0.65}deg) scale(${0.88 + enterMascot * 0.12})`,
          opacity: 0.34 * enterMascot,
        }}
      >
        <Circle radius={245} fill="transparent" stroke={SAVEFIX_COLORS.gold} strokeWidth={2} strokeDasharray="8 16" />
      </div>
      <div
        style={{
          position: "absolute",
          left: 130,
          top: 390,
          transform: `rotate(${-haloSpin * 0.8}deg) scale(${enterMascot})`,
          opacity: 0.85,
        }}
      >
        <Spark width={56} height={56} fill={SAVEFIX_COLORS.gold} />
      </div>
      <div
        style={{
          position: "absolute",
          right: 120,
          top: 560,
          transform: `rotate(${haloSpin}deg) scale(${enterMascot})`,
          opacity: 0.8,
        }}
      >
        <Spark width={42} height={42} fill={spec.accent} />
      </div>

      {/* Top tag */}
      <div
        style={{
          position: "absolute",
          top: 160,
          left: "50%",
          transform: `translateX(-50%) translateY(${(1 - enterMascot) * -30}px)`,
          opacity: enterMascot,
          padding: "10px 24px",
          borderRadius: 999,
          backgroundColor: "rgba(3,7,18,0.88)",
          border: `1.5px solid ${spec.accent}88`,
          fontFamily: FONT_MONO,
          fontSize: 18,
          fontWeight: 800,
          color: spec.accent,
          letterSpacing: "0.08em",
        }}
      >
        FISCO AI • {spec.id}
      </div>

      {/* Floating Fisco Mascot */}
      <div
        style={{
          position: "absolute",
          left: "50%",
          top: 255,
          width: 470,
          height: 470,
          opacity: enterMascot,
          transform: `translateX(-50%) translateY(${bobY + (1 - enterMascot) * 80}px) rotate(${tiltDeg}deg) scale(${0.82 + enterMascot * 0.18})`,
          filter: `drop-shadow(0 30px 60px ${spec.accent}44)`,
        }}
      >
        <Img src={staticFile(posePng)} style={{ width: "100%", height: "100%", objectFit: "contain" }} />
      </div>

      {/* Speech Bubble Card */}
      <div
        dir="rtl"
        lang="ar"
        style={{
          position: "absolute",
          left: 64,
          right: 64,
          top: 760,
          padding: "36px 42px",
          borderRadius: 34,
          backgroundColor: "rgba(10, 17, 34, 0.94)",
          border: `2.5px solid ${spec.accent}`,
          boxShadow: `0 28px 70px rgba(0,0,0,0.75), 0 0 42px ${spec.accent}35`,
          opacity: enterBubble,
          transform: `translateY(${(1 - enterBubble) * 45}px) scale(${0.92 + enterBubble * 0.08})`,
          overflow: "hidden",
          textAlign: "right",
        }}
      >
        {frame >= 16 && frame <= 48 ? (
          <div
            style={{
              position: "absolute",
              inset: 0,
              background: `linear-gradient(110deg, transparent ${bubbleShineX - 24}%, rgba(255,255,255,0.14) ${bubbleShineX}%, transparent ${bubbleShineX + 24}%)`,
              pointerEvents: "none",
            }}
          />
        ) : null}
        <div
          style={{
            fontFamily: `"Cairo", ${FONT_ARABIC}`,
            fontSize: 28,
            fontWeight: 700,
            color: spec.accent,
            marginBottom: 10,
          }}
        >
          {spec.hookCardTop || "فِيسكو بيقولك:"}
        </div>
        <div
          style={{
            fontFamily: `"Cairo", ${FONT_ARABIC}`,
            fontSize: 48,
            fontWeight: 900,
            lineHeight: 1.32,
            color: "#F8FAFC",
          }}
        >
          {spec.hookCardBig || spec.titleAr}
        </div>
      </div>
    </AbsoluteFill>
  );
};

const StageDeepDiveScene: React.FC<{
  spec: DecemberReelSpec;
  durationFrames: number;
  variant: "A" | "B";
}> = ({ spec, durationFrames, variant }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enterCard = spring({ frame: Math.max(0, frame - 6), fps, config: { damping: 16, stiffness: 160 } });
  const pushIn = interpolate(frame, [0, durationFrames], [1.0, 1.032], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const blurOn = frame < 26;
  const isA = variant === "A";

  const screenSrc = isA ? spec.screenA : spec.screenB;
  const spot = isA ? spec.spotlightA : spec.spotlightB;
  const aspectRatio = screenSrc.endsWith(".png") ? 2104 / 1080 : 2340 / 1080;

  return (
    <AbsoluteFill style={{ backgroundColor: "#030712" }}>
      <Loop durationInFrames={360}>
        <OffthreadVideo
          src={staticFile(spec.stagePlate)}
          startFrom={isA ? 0 : 120}
          style={{ width: "100%", height: "100%", objectFit: "cover" }}
        />
      </Loop>

      <AbsoluteFill
        style={{
          pointerEvents: "none",
          background:
            "linear-gradient(180deg, rgba(3,7,18,0.72) 0%, rgba(3,7,18,0.14) 28%, rgba(3,7,18,0.10) 70%, rgba(3,7,18,0.78) 100%)",
        }}
      />

      <SceneFadeWrapper durationFrames={durationFrames}>
        <SceneHeader
          tag={spec.headerTag}
          tagColor={spec.accent}
          headlinePre={spec.headerPre}
          headlineAccent={spec.headerAccent}
          isPortrait
        />

        {/* Telemetry strip placed cleanly on the opposite side of the Phone Card */}
        <div
          style={{
            position: "absolute",
            left: isA ? 56 : undefined,
            right: isA ? undefined : 56,
            top: 430,
            zIndex: 38,
          }}
        >
          <TelemetryPillStrip isPortrait items={spec.pills} />
        </div>

        <CameraMotionBlur shutterAngle={blurOn ? 90 : 0} samples={blurOn ? 2 : 1}>
          <div
            style={{
              position: "absolute",
              right: isA ? 56 : undefined,
              left: isA ? undefined : 56,
              top: 420,
              opacity: enterCard,
              transform: `translateY(${(1 - enterCard) * 95}px) scale(${pushIn})`,
              zIndex: 35,
            }}
          >
            <div
              style={{
                position: "absolute",
                inset: -36,
                borderRadius: 80,
                background: `radial-gradient(circle at 50% 45%, ${spec.accent}24 0%, transparent 72%)`,
                pointerEvents: "none",
              }}
            />
            <ObsidianPhoneCard
              src={screenSrc}
              aspectRatio={aspectRatio}
              width={465}
              accent={spec.accent}
              rotateY={isA ? -10 : 10}
              spotlights={[
                {
                  topPct: spot.topPct,
                  heightPct: spot.heightPct,
                  color: spec.accent,
                  startFrame: 24,
                  label: spot.label,
                },
              ]}
              tapAtFrame={isA ? undefined : 78}
              tapPosPct={isA ? undefined : spec.tapB}
            />
          </div>
        </CameraMotionBlur>
      </SceneFadeWrapper>
    </AbsoluteFill>
  );
};

const EmblemCtaScene: React.FC<{ spec: DecemberReelSpec; durationFrames: number }> = ({ spec }) => {
  return (
    <AbsoluteFill style={{ backgroundColor: "#030712" }}>
      <OffthreadVideo
        src={staticFile("savefix/stage_plates/stage_emblem_cta.mp4")}
        startFrom={85}
        style={{ width: "100%", height: "100%", objectFit: "cover" }}
      />
      <AbsoluteFill
        style={{
          pointerEvents: "none",
          background:
            "linear-gradient(180deg, rgba(3,7,18,0.45) 0%, rgba(3,7,18,0.05) 35%, rgba(3,7,18,0.72) 100%)",
        }}
      />
      <SaveFixEmblemCtaOverlay
        isPortrait
        topLabel={`SAVEFIX • ${spec.id}`}
        taglinePre={spec.ctaPre}
        taglineAccent="SaveFix مجانًا من Google Play"
        badgeRevealFrame={45}
      />
    </AbsoluteFill>
  );
};

export const SaveFixDecemberSeriesFilm: React.FC<{ spec: DecemberReelSpec }> = ({ spec }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  useEffect(() => {
    void ensureSaveFixFontsLoaded();
  }, []);

  const [f1, f2, f3, f4] = spec.sceneFrames;

  // Dynamic speaker highlight for Duo dialogue reels (Ghozlan Coral vs Tarek Gold vs Ashraf Cyan)
  const timeMs = (frame / fps) * 1000;
  const activeTok = spec.captions.find((c) => timeMs >= c.startMs && timeMs <= c.endMs);
  const captionAccent =
    spec.voiceMode === "duo"
      ? activeTok?.speaker === "salma" || activeTok?.speaker === "ghozlan"
        ? SAVEFIX_COLORS.coral
        : activeTok?.speaker === "tarek"
          ? SAVEFIX_COLORS.gold
          : SAVEFIX_COLORS.cyan
      : spec.accent;

  return (
    <AbsoluteFill style={{ backgroundColor: "#030712" }}>
      <Audio src={staticFile(spec.audioSrc)} />

      <TransitionSeries>
        <TransitionSeries.Sequence durationInFrames={f1 + TRANSITION_FRAMES}>
          <HookScene spec={spec} durationFrames={f1 + TRANSITION_FRAMES} />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={blurSlide({ direction: "from-bottom" })}
          timing={linearTiming({ durationInFrames: TRANSITION_FRAMES })}
        />

        <TransitionSeries.Sequence durationInFrames={f2 + TRANSITION_FRAMES}>
          <StageDeepDiveScene spec={spec} durationFrames={f2 + TRANSITION_FRAMES} variant="A" />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={crossZoom({})}
          timing={linearTiming({ durationInFrames: TRANSITION_FRAMES })}
        />

        <TransitionSeries.Sequence durationInFrames={f3 + TRANSITION_FRAMES}>
          <StageDeepDiveScene spec={spec} durationFrames={f3 + TRANSITION_FRAMES} variant="B" />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={filmBurn({})}
          timing={linearTiming({ durationInFrames: TRANSITION_FRAMES })}
        />

        <TransitionSeries.Sequence durationInFrames={f4}>
          <EmblemCtaScene spec={spec} durationFrames={f4} />
        </TransitionSeries.Sequence>
      </TransitionSeries>

      <KineticCaptionsLayer
        captions={spec.captions}
        lang="ar"
        accentColor={captionAccent}
        bottomOffsetPx={290}
        maxTokensPerPage={4}
        clauseGapMs={175}
        fontSize={42}
      />
    </AbsoluteFill>
  );
};
