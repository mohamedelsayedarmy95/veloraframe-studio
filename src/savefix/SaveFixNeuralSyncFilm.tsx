import { useOptionalCaptions } from "./useOptionalCaptions";
import React, { useEffect, useMemo } from "react";
import {
  AbsoluteFill,
  Audio,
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
import { savefixNeuralSyncSpec } from "../films/savefix-neural-sync";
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

export const SAVEFIX_NEURAL_SYNC_FRAMES = 2160; // 36.00s @ 60fps (18 bars @ 120 BPM)
const CAPTIONS = useOptionalCaptions("savefix/generated/savefix_xray_captions.json");

const { cyan: CYAN, emerald: EMERALD, gold: GOLD, coral: CORAL } = SAVEFIX_COLORS;

const HookBurnoutOverlay: React.FC<{ isPortrait: boolean; durationFrames: number }> = ({ isPortrait, durationFrames }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const phoneEnter = spring({ frame: Math.max(0, frame - 6), fps, config: { damping: 17, stiffness: 155 } });
  const blurOn = frame < 30;

  return (
    <SceneFadeWrapper durationFrames={durationFrames}>
      <SceneHeader
        tag="SAVEFIX • NEURAL X-RAY"
        tagColor={CORAL}
        headlinePre="بتصرف ليه "
        headlineAccent="من غير حساب"
        headlinePost=" وقت الضغط؟"
        isPortrait={isPortrait}
      />

      {isPortrait ? (
        <>
          <div style={{ position: "absolute", left: 60, top: 430, zIndex: 32 }}>
            <TelemetryPillStrip
              isPortrait
              items={[
                { label: "BURNOUT RISK", value: "MODERATE", color: GOLD },
                { label: "STRESS LEVEL", value: "40% SPIKE", color: CORAL },
                { label: "FOCUS / ENERGY", value: "50% / 63%", color: CYAN },
              ]}
            />
          </div>
          <CameraMotionBlur shutterAngle={blurOn ? 95 : 0} samples={blurOn ? 4 : 1}>
            <div
              style={{
                position: "absolute",
                right: 54,
                top: 390,
                opacity: phoneEnter,
                transform: `translateX(${(1 - phoneEnter) * 90}px)`,
                zIndex: 35,
              }}
            >
              <ObsidianPhoneCard
                src="savefix/app_v2/burnout_risk.jpg"
                width={380}
                accent={CORAL}
                rotateY={-12}
                spotlights={[
                  { topPct: 11, heightPct: 18, color: GOLD, startFrame: 22, label: "BURNOUT ALERT" },
                  { topPct: 33, heightPct: 21, color: CORAL, startFrame: 48, label: "STRESS LINKED" },
                ]}
              />
            </div>
          </CameraMotionBlur>
        </>
      ) : (
        <>
          <div style={{ position: "absolute", left: 88, top: 340, zIndex: 32 }}>
            <TelemetryPillStrip
              isPortrait={false}
              items={[
                { label: "BURNOUT DIAGNOSTIC", value: "MODERATE RISK", color: GOLD },
                { label: "ACTIVE TRIGGERS", value: "STRESS 40% • FOCUS 50%", color: CORAL },
                { label: "PRIVACY ENGINE", value: "100% LOCAL ON-DEVICE", color: CYAN },
              ]}
            />
          </div>
          <CameraMotionBlur shutterAngle={blurOn ? 95 : 0} samples={blurOn ? 4 : 1}>
            <div
              style={{
                position: "absolute",
                right: 120,
                top: 90,
                opacity: phoneEnter,
                transform: `translateY(${(1 - phoneEnter) * 80}px)`,
                zIndex: 35,
              }}
            >
              <ObsidianPhoneCard
                src="savefix/app_v2/burnout_risk.jpg"
                width={370}
                accent={CORAL}
                rotateY={-11}
                spotlights={[
                  { topPct: 11, heightPct: 18, color: GOLD, startFrame: 22, label: "BURNOUT ALERT" },
                  { topPct: 33, heightPct: 21, color: CORAL, startFrame: 48, label: "STRESS LINKED" },
                ]}
              />
            </div>
          </CameraMotionBlur>
        </>
      )}
    </SceneFadeWrapper>
  );
};

const NeuralSyncOverlay: React.FC<{ isPortrait: boolean; durationFrames: number }> = ({ isPortrait, durationFrames }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enterA = spring({ frame: Math.max(0, frame - 8), fps, config: { damping: 17, stiffness: 150 } });
  const enterB = spring({ frame: Math.max(0, frame - 165), fps, config: { damping: 16, stiffness: 155 } });
  const blurOn = frame < 32 || (frame >= 165 && frame < 195);

  return (
    <SceneFadeWrapper durationFrames={durationFrames}>
      <SceneHeader
        tag="LOCAL AI • HEALTH + BANK SMS"
        tagColor={CYAN}
        headlinePre="يربط نومك وضغطك "
        headlineAccent="برسايل البنك"
        headlinePost=" أوفلاين"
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
              src="savefix/app_v2/connections_sms.jpg"
              width={360}
              accent={CYAN}
              rotateY={11}
              spotlights={[
                { topPct: 10, heightPct: 10, color: GOLD, startFrame: 45, label: "BANK SMS" },
                { topPct: 28, heightPct: 11, color: EMERALD, startFrame: 115, label: "HEALTH SYNC" },
              ]}
            />
          </div>

          <div
            style={{
              position: "absolute",
              right: 64,
              top: 465,
              opacity: enterB,
              transform: `translateY(${(1 - enterB) * 110}px)`,
              zIndex: 36,
            }}
          >
            <ObsidianPhoneCard
              src="savefix/app_v2/spending_donut.jpg"
              width={365}
              accent={EMERALD}
              rotateY={-10}
              spotlights={[{ topPct: 10, heightPct: 25, color: CYAN, startFrame: 205, label: "57% LEAK" }]}
            />
          </div>

          <div style={{ position: "absolute", left: 64, top: 1250, zIndex: 38 }}>
            <TelemetryPillStrip
              isPortrait
              items={[{ label: "OFFLINE CORE", value: "ZERO CLOUD LEAKS", color: EMERALD }]}
            />
          </div>
        </CameraMotionBlur>
      ) : (
        <>
          <div style={{ position: "absolute", left: 88, top: 345, zIndex: 32 }}>
            <TelemetryPillStrip
              isPortrait={false}
              items={[
                { label: "AUTO-CAPTURE", value: "BANK SMS + NOTIFICATIONS", color: GOLD },
                { label: "BIOMETRIC SIGNAL", value: "SLEEP • STEPS • HEART RATE", color: CYAN },
                { label: "LEAK DETECTED", value: "5,210 EGP • 57% SHOPPING", color: EMERALD },
              ]}
            />
          </div>
          <CameraMotionBlur shutterAngle={blurOn ? 90 : 0} samples={blurOn ? 4 : 1}>
            <div
              style={{
                position: "absolute",
                right: 430,
                top: 125,
                opacity: enterA,
                transform: `translateY(${(1 - enterA) * 90}px)`,
                zIndex: 32,
              }}
            >
              <ObsidianPhoneCard
                src="savefix/app_v2/connections_sms.jpg"
                width={325}
                accent={CYAN}
                rotateY={11}
                spotlights={[
                  { topPct: 10, heightPct: 10, color: GOLD, startFrame: 45 },
                  { topPct: 28, heightPct: 11, color: EMERALD, startFrame: 115 },
                ]}
              />
            </div>
            <div
              style={{
                position: "absolute",
                right: 96,
                top: 90,
                opacity: enterB,
                transform: `translateY(${(1 - enterB) * 110}px)`,
                zIndex: 36,
              }}
            >
              <ObsidianPhoneCard
                src="savefix/app_v2/spending_donut.jpg"
                width={345}
                accent={EMERALD}
                rotateY={-10}
                spotlights={[{ topPct: 10, heightPct: 25, color: CYAN, startFrame: 205 }]}
              />
            </div>
          </CameraMotionBlur>
        </>
      )}
    </SceneFadeWrapper>
  );
};

