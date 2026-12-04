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
import { savefixCafeShockSpec } from "../films/savefix-cafe-shock";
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

export const SAVEFIX_CAFE_SHOCK_FRAMES = 1440; // 24.00s @ 60fps (12 bars @ 120 BPM)
const CAPTIONS = useOptionalCaptions("savefix/generated/savefix_sf07_captions.json");

const { cyan: CYAN, emerald: EMERALD, gold: GOLD, coral: CORAL } = SAVEFIX_COLORS;

const CafeHumanHookLayer: React.FC<{ isPortrait: boolean; durationFrames: number }> = ({
  isPortrait,
  durationFrames,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const zoom = interpolate(frame, [0, durationFrames], [1.02, 1.08], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const shockPop = spring({
    frame: Math.max(0, frame - 175),
    fps,
    config: { damping: 14, stiffness: 210 },
  });
  const fadeOut = interpolate(frame, [durationFrames - 28, durationFrames - 6], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill style={{ opacity: fadeOut, pointerEvents: "none", zIndex: 15 }}>
      {isPortrait ? (
        <OffthreadVideo
          src={staticFile("savefix/flow/clean/sf07_cafe_clean_60fps.mp4")}
          startFrom={45}
          style={{
            width: "100%",
            height: "100%",
            objectFit: "cover",
            transformOrigin: "44% 38%",
            transform: `scale(${zoom})`,
          }}
        />
      ) : (
        <AbsoluteFill style={{ backgroundColor: "#040712" }}>
          <OffthreadVideo
            src={staticFile("savefix/flow/clean/sf07_cafe_clean_60fps.mp4")}
            startFrom={45}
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
              border: `2px solid ${GOLD}55`,
              boxShadow: `0 28px 80px rgba(0,0,0,0.9), 0 0 40px ${GOLD}28`,
            }}
          >
            <OffthreadVideo
              src={staticFile("savefix/flow/clean/sf07_cafe_clean_60fps.mp4")}
              startFrom={45}
              style={{
                width: "100%",
                height: "100%",
                objectFit: "cover",
                transformOrigin: "44% 38%",
                transform: `scale(${zoom})`,
              }}
            />
          </div>
        </AbsoluteFill>
      )}

      {/* Atmospheric contrast gradient for clean Arabic readability */}
      <AbsoluteFill
        style={{
          background: isPortrait
            ? "linear-gradient(180deg, rgba(3,7,18,0.78) 0%, rgba(3,7,18,0.08) 28%, rgba(3,7,18,0.12) 66%, rgba(3,7,18,0.82) 100%)"
            : "linear-gradient(90deg, rgba(3,7,18,0.86) 0%, rgba(3,7,18,0.45) 48%, rgba(3,7,18,0.08) 100%)",
        }}
      />

      <SceneHeader
        tag="SAVEFIX • TIME COST SCANNER"
        tagColor={GOLD}
        headlinePre="٤٥٠ جنيه؟ "
        headlineAccent="بكام من عمرك"
        headlinePost="؟"
        isPortrait={isPortrait}
      />

      <div
        style={{
          position: "absolute",
          left: isPortrait ? 60 : 88,
          top: isPortrait ? 940 : 350,
          opacity: shockPop,
          transform: `scale(${0.9 + shockPop * 0.1})`,
          zIndex: 42,
        }}
      >
        <TelemetryPillStrip
          isPortrait={isPortrait}
          items={[
            { label: "CAFE RECEIPT", value: "450 EGP -> 1.5 DAYS", color: CORAL },
            { label: "LIFE IMPACT", value: "12 HOURS OF WORK", color: GOLD },
          ]}
        />
      </div>
    </AbsoluteFill>
  );
};

