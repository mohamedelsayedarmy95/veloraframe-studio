import React, { useEffect } from "react";
import { AbsoluteFill, Img, staticFile } from "remotion";
import { Circle, Spark } from "@remotion/shapes";
import { ensureSaveFixFontsLoaded, FONT_ARABIC, FONT_DISPLAY, FONT_MONO } from "./ArabicFonts";

export interface StoreCardSpec {
  id: string;
  tagEn: string;
  tagAr: string;
  headlineLine1: string;
  headlineAccent: string;
  subline: string;
  accent: string;
  secondary: string;
  bgTop: string;
  bgBottom: string;
  screen: string;
  overlayCard?: string;
  overlayHeight?: number;
  fiscoPose: string;
  pillText: string;
  tiltDeg: number;
}

export const STORE_CARDS_AR: StoreCardSpec[] = [
  {
    id: "01",
    tagEn: "ALL-IN-ONE LIFE BRAIN",
    tagAr: "عقل واحد لحياتك",
    headlineLine1: "عقل واحد يربط",
    headlineAccent: "فلوسك ووقتك وطاقتك",
    subline: "مصاريفك، عاداتك، والتركيز — أوفلاين بدون إعلانات",
    accent: "#F59E0B",
    secondary: "#FB7185",
    bgTop: "#0B0D1C",
    bgBottom: "#060710",
    screen: "savefix/app_v2/cockpit_burgundy.jpg",
    fiscoPose: "savefix/fisco/fisco_pose_front_v2.png",
    pillText: "تقييم 5.0★ • أوفلاين بدون إعلانات 🔒",
    tiltDeg: -3,
  },
  {
    id: "02",
    tagEn: "VOICE EXPENSE AI",
    tagAr: "تسجيل فوري بالصوت",
    headlineLine1: "سجّل مصروفك",
    headlineAccent: "بجملة واحدة بصوتك",
    subline: "الذكاء المحلي يحلّل المبلغ والفئة والمزاج في ثانية",
    accent: "#FBBF24",
    secondary: "#38BDF8",
    bgTop: "#110B07",
    bgBottom: "#050712",
    screen: "savefix/app_v2/quick_voice_capture.jpg",
    fiscoPose: "savefix/fisco/fisco_pose_playful_right.png",
    pillText: "٥٠٠ EGP • مطاعم • ضغط ✓",
    tiltDeg: 3,
  },
  {
    id: "03",
    tagEn: "AUTO SMS & OFFLINE AI",
    tagAr: "أوفلاين وبخصوصية",
    headlineLine1: "اقرأ رسايل البنك",
    headlineAccent: "تلقائي وبدون نت",
    subline: "يلتقط مصروفاتك أوتوماتيك بدون كتابة ولا سحابة",
    accent: "#2EE6A6",
    secondary: "#38BDF8",
    bgTop: "#061414",
    bgBottom: "#050712",
    screen: "savefix/app_v2/connections_sms.jpg",
    overlayCard: "savefix/app_v2/on_device_ai_clean.jpg",
    overlayHeight: 425,
    fiscoPose: "savefix/fisco/fisco_pose_low_angle.png",
    pillText: "ذكاء محلي 100% 🔒",
    tiltDeg: -2.5,
  },
  {
    id: "04",
    tagEn: "SMART ANOMALY & FORECAST",
    tagAr: "رادار المصاريف",
    headlineLine1: "اكشف الصرف الغريب",
    headlineAccent: "وتوقّع رصيد آخر الشهر",
    subline: "تحذيرات ذكية ومعدل حرق يومي بكل العملات",
    accent: "#FB7185",
    secondary: "#F59E0B",
    bgTop: "#1A0710",
    bgBottom: "#070712",
    screen: "savefix/app_v2/cashflow_forecast.jpg",
    overlayCard: "savefix/app_v2/anomalies.jpg",
    fiscoPose: "savefix/fisco/fisco_pose_upper_left.png",
    pillText: "EGP • USD • SAR • AED • EUR",
    tiltDeg: 2.5,
  },
  {
    id: "05",
    tagEn: "FOCUS LOCK ENGINE",
    tagAr: "قفل المشتتات",
    headlineLine1: "عاداتك تفتحلك",
    headlineAccent: "تطبيقاتك بـ Focus Lock",
    subline: "التطبيقات المشتتة مقفولة لحد ما تخلّص ٨٠٪ من مهامك",
    accent: "#38BDF8",
    secondary: "#2EE6A6",
    bgTop: "#06121C",
    bgBottom: "#050712",
    screen: "savefix/app_v2/focus_lock_80.jpg",
    fiscoPose: "savefix/fisco/fisco_pose_playful_left.png",
    pillText: "عتبة الإنجاز 80% 🔒",
    tiltDeg: -3,
  },
  {
    id: "06",
    tagEn: "TIME COST REALITY",
    tagAr: "تكلفة الوقت الحقيقية",
    headlineLine1: "قبل ما تشتري",
    headlineAccent: "شوف التمن بأيام عمرك",
    subline: "حاسبة تكلفة الوقت تحميك من قرارات الشراء المتسرعة",
    accent: "#F59E0B",
    secondary: "#F43F5E",
    bgTop: "#140B06",
    bgBottom: "#060711",
    screen: "savefix/app/time_cost.png",
    fiscoPose: "savefix/fisco/fisco_pose_upper_left.png",
    pillText: "هل تستاهل يومين شغل؟ ⏳",
    tiltDeg: 3,
  },
  {
    id: "07",
    tagEn: "BURNOUT & HOLISTIC RADAR",
    tagAr: "طاقتك ومؤشر الحياة",
    headlineLine1: "تنبؤ بالإرهاق",
    headlineAccent: "قبل ما طاقتك تخلص",
    subline: "يربط نومك وضغطك بمستوى صرفك وإنتاجيتك اليومية",
    accent: "#A855F7",
    secondary: "#2EE6A6",
    bgTop: "#10081B",
    bgBottom: "#060712",
    screen: "savefix/app_v2/holistic_coach.jpg",
    overlayCard: "savefix/app_v2/burnout_risk.jpg",
    fiscoPose: "savefix/fisco/fisco_pose_low_angle.png",
    pillText: "طاقة + نوم + فلوس ⚡",
    tiltDeg: -2.5,
  },
  {
    id: "08",
    tagEn: "MY GARAGE & PRIVACY",
    tagAr: "جراچك وخصوصيتك",
    headlineLine1: "صيانة عربيتك",
    headlineAccent: "وكل بياناتك ببصمتك",
    subline: "متابعة الكيلومترات والمواعيد — تشفير محلي 100%",
    accent: "#F43F5E",
    secondary: "#FBBF24",
    bgTop: "#18060E",
    bgBottom: "#050712",
    screen: "savefix/app_v2/my_garage_hero.jpg",
    overlayCard: "savefix/app_v2/upcoming_events.jpg",
    fiscoPose: "savefix/fisco/fisco_pose_front_v2.png",
    pillText: "جراچي • خصوصية تامة 🛡️",
    tiltDeg: 2.5,
  },
];