const ForensicGridOverlay: React.FC<{ isPortrait: boolean; durationFrames: number }> = ({ isPortrait, durationFrames }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enterA = spring({ frame: Math.max(0, frame - 8), fps, config: { damping: 17, stiffness: 165 } });
  const enterB = spring({ frame: Math.max(0, frame - 160), fps, config: { damping: 16, stiffness: 160 } });
  const savedCounter = Math.round(
    interpolate(frame, [60, 210], [0, 601], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
  );
  const blurOn = frame < 28 || (frame >= 160 && frame < 188);

  return (
    <SceneFadeWrapper durationFrames={durationFrames}>
      <SceneHeader
        tag="SMART INSIGHTS • AUTO BUDGET"
        tagColor={EMERALD}
        headlinePre="يكتشف التوفير "
        headlineAccent="ويظبّط ميزانيتك"
        headlinePost=" بضغطة"
        isPortrait={isPortrait}
      />

      {isPortrait ? (
        <>
          <div style={{ position: "absolute", left: 64, top: 380, zIndex: 38 }}>
            <TelemetryPillStrip
              isPortrait
              items={[
                { label: "HIDDEN SAVINGS", value: `+${savedCounter} EGP / MO`, color: EMERALD },
                { label: "ONE-TAP REPAIR", value: "AUTO BUDGET READY", color: CYAN },
              ]}
            />
          </div>
          <CameraMotionBlur shutterAngle={blurOn ? 90 : 0} samples={blurOn ? 4 : 1}>
            <div
              style={{
                position: "absolute",
                left: 64,
                top: 670,
                opacity: enterA,
                transform: `translateY(${(1 - enterA) * 90}px)`,
                zIndex: 32,
              }}
            >
              <ObsidianPhoneCard
                src="savefix/app_v2/smart_insights.jpg"
                width={335}
                accent={CYAN}
                rotateY={10}
                spotlights={[{ topPct: 68, heightPct: 24, color: EMERALD, startFrame: 50, label: "601 EGP FOUND" }]}
              />
            </div>
            <div
              style={{
                position: "absolute",
                right: 60,
                top: 420,
                opacity: enterB,
                transform: `translateX(${(1 - enterB) * 110}px)`,
                zIndex: 36,
              }}
            >
              <ObsidianPhoneCard
                src="savefix/app_v2/smart_budget.jpg"
                width={365}
                accent={GOLD}
                rotateY={-11}
                spotlights={[{ topPct: 26, heightPct: 8.5, color: GOLD, startFrame: 190, label: "APPLY ALL" }]}
                tapAtFrame={216}
                tapPosPct={{ x: 50, y: 30 }}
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
                { label: "DISCRETIONARY RECOVERY", value: `+${savedCounter} EGP / MONTH`, color: EMERALD },
                { label: "WEEKLY CHALLENGE", value: "-10% VARIABLE SPEND", color: CYAN },
                { label: "EXECUTION MODE", value: "ONE-TAP SMART BUDGET", color: GOLD },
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
                src="savefix/app_v2/smart_insights.jpg"
                width={325}
                accent={CYAN}
                rotateY={10}
                spotlights={[{ topPct: 68, heightPct: 24, color: EMERALD, startFrame: 50 }]}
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
                src="savefix/app_v2/smart_budget.jpg"
                width={345}
                accent={GOLD}
                rotateY={-10}
                spotlights={[{ topPct: 26, heightPct: 8.5, color: GOLD, startFrame: 190 }]}
                tapAtFrame={216}
                tapPosPct={{ x: 50, y: 30 }}
              />
            </div>
          </CameraMotionBlur>
        </>
      )}
    </SceneFadeWrapper>
  );
};

const CoachShieldOverlay: React.FC<{ isPortrait: boolean; durationFrames: number }> = ({ isPortrait, durationFrames }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enterA = spring({ frame: Math.max(0, frame - 8), fps, config: { damping: 17, stiffness: 155 } });
  const enterB = spring({ frame: Math.max(0, frame - 190), fps, config: { damping: 16, stiffness: 155 } });
  const blurOn = frame < 30 || (frame >= 190 && frame < 220);

  return (
    <SceneFadeWrapper durationFrames={durationFrames}>
      <SceneHeader
        tag="HOLISTIC COACH • SAY-NO ENGINE"
        tagColor={GOLD}
        headlinePre="كوتش يحوّشك "
        headlineAccent="ومحرك يحمي يومك"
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
              src="savefix/app_v2/holistic_coach.jpg"
              width={360}
              accent={EMERALD}
              rotateY={11}
              spotlights={[
                { topPct: 54, heightPct: 16, color: EMERALD, startFrame: 95, label: "SAVE 2,627 EGP" },
              ]}
            />
          </div>
          <div
            style={{
              position: "absolute",
              right: 60,
              top: 465,
              opacity: enterB,
              transform: `translateX(${(1 - enterB) * 110}px)`,
              zIndex: 36,
            }}
          >
            <ObsidianPhoneCard
              src="savefix/app/say_no_engine.png"
              width={365}
              aspectRatio={2104 / 1080}
              accent={GOLD}
              rotateY={-11}
              spotlights={[{ topPct: 40, heightPct: 48, color: GOLD, startFrame: 225, label: "SAY-NO SHIELD" }]}
            />
          </div>
        </CameraMotionBlur>
      ) : (
        <>
          <div style={{ position: "absolute", left: 88, top: 350, zIndex: 32 }}>
            <TelemetryPillStrip
              isPortrait={false}
              items={[
                { label: "HOLISTIC ACTION", value: "TRANSFER 2,627 EGP NOW", color: EMERALD },
                { label: "BOUNDARY GUARD", value: "SAY-NO ENGINE DRAFTING", color: GOLD },
                { label: "LIFE SIGNALS", value: "MOOD 4/5 • SLEEP GOOD", color: CYAN },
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
                src="savefix/app_v2/holistic_coach.jpg"
                width={325}
                accent={EMERALD}
                rotateY={10}
                spotlights={[{ topPct: 54, heightPct: 16, color: EMERALD, startFrame: 95 }]}
              />
            </div>
            <div
              style={{
                position: "absolute",
                right: 96,
                top: 90,
                opacity: enterB,
                transform: `translateY(${(1 - enterB) * 105}px)`,
                zIndex: 36,
              }}
            >
              <ObsidianPhoneCard
                src="savefix/app/say_no_engine.png"
                width={345}
                aspectRatio={2104 / 1080}
                accent={GOLD}
                rotateY={-10}
                spotlights={[{ topPct: 40, heightPct: 48, color: GOLD, startFrame: 225 }]}
              />
            </div>
          </CameraMotionBlur>
        </>
      )}
    </SceneFadeWrapper>
  );
};

export const SaveFixNeuralSyncFilm: React.FC = () => {
  const { width, height, fps } = useVideoConfig();
  const isPortrait = height > width;

  useEffect(() => {
    void ensureSaveFixFontsLoaded();
  }, []);

  const compiled = useMemo(() => compileFilm(savefixNeuralSyncSpec), []);

  const sceneSpan = (sceneId: string) => {
    const s = compiled.stage.scenes.find((item) => item.id === sceneId);
    if (!s) throw new Error(`Missing compiled scene "${sceneId}"`);
    const from = Math.round(s.start * fps);
    const durationInFrames = Math.round(s.length * fps);
    return { from, durationInFrames };
  };

  const s1 = sceneSpan("hook-burnout");
  const s2 = sceneSpan("neural-sync");
  const s3 = sceneSpan("forensic-grid");
  const s4 = sceneSpan("coach-shield");
  const s5 = sceneSpan("emblem-cta");

  return (
    <AbsoluteFill style={{ backgroundColor: "#030712" }}>
      <Audio src={staticFile("savefix/generated/savefix_xray_master.wav")} />

      <ThreeCanvas
        width={width}
        height={height}
        flat
        gl={{ antialias: false, alpha: false, powerPreference: "high-performance", stencil: false }}
      >
        <Stage plan={compiled.stage} aspect={width / height} />
      </ThreeCanvas>

      <AbsoluteFill
        style={{
          pointerEvents: "none",
          background: isPortrait
            ? "linear-gradient(180deg, rgba(3,7,18,0.68) 0%, rgba(3,7,18,0.12) 26%, rgba(3,7,18,0.08) 72%, rgba(3,7,18,0.72) 100%)"
            : "linear-gradient(90deg, rgba(3,7,18,0.72) 0%, rgba(3,7,18,0.24) 44%, rgba(3,7,18,0.08) 100%)",
        }}
      />

      <OverlayLayer compiled={compiled} />

      <Sequence from={s1.from} durationInFrames={s1.durationInFrames}>
        <HookBurnoutOverlay isPortrait={isPortrait} durationFrames={s1.durationInFrames} />
      </Sequence>
      <Sequence from={s2.from} durationInFrames={s2.durationInFrames}>
        <NeuralSyncOverlay isPortrait={isPortrait} durationFrames={s2.durationInFrames} />
      </Sequence>
      <Sequence from={s3.from} durationInFrames={s3.durationInFrames}>
        <ForensicGridOverlay isPortrait={isPortrait} durationFrames={s3.durationInFrames} />
      </Sequence>
      <Sequence from={s4.from} durationInFrames={s4.durationInFrames}>
        <CoachShieldOverlay isPortrait={isPortrait} durationFrames={s4.durationInFrames} />
      </Sequence>
      <Sequence from={s5.from} durationInFrames={s5.durationInFrames}>
        <SaveFixEmblemCtaOverlay isPortrait={isPortrait} badgeRevealFrame={190} />
      </Sequence>

      <KineticCaptionsLayer
        captions={CAPTIONS}
        lang="ar"
        accentColor={EMERALD}
        bottomOffsetPx={isPortrait ? 310 : 38}
        maxTokensPerPage={4}
        clauseGapMs={175}
        fontSize={isPortrait ? 42 : 36}
      />
    </AbsoluteFill>
  );
};