const TimeCostXrayOverlay: React.FC<{ isPortrait: boolean; durationFrames: number }> = ({
  isPortrait,
  durationFrames,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enterA = spring({ frame: Math.max(0, frame - 8), fps, config: { damping: 17, stiffness: 155 } });
  const enterB = spring({ frame: Math.max(0, frame - 145), fps, config: { damping: 16, stiffness: 155 } });
  const burnProjected = Math.round(
    interpolate(frame, [130, 270], [336, 6554], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
  );
  const blurOn = frame < 30 || (frame >= 145 && frame < 175);

  return (
    <SceneFadeWrapper durationFrames={durationFrames}>
      <SceneHeader
        tag="TIME COST + CASH FLOW FORECAST"
        tagColor={GOLD}
        headlinePre="كل جنيه بيتحسب "
        headlineAccent="بساعات حياتك"
        isPortrait={isPortrait}
      />

      {isPortrait ? (
        <>
          <div style={{ position: "absolute", left: 64, top: 380, zIndex: 38 }}>
            <TelemetryPillStrip
              isPortrait
              items={[
                { label: "BURN RATE / DAY", value: "336 EGP", color: GOLD },
                { label: "MONTH FORECAST", value: `${burnProjected.toLocaleString("en-US")} EGP`, color: CORAL },
              ]}
            />
          </div>
          <CameraMotionBlur shutterAngle={blurOn ? 90 : 0} samples={blurOn ? 4 : 1}>
            <div
              style={{
                position: "absolute",
                left: 64,
                top: 675,
                opacity: enterA,
                transform: `translateY(${(1 - enterA) * 90}px)`,
                zIndex: 32,
              }}
            >
              <ObsidianPhoneCard
                src="savefix/app/time_cost.png"
                aspectRatio={2104 / 1080}
                width={345}
                accent={CYAN}
                rotateY={11}
                spotlights={[{ topPct: 14, heightPct: 33, color: GOLD, startFrame: 35, label: "LIFE COST" }]}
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
                src="savefix/app_v2/cashflow_forecast.jpg"
                width={365}
                accent={CORAL}
                rotateY={-11}
                spotlights={[{ topPct: 51, heightPct: 26, color: CORAL, startFrame: 175, label: "6,554 EGP FORECAST" }]}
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
                { label: "REAL COST UNIT", value: "WORK HOURS PER ITEM", color: CYAN },
                { label: "BURN RATE / DAY", value: "336 EGP / DAY", color: GOLD },
                { label: "PROJECTED MONTH", value: `${burnProjected.toLocaleString("en-US")} EGP`, color: CORAL },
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
                src="savefix/app/time_cost.png"
                aspectRatio={2104 / 1080}
                width={335}
                accent={CYAN}
                rotateY={10}
                spotlights={[{ topPct: 14, heightPct: 33, color: GOLD, startFrame: 35 }]}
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
                src="savefix/app_v2/cashflow_forecast.jpg"
                width={345}
                accent={CORAL}
                rotateY={-10}
                spotlights={[{ topPct: 51, heightPct: 26, color: CORAL, startFrame: 175 }]}
              />
            </div>
          </CameraMotionBlur>
        </>
      )}
    </SceneFadeWrapper>
  );
};

const VoiceFocusGridOverlay: React.FC<{ isPortrait: boolean; durationFrames: number }> = ({
  isPortrait,
  durationFrames,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enterA = spring({ frame: Math.max(0, frame - 8), fps, config: { damping: 17, stiffness: 165 } });
  const enterB = spring({ frame: Math.max(0, frame - 125), fps, config: { damping: 16, stiffness: 160 } });
  const blurOn = frame < 28 || (frame >= 125 && frame < 155);

  return (
    <SceneFadeWrapper durationFrames={durationFrames}>
      <SceneHeader
        tag="VOICE AI + FOCUS LOCK 80%"
        tagColor={EMERALD}
        headlinePre="سجّل بصوتك.. مع "
        headlineAccent="Focus Lock"
        isPortrait={isPortrait}
      />

      {isPortrait ? (
        <CameraMotionBlur shutterAngle={blurOn ? 90 : 0} samples={blurOn ? 4 : 1}>
          <div
            style={{
              position: "absolute",
              left: 64,
              top: 390,
              opacity: enterA,
              transform: `translateX(${(1 - enterA) * -90}px)`,
              zIndex: 32,
            }}
          >
            <ObsidianPhoneCard
              src="savefix/app_v2/quick_voice_capture.jpg"
              width={360}
              accent={GOLD}
              rotateY={11}
              spotlights={[{ topPct: 39, heightPct: 16, color: GOLD, startFrame: 22, label: "1-SEC VOICE LOG" }]}
            />
          </div>
          <div
            style={{
              position: "absolute",
              right: 60,
              top: 465,
              opacity: enterB,
              transform: `translateX(${(1 - enterB) * 105}px)`,
              zIndex: 36,
            }}
          >
            <ObsidianPhoneCard
              src="savefix/app_v2/focus_lock_80.jpg"
              width={365}
              accent={EMERALD}
              rotateY={-11}
              spotlights={[{ topPct: 28, heightPct: 19, color: EMERALD, startFrame: 155, label: "80% HABIT GATE" }]}
              tapAtFrame={170}
              tapPosPct={{ x: 58, y: 40 }}
            />
          </div>
          <div style={{ position: "absolute", left: 64, top: 1245, zIndex: 38 }}>
            <TelemetryPillStrip
              isPortrait
              items={[{ label: "DISCIPLINE GATE", value: "HABITS UNLOCK APPS", color: EMERALD }]}
            />
          </div>
        </CameraMotionBlur>
      ) : (
        <>
          <div style={{ position: "absolute", left: 88, top: 350, zIndex: 34 }}>
            <TelemetryPillStrip
              isPortrait={false}
              items={[
                { label: "VOICE CAPTURE", value: "LOG ANY EXPENSE IN 1 SEC", color: GOLD },
                { label: "FOCUS LOCK THRESHOLD", value: "80% OF DAILY HABITS", color: EMERALD },
                { label: "PRIVACY", value: "100% ON-DEVICE ENCRYPTED", color: CYAN },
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
                src="savefix/app_v2/quick_voice_capture.jpg"
                width={325}
                accent={GOLD}
                rotateY={10}
                spotlights={[{ topPct: 39, heightPct: 16, color: GOLD, startFrame: 22 }]}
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
                spotlights={[{ topPct: 28, heightPct: 19, color: EMERALD, startFrame: 155 }]}
                tapAtFrame={170}
                tapPosPct={{ x: 58, y: 40 }}
              />
            </div>
          </CameraMotionBlur>
        </>
      )}
    </SceneFadeWrapper>
  );
};

export const SaveFixCafeShockFilm: React.FC = () => {
  const { width, height, fps } = useVideoConfig();
  const isPortrait = height > width;

  useEffect(() => {
    void ensureSaveFixFontsLoaded();
  }, []);

  const compiled = useMemo(() => compileFilm(savefixCafeShockSpec), []);

  const sceneSpan = (sceneId: string) => {
    const s = compiled.stage.scenes.find((item) => item.id === sceneId);
    if (!s) throw new Error(`Missing compiled scene "${sceneId}"`);
    const from = Math.round(s.start * fps);
    const durationInFrames = Math.round(s.length * fps);
    return { from, durationInFrames };
  };

  const s1 = sceneSpan("cafe-human-hook");
  const s2 = sceneSpan("timecost-xray");
  const s3 = sceneSpan("voice-focus-grid");
  const s4 = sceneSpan("sf07-emblem-cta");

  return (
    <AbsoluteFill style={{ backgroundColor: "#030712" }}>
      <Audio src={staticFile("savefix/generated/savefix_sf07_master.wav")} />

      <ThreeCanvas
        width={width}
        height={height}
        flat
        gl={{ antialias: false, alpha: false, powerPreference: "high-performance", stencil: false }}
      >
        <Stage plan={compiled.stage} aspect={width / height} />
      </ThreeCanvas>

      {/* Scene 1 photorealistic Flow daylight hook layered cleanly before transitioning into 3D Stage */}
      <Sequence from={s1.from} durationInFrames={s1.durationInFrames}>
        <CafeHumanHookLayer isPortrait={isPortrait} durationFrames={s1.durationInFrames} />
      </Sequence>

      {/* Atmospheric contrast scrim behind Scenes 2-4 headlines */}
      <Sequence from={s2.from} durationInFrames={SAVEFIX_CAFE_SHOCK_FRAMES - s2.from}>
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
        <TimeCostXrayOverlay isPortrait={isPortrait} durationFrames={s2.durationInFrames} />
      </Sequence>
      <Sequence from={s3.from} durationInFrames={s3.durationInFrames}>
        <VoiceFocusGridOverlay isPortrait={isPortrait} durationFrames={s3.durationInFrames} />
      </Sequence>
      <Sequence from={s4.from} durationInFrames={s4.durationInFrames}>
        <SaveFixEmblemCtaOverlay
          isPortrait={isPortrait}
          topLabel="ASK SAVEFIX BEFORE YOU SPEND"
          taglinePre="اسأل SaveFix قبل ما تدفع.. "
          taglineAccent="واحمي وقتك وفلوسك."
          badgeRevealFrame={115}
        />
      </Sequence>

      <KineticCaptionsLayer
        captions={CAPTIONS}
        lang="ar"
        accentColor={GOLD}
        bottomOffsetPx={isPortrait ? 310 : 38}
        maxTokensPerPage={4}
        clauseGapMs={175}
        fontSize={isPortrait ? 42 : 36}
      />
    </AbsoluteFill>
  );
};