export const SaveFixStoreCardAr: React.FC<{ card: StoreCardSpec }> = ({ card }) => {
  useEffect(() => {
    void ensureSaveFixFontsLoaded();
  }, []);

  return (
    <AbsoluteFill
      style={{
        background: `radial-gradient(circle at 50% 44%, ${card.accent}24 0%, ${card.bgTop} 46%, ${card.bgBottom} 100%)`,
        overflow: "hidden",
      }}
    >
      {/* Subtle architectural concentric ring & ambient sparks */}
      <div style={{ position: "absolute", left: -140, top: 260, opacity: 0.14 }}>
        <Circle radius={560} fill="none" stroke={card.accent} strokeWidth={4} />
      </div>
      <div style={{ position: "absolute", right: -120, bottom: 80, opacity: 0.12 }}>
        <Circle radius={430} fill="none" stroke={card.secondary} strokeWidth={4} />
      </div>
      <div style={{ position: "absolute", left: 86, top: 152, opacity: 0.65 }}>
        <Spark width={36} height={36} fill={card.accent} />
      </div>

      {/* Top Brand Header Pill */}
      <div
        dir="rtl"
        lang="ar"
        style={{
          position: "absolute",
          top: 64,
          left: 64,
          right: 64,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 14,
            padding: "10px 22px",
            borderRadius: 999,
            backgroundColor: "rgba(15, 23, 42, 0.78)",
            border: `1.5px solid ${card.accent}66`,
            boxShadow: `0 12px 30px rgba(0,0,0,0.45)`,
          }}
        >
          <span style={{ fontFamily: `"Cairo", ${FONT_ARABIC}`, fontSize: 24, fontWeight: 800, color: card.accent }}>
            {card.tagAr}
          </span>
        </div>

        <div style={{ display: "inline-flex", alignItems: "center", gap: 12 }}>
          <span
            style={{
              fontFamily: FONT_MONO,
              fontSize: 20,
              fontWeight: 700,
              color: "#E2E8F0",
              letterSpacing: "0.06em",
            }}
          >
            {card.tagEn}
          </span>
          <Img
            src={staticFile("savefix/logo/logo_official_transparent.png")}
            style={{ width: 52, height: 52, objectFit: "contain" }}
          />
        </div>
      </div>

      {/* Large Mobile-Thumbnail-Legible Arabic Headline */}
      <div
        dir="rtl"
        lang="ar"
        style={{
          position: "absolute",
          top: 156,
          left: 56,
          right: 56,
          textAlign: "center",
        }}
      >
        <div
          style={{
            fontFamily: `"Cairo", ${FONT_ARABIC}`,
            fontSize: 72,
            fontWeight: 900,
            lineHeight: 1.14,
            color: "#FFFFFF",
            textShadow: "0 10px 34px rgba(0,0,0,0.65)",
          }}
        >
          {card.headlineLine1}
        </div>
        <div
          style={{
            fontFamily: `"Cairo", ${FONT_ARABIC}`,
            fontSize: 74,
            fontWeight: 900,
            lineHeight: 1.14,
            color: card.accent,
            textShadow: `0 0 38px ${card.accent}55, 0 10px 30px rgba(0,0,0,0.65)`,
          }}
        >
          {card.headlineAccent}
        </div>
        <div
          style={{
            marginTop: 18,
            fontFamily: `"Cairo", ${FONT_ARABIC}`,
            fontSize: 33,
            fontWeight: 600,
            lineHeight: 1.35,
            color: "#CBD5E1",
          }}
        >
          {card.subline}
        </div>
      </div>

      {/* Center-Stage Titanium Device Frame Holding Real SaveFix Screen */}
      <div
        style={{
          position: "absolute",
          left: card.overlayCard ? "44%" : "50%",
          top: 1125,
          width: 620,
          height: 1290,
          transform: `translate(-50%, -50%) perspective(1600px) rotateY(${card.tiltDeg}deg)`,
          borderRadius: 50,
          padding: 14,
          background: "linear-gradient(145deg, #475569 0%, #0F172A 45%, #334155 100%)",
          boxShadow: `0 44px 110px rgba(0,0,0,0.92), 0 0 70px ${card.accent}40, inset 0 1px 2px rgba(255,255,255,0.28)`,
        }}
      >
        {/* Punch-hole camera */}
        <div
          style={{
            position: "absolute",
            top: 26,
            left: "50%",
            width: 18,
            height: 18,
            borderRadius: "50%",
            transform: "translateX(-50%)",
            backgroundColor: "#020617",
            border: "1.5px solid rgba(148,163,184,0.35)",
            zIndex: 10,
          }}
        />
        <div
          style={{
            width: "100%",
            height: "100%",
            borderRadius: 38,
            overflow: "hidden",
            backgroundColor: "#060812",
          }}
        >
          <Img
            src={staticFile(card.screen)}
            style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "top center" }}
          />
        </div>
      </div>

      {/* Optional Floating Companion Feature Card */}
      {card.overlayCard && (
        <div
          style={{
            position: "absolute",
            right: 54,
            top: 980,
            width: 396,
            height: card.overlayHeight ?? 540,
            transform: "perspective(1400px) rotateY(-8deg)",
            borderRadius: 28,
            border: `2.5px solid ${card.secondary}`,
            backgroundColor: "#0B1020",
            boxShadow: `0 32px 70px rgba(0,0,0,0.9), 0 0 40px ${card.secondary}44`,
            overflow: "hidden",
            zIndex: 15,
          }}
        >
          <Img
            src={staticFile(card.overlayCard)}
            style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "top center" }}
          />
        </div>
      )}

      {/* Official 3D Fisco Cutout Accent at Lower Left/Right */}
      <div
        style={{
          position: "absolute",
          left: card.overlayCard ? 36 : 42,
          bottom: 138,
          width: 285,
          height: 285,
          filter: `drop-shadow(0 24px 40px rgba(0,0,0,0.85)) drop-shadow(0 0 28px ${card.accent}55)`,
          zIndex: 20,
        }}
      >
        <Img src={staticFile(card.fiscoPose)} style={{ width: "100%", height: "100%", objectFit: "contain" }} />
      </div>

      {/* Bottom Proof & Brand Pill */}
      <div
        dir="rtl"
        lang="ar"
        style={{
          position: "absolute",
          bottom: 58,
          left: 64,
          right: 64,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          padding: "16px 28px",
          borderRadius: 24,
          backgroundColor: "rgba(9, 13, 28, 0.92)",
          border: `2px solid ${card.accent}88`,
          boxShadow: `0 20px 50px rgba(0,0,0,0.85), 0 0 28px ${card.accent}33`,
          zIndex: 25,
        }}
      >
        <span style={{ fontFamily: `"Cairo", ${FONT_ARABIC}`, fontSize: 30, fontWeight: 800, color: "#FFFFFF" }}>
          {card.pillText}
        </span>
        <span style={{ fontFamily: FONT_DISPLAY, fontSize: 24, fontWeight: 800, color: card.accent }}>
          SaveFix • سيف فيكس
        </span>
      </div>
    </AbsoluteFill>
  );
};
