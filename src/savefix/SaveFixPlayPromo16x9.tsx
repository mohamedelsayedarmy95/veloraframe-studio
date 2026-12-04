import React, { useEffect } from "react";
import {
  AbsoluteFill,
  Audio,
  Img,
  interpolate,
  OffthreadVideo,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { CameraMotionBlur } from "@remotion/motion-blur";
import { TransitionSeries, linearTiming, springTiming, blurSlide, crossZoom } from "@remotion/transitions";
import { Spark } from "@remotion/shapes";
import type { Caption } from "@remotion/captions";
import { ensureSaveFixFontsLoaded, FONT_DISPLAY, FONT_MONO } from "./ArabicFonts";
import { SaveFixStage3D } from "./SaveFixStage3D";
import { KineticCaptionsLayer } from "./KineticCaptionsAr";
import captionsJson from "../../public/savefix/generated/play_promo_en_captions.json";

export const PLAY_PROMO_DURATION_FRAMES = 1950; // 32.50s @ 60fps

const PROMO_CAPTIONS = captionsJson as Caption[];

const PhoneFrame16x9: React.FC<{
  src: string;
  accent: string;
  rotateY?: number;
  width?: number;
  height?: number;
}> = ({ src, accent, rotateY = -8, width = 360, height = 740 }) => (
  <div
    style={{
      width,
      height,
      borderRadius: 38,
      padding: 10,
      background: "linear-gradient(145deg, #64748B 0%, #0F172A 48%, #334155 100%)",
      transform: `perspective(1600px) rotateY(${rotateY}deg)`,
      boxShadow: `0 36px 90px rgba(0,0,0,0.92), 0 0 54px ${accent}44, inset 0 1px 2px rgba(255,255,255,0.28)`,
      position: "relative",
    }}
  >
    <div
      style={{
        position: "absolute",
        top: 18,
        left: "50%",
        width: 12,
        height: 12,
        borderRadius: "50%",
        transform: "translateX(-50%)",
        backgroundColor: "#020617",
        zIndex: 10,
      }}
    />
    <div style={{ width: "100%", height: "100%", borderRadius: 30, overflow: "hidden", backgroundColor: "#050712" }}>
      <Img src={staticFile(src)} style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "top center" }} />
    </div>
  </div>
);

const HeroHookScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const zoom = interpolate(frame, [0, 240], [1.02, 1.08]);
  const badgePop = spring({ frame: Math.max(0, frame - 8), fps, config: { damping: 16, stiffness: 220 } });
  const glowSweep = interpolate(frame, [155, 240], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  return (
    <AbsoluteFill style={{ backgroundColor: "#04060E" }}>
      <OffthreadVideo
        src={staticFile("savefix/flow/clean/promo_hero_clean_60fps.mp4")}
        style={{
          width: "100%",
          height: "100%",
          objectFit: "cover",
          transformOrigin: "44% 40%",
          transform: `scale(${zoom})`,
        }}
      />
      <AbsoluteFill
        style={{
          background:
            "linear-gradient(90deg, rgba(3,7,18,0.82) 0%, rgba(3,7,18,0.34) 48%, rgba(3,7,18,0.12) 100%)",
        }}
      />
      <div
        style={{
          position: "absolute",
          left: 96,
          top: 90,
          transform: `translateY(${(1 - badgePop) * 24}px)`,
          opacity: badgePop,
        }}
      >
        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 12,
            padding: "10px 20px",
            borderRadius: 999,
            backgroundColor: "rgba(15, 23, 42, 0.8)",
            border: "1px solid rgba(56, 189, 248, 0.45)",
            marginBottom: 24,
          }}
        >
          <Img src={staticFile("savefix/logo/logo_official_transparent.png")} style={{ width: 32, height: 32 }} />
          <span style={{ fontFamily: FONT_MONO, fontSize: 16, fontWeight: 700, color: "#38BDF8", letterSpacing: "0.08em" }}>
            SAVEFIX • LIFE BRAIN OS
          </span>
        </div>
        <div
          style={{
            fontFamily: FONT_DISPLAY,
            fontSize: 82,
            fontWeight: 900,
            lineHeight: 1.05,
            color: "#FFFFFF",
            maxWidth: 780,
            textShadow: "0 12px 40px rgba(0,0,0,0.75)",
          }}
        >
          Take Back Your <span style={{ color: "#38BDF8" }}>Time</span> &{" "}
          <span style={{ color: "#2EE6A6" }}>Money.</span>
        </div>
      </div>

      {/* Portal flare buildup for crossZoom transition */}
      <AbsoluteFill
        style={{
          background: "radial-gradient(circle at 65% 55%, rgba(56,189,248,0.42), transparent 60%)",
          opacity: glowSweep,
        }}
      />
    </AbsoluteFill>
  );
};

const CockpitScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const slideIn = spring({ frame, fps, config: { damping: 18, stiffness: 140, mass: 0.9 } });
  const slideSecondary = spring({ frame: Math.max(0, frame - 18), fps, config: { damping: 18, stiffness: 130 } });
  const floatY = Math.sin((frame / fps) * 2.2) * 10;

  return (
    <AbsoluteFill style={{ background: "radial-gradient(circle at 62% 50%, #0E1D33 0%, #030712 100%)" }}>
      <SaveFixStage3D primaryColor="#38BDF8" secondaryColor="#2EE6A6" accentColor="#F59E0B" bpm={124} seed={101} />

      <div style={{ position: "absolute", left: 100, top: 180, width: 720, opacity: slideIn }}>
        <div style={{ fontFamily: FONT_MONO, fontSize: 18, fontWeight: 700, color: "#2EE6A6", letterSpacing: "0.14em" }}>
          UNIFIED HABITS + FOCUS + FINANCE
        </div>
        <div
          style={{
            marginTop: 18,
            fontFamily: FONT_DISPLAY,
            fontSize: 78,
            fontWeight: 900,
            lineHeight: 1.04,
            color: "#FFFFFF",
          }}
        >
          One Private <span style={{ color: "#38BDF8" }}>Life Brain</span> on Your Phone.
        </div>
        <div style={{ marginTop: 28, display: "flex", gap: 18, flexWrap: "wrap" }}>
          {["5.0★ Play Rated", "100% Local-First", "Zero Ads"].map((label) => (
            <div
              key={label}
              style={{
                padding: "12px 22px",
                borderRadius: 14,
                backgroundColor: "rgba(15, 23, 42, 0.85)",
                border: "1px solid rgba(56,189,248,0.4)",
                fontFamily: FONT_MONO,
                fontSize: 18,
                fontWeight: 700,
                color: "#E2E8F0",
              }}
            >
              {label}
            </div>
          ))}
        </div>
      </div>

      {/* Motion-blurred fast card fly-in (bounded to entrance window) */}
      <CameraMotionBlur shutterAngle={frame < 48 ? 110 : 0} samples={frame < 48 ? 5 : 1}>
        <div
          style={{
            position: "absolute",
            right: 360,
            top: "50%",
            transform: `translateY(calc(-50% + ${(1 - slideSecondary) * 90 + floatY * 0.6}px))`,
            opacity: slideSecondary,
            zIndex: 8,
          }}
        >
          <PhoneFrame16x9 src="savefix/app_v2/habits_obsidian.jpg" accent="#2EE6A6" rotateY={10} width={300} height={620} />
        </div>
        <div
          style={{
            position: "absolute",
            right: 110,
            top: "49%",
            transform: `translateY(calc(-50% + ${(1 - slideIn) * 120 - floatY}px))`,
            opacity: slideIn,
            zIndex: 12,
          }}
        >
          <PhoneFrame16x9 src="savefix/app_v2/cockpit_burgundy.jpg" accent="#38BDF8" rotateY={-10} width={350} height={720} />
        </div>
      </CameraMotionBlur>

      <div
        style={{
          position: "absolute",
          left: 110,
          bottom: 135,
          width: 240,
          height: 240,
          transform: `translateY(${floatY}px)`,
          filter: "drop-shadow(0 24px 50px rgba(56,189,248,0.35))",
        }}
      >
        <Img src={staticFile("savefix/fisco/fisco_hover_front.gif")} style={{ width: "100%", height: "100%", objectFit: "contain" }} />
      </div>
    </AbsoluteFill>
  );
};

const VoiceTimeCostScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = spring({ frame, fps, config: { damping: 16, stiffness: 150 } });
  const daysNum = Math.round(interpolate(frame, [45, 220], [1, 65], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })) / 10;
  const floatY = Math.cos((frame / fps) * 2.4) * 9;

  return (
    <AbsoluteFill style={{ background: "radial-gradient(circle at 42% 48%, #261408 0%, #050712 100%)" }}>
      <SaveFixStage3D primaryColor="#F59E0B" secondaryColor="#FB7185" accentColor="#FBBF24" bpm={124} seed={202} />

      <div style={{ position: "absolute", right: 96, top: 170, width: 720, opacity: enter }}>
        <div style={{ fontFamily: FONT_MONO, fontSize: 18, fontWeight: 700, color: "#FBBF24", letterSpacing: "0.14em" }}>
          VOICE AI + BANK SMS + TIME COST
        </div>
        <div style={{ marginTop: 16, fontFamily: FONT_DISPLAY, fontSize: 74, fontWeight: 900, lineHeight: 1.05, color: "#FFFFFF" }}>
          Log in <span style={{ color: "#FBBF24" }}>1 Second.</span> See the Real{" "}
          <span style={{ color: "#FB7185" }}>Life Cost.</span>
        </div>

        <div
          style={{
            marginTop: 34,
            padding: "24px 30px",
            borderRadius: 24,
            backgroundColor: "rgba(15, 23, 42, 0.86)",
            border: "1.5px solid rgba(251, 191, 36, 0.45)",
            boxShadow: "0 24px 60px rgba(0,0,0,0.8)",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <div>
            <div style={{ fontFamily: FONT_MONO, fontSize: 16, color: "#94A3B8" }}>IMPULSE PURCHASE REALITY</div>
            <div style={{ fontFamily: FONT_DISPLAY, fontSize: 54, fontWeight: 900, color: "#FBBF24" }}>
              = {daysNum.toFixed(1)} Work Days
            </div>
          </div>
          <Spark width={54} height={54} fill="#FBBF24" />
        </div>
      </div>

      <CameraMotionBlur shutterAngle={frame < 46 ? 110 : 0} samples={frame < 46 ? 5 : 1}>
        <div
          style={{
            position: "absolute",
            left: 110,
            top: "50%",
            transform: `translateY(calc(-50% + ${(1 - enter) * 110 + floatY}px))`,
            opacity: enter,
            zIndex: 12,
          }}
        >
          <PhoneFrame16x9 src="savefix/app_v2/quick_voice_capture.jpg" accent="#FBBF24" rotateY={12} width={330} height={680} />
        </div>
        <div
          style={{
            position: "absolute",
            left: 410,
            top: "52%",
            transform: `translateY(calc(-50% + ${(1 - enter) * 140 - floatY}px))`,
            opacity: enter,
            zIndex: 14,
          }}
        >
          <PhoneFrame16x9 src="savefix/app/time_cost.png" accent="#FB7185" rotateY={6} width={330} height={680} />
        </div>
      </CameraMotionBlur>

      <div
        style={{
          position: "absolute",
          right: 115,
          bottom: 115,
          width: 230,
          height: 230,
          transform: `translateY(${floatY}px)`,
        }}
      >
        <Img
          src={staticFile("savefix/fisco/fisco_hover_playful_right.gif")}
          style={{ width: "100%", height: "100%", objectFit: "contain" }}
        />
      </div>
    </AbsoluteFill>
  );
};

const FocusLockScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = spring({ frame, fps, config: { damping: 17, stiffness: 155 } });
  const gatePct = Math.round(interpolate(frame, [25, 220], [18, 80], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }));
  const floatY = Math.sin((frame / fps) * 2.1) * 9;

  return (
    <AbsoluteFill style={{ background: "radial-gradient(circle at 60% 50%, #05211C 0%, #030712 100%)" }}>
      <SaveFixStage3D primaryColor="#2EE6A6" secondaryColor="#38BDF8" accentColor="#2EE6A6" bpm={124} seed={303} />

      <div style={{ position: "absolute", left: 96, top: 175, width: 730, opacity: enter }}>
        <div style={{ fontFamily: FONT_MONO, fontSize: 18, fontWeight: 700, color: "#2EE6A6", letterSpacing: "0.14em" }}>
          FOCUS LOCK • ON-DEVICE ENCRYPTED
        </div>
        <div style={{ marginTop: 16, fontFamily: FONT_DISPLAY, fontSize: 74, fontWeight: 900, lineHeight: 1.05, color: "#FFFFFF" }}>
          Earn Your Screen Time. <span style={{ color: "#2EE6A6" }}>Zero Cloud Leaks.</span>
        </div>

        <div
          style={{
            marginTop: 34,
            padding: "22px 28px",
            borderRadius: 22,
            backgroundColor: "rgba(5, 16, 20, 0.88)",
            border: "1.5px solid rgba(46, 230, 166, 0.55)",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", fontFamily: FONT_MONO, fontSize: 18, fontWeight: 700, color: "#E2E8F0" }}>
            <span>HABIT GATE THRESHOLD</span>
            <span style={{ color: "#2EE6A6" }}>{gatePct}% / 80%</span>
          </div>
          <div style={{ marginTop: 14, height: 14, borderRadius: 999, backgroundColor: "rgba(255,255,255,0.1)", overflow: "hidden" }}>
            <div
              style={{
                width: `${(gatePct / 80) * 100}%`,
                height: "100%",
                background: "linear-gradient(90deg, #38BDF8, #2EE6A6)",
                boxShadow: "0 0 18px #2EE6A6",
              }}
            />
          </div>
        </div>
      </div>

      <CameraMotionBlur shutterAngle={frame < 46 ? 110 : 0} samples={frame < 46 ? 5 : 1}>
        <div
          style={{
            position: "absolute",
            right: 400,
            top: "51%",
            transform: `translateY(calc(-50% + ${(1 - enter) * 100 + floatY}px))`,
            opacity: enter,
            zIndex: 9,
          }}
        >
          <PhoneFrame16x9 src="savefix/app_v2/on_device_ai_clean.jpg" accent="#38BDF8" rotateY={10} width={310} height={580} />
        </div>
        <div
          style={{
            position: "absolute",
            right: 110,
            top: "49%",
            transform: `translateY(calc(-50% + ${(1 - enter) * 120 - floatY}px))`,
            opacity: enter,
            zIndex: 12,
          }}
        >
          <PhoneFrame16x9 src="savefix/app_v2/focus_lock_80.jpg" accent="#2EE6A6" rotateY={-10} width={350} height={720} />
        </div>
      </CameraMotionBlur>

      <div style={{ position: "absolute", left: 105, bottom: 115, width: 225, height: 225, transform: `translateY(${floatY}px)` }}>
        <Img src={staticFile("savefix/fisco/fisco_hover_low_angle.gif")} style={{ width: "100%", height: "100%", objectFit: "contain" }} />
      </div>
    </AbsoluteFill>
  );
};

const FinalePlayScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const pop = spring({ frame, fps, config: { damping: 14, stiffness: 165 } });
  const floatY = Math.sin((frame / fps) * 2.2) * 10;

  return (
    <AbsoluteFill style={{ background: "radial-gradient(circle at 50% 48%, #0C1A30 0%, #030712 100%)" }}>
      <SaveFixStage3D primaryColor="#38BDF8" secondaryColor="#F59E0B" accentColor="#2EE6A6" bpm={124} seed={404} showCore={false} />

      <div
        style={{
          position: "absolute",
          inset: 0,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 96,
          paddingInline: 120,
          transform: `scale(${0.92 + pop * 0.08})`,
          opacity: pop,
        }}
      >
        <div style={{ maxWidth: 820, textAlign: "left" }}>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 18, marginBottom: 22 }}>
            <Img
              src={staticFile("savefix/logo/logo_official_transparent.png")}
              style={{ width: 92, height: 92, filter: "drop-shadow(0 0 28px rgba(56,189,248,0.65))" }}
            />
            <div>
              <div style={{ fontFamily: FONT_DISPLAY, fontSize: 84, fontWeight: 900, color: "#FFFFFF", lineHeight: 0.95 }}>
                SaveFix
              </div>
              <div style={{ fontFamily: FONT_MONO, fontSize: 18, fontWeight: 700, color: "#FBBF24", marginTop: 6 }}>
                5.0★ GOOGLE PLAY • LOCAL-FIRST LIFE OS
              </div>
            </div>
          </div>

          <div style={{ fontFamily: FONT_DISPLAY, fontSize: 48, fontWeight: 700, color: "#E2E8F0", lineHeight: 1.2 }}>
            Master your time. Build unstoppable habits. Protect your money.
          </div>

          <div style={{ marginTop: 34, display: "inline-block" }}>
            <Img
              src={staticFile("savefix/logo/google_play_badge.webp")}
              style={{ height: 112, objectFit: "contain", filter: "drop-shadow(0 12px 30px rgba(56,189,248,0.35))" }}
            />
          </div>
        </div>

        <div
          style={{
            width: 390,
            height: 390,
            transform: `translateY(${floatY}px)`,
            filter: "drop-shadow(0 30px 70px rgba(56,189,248,0.4))",
          }}
        >
          <Img src={staticFile("savefix/fisco/fisco_hover_front.gif")} style={{ width: "100%", height: "100%", objectFit: "contain" }} />
        </div>
      </div>
    </AbsoluteFill>
  );
};

