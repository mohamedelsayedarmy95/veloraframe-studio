import { useOptionalCaptions } from "./useOptionalCaptions";
import React, { useEffect, useMemo } from "react";
import {
  AbsoluteFill,
  Audio,
  OffthreadVideo,
  Sequence,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { CameraMotionBlur } from "@remotion/motion-blur";
import type { Caption } from "@remotion/captions";
import { compileFilm } from "../engine/compile/compile";
import { Stage } from "../stage3d/Stage";
import { OverlayLayer } from "../layer2d/OverlayLayer";
import { savefixNightScrollSpec } from "../films/savefix-night-scroll";
import { ensureSaveFixFontsLoaded } from "./ArabicFonts";
import { KineticCaptionsLayer } from "./KineticCaptionsAr";
import {
  ObsidianPhoneCard,
  SAVEFIX_COLORS,
  SaveFixEmblemCtaOverlay,
  SceneFadeWrapper,
  SceneHeader,
  TelemetryPillStrip,
} from "./SaveFixKit";

export const SAVEFIX_NIGHT_SCROLL_FRAMES = 1440; // 24.00s @ 60fps (12 bars @ 120 BPM)
const CAPTIONS = useOptionalCaptions("savefix/generated/savefix_sf08_captions.json");

const { cyan: CYAN, emerald: EMERALD, coral: CORAL } = SAVEFIX_COLORS;
const VIOLET = "#a855f7";

const NightScrollHookLayer: React.FC<{ isPortrait: boolean; durationFrames: number }> = ({
  isPortrait,
  durationFrames,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const zoom = interpolate(frame, [0, durationFrames], [1.01, 1.07], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const drainPop = spring({
    frame: Math.max(0, frame - 165),
    fps,
    config: { damping: 14, stiffness: 205 },
  });
  const fadeOut = interpolate(frame, [durationFrames - 28, durationFrames - 6], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill style={{ opacity: fadeOut, pointerEvents: "none", zIndex: 15 }}>
      {isPortrait ? (
        <OffthreadVideo
          src={staticFile("savefix/flow/clean/sf08_night_clean_60fps.mp4")}
          startFrom={24}
          style={{
            width: "100%",
            height: "100%",
            objectFit: "cover",
            transformOrigin: "36% 42%",
            transform: `scale(${zoom})`,
          }}
        />
      ) : (
        <AbsoluteFill style={{ backgroundColor: "#030712" }}>
          <OffthreadVideo
            src={staticFile("savefix/flow/clean/sf08_night_clean_60fps.mp4")}
            startFrom={24}
            style={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
              opacity: 0.22,
              filter: "blur(24px)",
            }}
          />
          <div
            style={{
              position: "absolute",
              right: 110,
              top: 56,
              width: 540,
              height: 960,
              borderRadius: 34,
              overflow: "hidden",
              border: `2px solid ${CYAN}55`,
              boxShadow: `0 28px 80px rgba(0,0,0,0.9), 0 0 40px ${CYAN}28`,
            }}
          >
            <OffthreadVideo
              src={staticFile("savefix/flow/clean/sf08_night_clean_60fps.mp4")}
              startFrom={24}
              style={{
                width: "100%",
                height: "100%",
                objectFit: "cover",
                transformOrigin: "36% 42%",
                transform: `scale(${zoom})`,
              }}
            />
          </div>
        </AbsoluteFill>
      )}

      <AbsoluteFill
        style={{
          background: isPortrait
            ? "linear-gradient(180deg, rgba(3,7,18,0.8) 0%, rgba(3,7,18,0.08) 28%, rgba(3,7,18,0.14) 66%, rgba(3,7,18,0.84) 100%)"
            : "linear-gradient(90deg, rgba(3,7,18,0.88) 0%, rgba(3,7,18,0.45) 48%, rgba(3,7,18,0.08) 100%)",
        }}
      />

      <SceneHeader
        tag="SAVEFIX • MIDNIGHT SCROLL TRAP"
        tagColor={CYAN}
        headlinePre="الساعة ٢ بالليل.. ولسه "
        headlineAccent="بتسحب ع الفاضي"
        headlinePost="؟"
        isPortrait={isPortrait}
      />

      <div
        style={{
          position: "absolute",
          left: isPortrait ? 60 : 88,
          top: isPortrait ? 945 : 350,
          opacity: drainPop,
          transform: `scale(${0.9 + drainPop * 0.1})`,
          zIndex: 42,
        }}
      >
        <TelemetryPillStrip
          isPortrait={isPortrait}
          items={[
            { label: "NIGHT SCREEN LOOP", value: "02:14 AM REELS DRAIN", color: CORAL },
            { label: "TOMORROW ENERGY", value: "BURNOUT RISK: MODERATE", color: VIOLET },
          ]}
        />
      </div>
    </AbsoluteFill>
  );
};

const BurnoutFocusOverlay: React.FC<{ isPortrait: boolean; durationFrames: number }> = ({
  isPortrait,
  durationFrames,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enterA = spring({ frame: Math.max(0, frame - 8), fps, config: { damping: 17, stiffness: 155 } });
  const enterB = spring({ frame: Math.max(0, frame - 130), fps, config: { damping: 16, stiffness: 155 } });
  const blurOn = frame < 28 || (frame >= 130 && frame < 160);

  return (
    <SceneFadeWrapper durationFrames={durationFrames}>
      <SceneHeader
        tag="BURNOUT GUARD + FOCUS LOCK 80%"
        tagColor={VIOLET}
        headlinePre="اقفل تطبيقات التشتيت "
        headlineAccent="لحد ٨٠٪ من عاداتك"
        isPortrait={isPortrait}
      />

      {isPortrait ? (
        <>
          <div style={{ position: "absolute", left: 64, top: 370, zIndex: 38 }}>
            <TelemetryPillStrip
              isPortrait
              items={[
                { label: "STRESS / ENERGY", value: "40% STRESS • 63% ENERGY", color: CORAL },
                { label: "DISCIPLINE GATE", value: "80% HABITS TO UNLOCK", color: EMERALD },
              ]}
            />
          </div>
          <CameraMotionBlur shutterAngle={blurOn ? 90 : 0} samples={blurOn ? 4 : 1}>
            <div
              style={{
                position: "absolute",
                left: 64,
                top: 685,
                opacity: enterA,
                transform: `translateY(${(1 - enterA) * 90}px)`,
                zIndex: 32,
              }}
            >
              <ObsidianPhoneCard
                src="savefix/app_v2/burnout_risk.jpg"
                width={345}
                accent={CORAL}
                rotateY={11}
                spotlights={[{ topPct: 35, heightPct: 21, color: CORAL, startFrame: 35, label: "STRESS + ENERGY" }]}
              />
            </div>
            <div
              style={{
                position: "absolute",
                right: 60,
                top: 410,
                opacity: enterB,
                transform: `translateX(${(1 - enterB) * 100}px)`,
                zIndex: 36,
              }}
            >
              <ObsidianPhoneCard
                src="savefix/app_v2/focus_lock_80.jpg"
                width={365}
                accent={EMERALD}
                rotateY={-11}
                spotlights={[{ topPct: 28, heightPct: 19, color: EMERALD, startFrame: 165, label: "80% FOCUS LOCK" }]}
                tapAtFrame={180}
                tapPosPct={{ x: 58, y: 40 }}
              />
            </div>
          </CameraMotionBlur>
        </>
      ) : (
        <>
          <div style={{ position: "absolute", left: 88, top: 350, zIndex: 34 }}>
            <TelemetryPillStrip
              isPortrait={false}
              items={[
                { label: "BURNOUT MONITOR", value: "STRESS 40% • FOCUS 50%", color: CORAL },
                { label: "FOCUS LOCK GATE", value: "80% HABITS REQUIRED", color: EMERALD },
                { label: "PASS CONTROL", value: "5 / 10 / 15 / 30 MIN PASS", color: CYAN },
              ]}
            />
          </div>
          <CameraMotionBlur shutterAngle={blurOn ? 90 : 0} samples={blurOn ? 4 : 1}>
            <div
              style={{
                position: "absolute",
                right: 430,
                top: 120,
                opacity: enterA,
                transform: `translateY(${(1 - enterA) * 85}px)`,
                zIndex: 32,
              }}
            >
              <ObsidianPhoneCard
                src="savefix/app_v2/burnout_risk.jpg"
                width={335}
                accent={CORAL}
                rotateY={10}
                spotlights={[{ topPct: 35, heightPct: 21, color: CORAL, startFrame: 35 }]}
              />
            </div>
            <div
              style={{
                position: "absolute",
                right: 96,
                top: 88,
                opacity: enterB,
                transform: `translateY(${(1 - enterB) * 105}px)`,
                zIndex: 36,
              }}
            >
              <ObsidianPhoneCard
                src="savefix/app_v2/focus_lock_80.jpg"
                width={345}
                accent={EMERALD}
                rotateY={-10}
                spotlights={[{ topPct: 28, heightPct: 19, color: EMERALD, startFrame: 165 }]}
                tapAtFrame={180}
                tapPosPct={{ x: 58, y: 40 }}
              />
            </div>
          </CameraMotionBlur>
        </>
      )}
    </SceneFadeWrapper>
  );
};

const SayNoCoachOverlay: React.FC<{ isPortrait: boolean; durationFrames: number }> = ({
  isPortrait,
  durationFrames,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enterCard = spring({ frame: Math.max(0, frame - 8), fps, config: { damping: 16, stiffness: 160 } });
  const blurOn = frame < 28;

  return (
    <SceneFadeWrapper durationFrames={durationFrames}>
      <SceneHeader
        tag="THE SAY-NO ENGINE • BOUNDARY SHIELD"
        tagColor={EMERALD}
        headlinePre="واحمي وقتك وطاقتك "
        headlineAccent="برد ذكي وذوق"
        isPortrait={isPortrait}
      />

      {isPortrait ? (
        <>
          <div style={{ position: "absolute", left: 56, top: 380, zIndex: 38 }}>
            <TelemetryPillStrip
              isPortrait
              items={[
                { label: "AI BOUNDARY SHIELD", value: "GRACEFUL 1-TAP DECLINE", color: CYAN },
                { label: "REAL STATE AWARE", value: "GUARDS ENERGY & FOCUS", color: EMERALD },
              ]}
            />
          </div>
          <CameraMotionBlur shutterAngle={blurOn ? 90 : 0} samples={blurOn ? 4 : 1}>
            <div
              style={{
                position: "absolute",
                right: 58,
                top: 475,
                opacity: enterCard,
                transform: `translateY(${(1 - enterCard) * 95}px)`,
                zIndex: 35,
              }}
            >
              <ObsidianPhoneCard
                src="savefix/app/say_no_engine.png"
                aspectRatio={2104 / 1080}
                width={470}
                accent={EMERALD}
                rotateY={-10}
                spotlights={[
                  { topPct: 44, heightPct: 30, color: CYAN, startFrame: 40, label: "HOLD THE LINE" },
                  { topPct: 87, heightPct: 10, color: EMERALD, startFrame: 120, label: "DRAFT MESSAGE" },
                ]}
                tapAtFrame={136}
                tapPosPct={{ x: 50, y: 92 }}
              />
            </div>
          </CameraMotionBlur>
        </>
      ) : (
        <>
          <div style={{ position: "absolute", left: 88, top: 350, zIndex: 34 }}>
            <TelemetryPillStrip
              isPortrait={false}
              items={[
                { label: "SAY-NO ENGINE", value: "SOCIAL • WORK • FINANCIAL", color: CYAN },
                { label: "ENERGY GUARD", value: "DECLINE BEFORE BURNOUT", color: EMERALD },
                { label: "PRIVACY", value: "100% LOCAL ON-DEVICE", color: VIOLET },
              ]}
            />
          </div>
          <CameraMotionBlur shutterAngle={blurOn ? 90 : 0} samples={blurOn ? 4 : 1}>
            <div
              style={{
                position: "absolute",
                right: 170,
                top: 90,
                opacity: enterCard,
                transform: `translateY(${(1 - enterCard) * 95}px)`,
                zIndex: 35,
              }}
            >
              <ObsidianPhoneCard
                src="savefix/app/say_no_engine.png"
                aspectRatio={2104 / 1080}
                width={410}
                accent={EMERALD}
                rotateY={-10}
                spotlights={[
                  { topPct: 44, heightPct: 30, color: CYAN, startFrame: 40 },
                  { topPct: 87, heightPct: 10, color: EMERALD, startFrame: 120 },
                ]}
                tapAtFrame={136}
                tapPosPct={{ x: 50, y: 92 }}
              />
            </div>
          </CameraMotionBlur>
        </>
      )}
    </SceneFadeWrapper>
  );
};

export const SaveFixNightScrollFilm: React.FC = () => {
  const { width, height, fps } = useVideoConfig();
  const isPortrait = height > width;

  useEffect(() => {
    void ensureSaveFixFontsLoaded();
  }, []);

  const compiled = useMemo(() => compileFilm(savefixNightScrollSpec), []);

  const sceneSpan = (sceneId: string) => {
    const s = compiled.stage.scenes.find((item) => item.id === sceneId);
    if (!s) throw new Error(`Missing compiled scene "${sceneId}"`);
    const from = Math.round(s.start * fps);
    const durationInFrames = Math.round(s.length * fps);
    return { from, durationInFrames };
  };

  const s1 = sceneSpan("night-scroll-hook");
  const s2 = sceneSpan("burnout-focus-stage");
  const s3 = sceneSpan("sayno-coach-stage");
  const s4 = sceneSpan("sf08-emblem-cta");

  return (
    <AbsoluteFill style={{ backgroundColor: "#030712" }}>
      <Audio src={staticFile("savefix/generated/savefix_sf08_master.wav")} />

      <ThreeCanvas
        width={width}
        height={height}
        flat
        gl={{ antialias: false, alpha: false, powerPreference: "high-performance", stencil: false }}
      >
        <Stage plan={compiled.stage} aspect={width / height} />
      </ThreeCanvas>

      {/* Scene 1 clean 2 AM Flow hook before transitioning into HDR 3D Stage */}
      <Sequence from={s1.from} durationInFrames={s1.durationInFrames}>
        <NightScrollHookLayer isPortrait={isPortrait} durationFrames={s1.durationInFrames} />
      </Sequence>

      {/* Atmospheric contrast scrim behind Scenes 2-4 headlines */}
      <Sequence from={s2.from} durationInFrames={SAVEFIX_NIGHT_SCROLL_FRAMES - s2.from}>
        <AbsoluteFill
          style={{
            pointerEvents: "none",
            background: isPortrait
              ? "linear-gradient(180deg, rgba(3,7,18,0.68) 0%, rgba(3,7,18,0.12) 26%, rgba(3,7,18,0.08) 72%, rgba(3,7,18,0.72) 100%)"
              : "linear-gradient(90deg, rgba(3,7,18,0.72) 0%, rgba(3,7,18,0.24) 44%, rgba(3,7,18,0.08) 100%)",
          }}
        />
      </Sequence>

      <OverlayLayer compiled={compiled} />

      <Sequence from={s2.from} durationInFrames={s2.durationInFrames}>
        <BurnoutFocusOverlay isPortrait={isPortrait} durationFrames={s2.durationInFrames} />
      </Sequence>
      <Sequence from={s3.from} durationInFrames={s3.durationInFrames}>
        <SayNoCoachOverlay isPortrait={isPortrait} durationFrames={s3.durationInFrames} />
      </Sequence>
      <Sequence from={s4.from} durationInFrames={s4.durationInFrames}>
        <SaveFixEmblemCtaOverlay
          isPortrait={isPortrait}
          topLabel="PROTECT YOUR FOCUS & ENERGY"
          taglinePre="نفسك في بكرة أهدى؟ "
          taglineAccent="حمّل SaveFix مجانًا."
          badgeRevealFrame={115}
        />
      </Sequence>

      <KineticCaptionsLayer
        captions={CAPTIONS}
        lang="ar"
        accentColor={CYAN}
        bottomOffsetPx={isPortrait ? 310 : 38}
        maxTokensPerPage={4}
        clauseGapMs={175}
        fontSize={isPortrait ? 42 : 36}
      />
    </AbsoluteFill>
  );
};