export const SaveFixPlayPromo16x9: React.FC = () => {
  useEffect(() => {
    void ensureSaveFixFontsLoaded();
  }, []);

  return (
    <AbsoluteFill style={{ backgroundColor: "#030712" }}>
      <Audio src={staticFile("savefix/generated/play_promo_en_master.wav")} />

      <TransitionSeries>
        <TransitionSeries.Sequence durationInFrames={240}>
          <HeroHookScene />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition
          presentation={crossZoom({})}
          timing={springTiming({ config: { damping: 200 }, durationInFrames: 24 })}
        />
        <TransitionSeries.Sequence durationInFrames={414}>
          <CockpitScene />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition
          presentation={blurSlide({ direction: "from-right" })}
          timing={linearTiming({ durationInFrames: 24 })}
        />
        <TransitionSeries.Sequence durationInFrames={444}>
          <VoiceTimeCostScene />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition
          presentation={blurSlide({ direction: "from-left" })}
          timing={linearTiming({ durationInFrames: 24 })}
        />
        <TransitionSeries.Sequence durationInFrames={444}>
          <FocusLockScene />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition
          presentation={crossZoom({})}
          timing={springTiming({ config: { damping: 200 }, durationInFrames: 24 })}
        />
        <TransitionSeries.Sequence durationInFrames={504}>
          <FinalePlayScene />
        </TransitionSeries.Sequence>
      </TransitionSeries>

      <KineticCaptionsLayer
        captions={PROMO_CAPTIONS}
        lang="en"
        accentColor="#38BDF8"
        bottomOffsetPx={36}
        combineTokensWithinMs={1350}
        fontSize={36}
      />
    </AbsoluteFill>
  );
};
