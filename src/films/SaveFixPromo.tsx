import React, { useMemo } from "react";
import {
  AbsoluteFill,
  Audio,
  Easing,
  Img,
  interpolate,
  interpolateColors,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import {
  TrendingUp,
  Shield,
  Lock,
  Clock,
  Brain,
  ArrowRight,
  Activity,
  Star,
  Sparkles,
  Zap,
  DollarSign,
  Calendar,
  Sliders,
  Smartphone,
} from "lucide-react";

// =========================================================================
// DYNAMIC COLOR PALETTES ACROSS ACTS (APPLE & NVIDIA COMMERCIAL TIER)
// =========================================================================
interface ThemeColors {
  bgVoid: string;
  primary: string;
  secondary: string;
  glow: string;
  accent: string;
}

const GRAIN_TILE = "data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)' opacity='0.035'/%3E%3C/svg%3E";

const THEME_CUTS = [150, 330, 540, 750] as const;

function getTheme(frame: number): ThemeColors {
  if (frame < THEME_CUTS[0]) {
    // Act 1: Electric Indigo & Cyber Cyan
    return {
      bgVoid: "#030611",
      primary: "#6366F1",
      secondary: "#06B6D4",
      glow: "rgba(99, 102, 241, 0.45)",
      accent: "#38BDF8",
    };
  } else if (frame < THEME_CUTS[1]) {
    // Act 2: Emerald Prosperity & Royal Violet
    return {
      bgVoid: "#020D0A",
      primary: "#10B981",
      secondary: "#8B5CF6",
      glow: "rgba(16, 185, 129, 0.45)",
      accent: "#34D399",
    };
  } else if (frame < THEME_CUTS[2]) {
    // Act 3: Intense Time-Cost Amber & Sunset Crimson
    return {
      bgVoid: "#120802",
      primary: "#F59E0B",
      secondary: "#EC4899",
      glow: "rgba(245, 158, 11, 0.45)",
      accent: "#FBBF24",
    };
  } else if (frame < THEME_CUTS[3]) {
    // Act 4: Cyber Rose & Laser Violet (Focus Mode)
    return {
      bgVoid: "#0F0208",
      primary: "#F43F5E",
      secondary: "#A855F7",
      glow: "rgba(244, 63, 94, 0.45)",
      accent: "#FB7185",
    };
  } else {
    // Act 5: Obsidian Titanium & Iridescent Iris
    return {
      bgVoid: "#050714",
      primary: "#6366F1",
      secondary: "#A855F7",
      glow: "rgba(99, 102, 241, 0.5)",
      accent: "#C084FC",
    };
  }
}

// =========================================================================
// CINEMATIC EASING FUNCTIONS
// =========================================================================
function easeOutExpo(x: number): number {
  const t = Math.max(0, Math.min(1, x));
  return t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
}

function easeOutBack(x: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  const t = Math.max(0, Math.min(1, x));
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

const ease = Easing.bezier(0.25, 0.1, 0.25, 1);

function progressAt(frame: number, start: number, duration: number, easing = ease): number {
  return interpolate(frame, [start, start + duration], [0, 1], {
    easing,
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
}

function pressAt(frame: number, fps: number, start: number, end: number): number {
  const duration = 0.1 * fps;
  return progressAt(frame, start, duration) * (1 - progressAt(frame, end, duration));
}

function drift(frame: number, speed: number = 0.05, amp: number = 1.0): number {
  return frame * speed * amp;
}

// =========================================================================
// SIMULATED INTERACTIVE TOUCH CURSOR (CREATOR TECH REVIEW STYLE)
// =========================================================================
const TouchPointer: React.FC<{
  x: number;
  y: number;
  pressStart: number;
  releaseStart: number;
  rippleColor?: string;
}> = ({ x, y, pressStart, releaseStart, rippleColor = "#FFFFFF" }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const press = pressAt(frame, fps, pressStart, releaseStart);
  const ripple = progressAt(frame, pressStart, 0.4 * fps, Easing.out(Easing.quad));

  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        transform: "translate(-50%, -50%)",
        pointerEvents: "none",
        zIndex: 90,
      }}
    >
      {/* Ripple ring on tap */}
      {frame >= pressStart && ripple < 1 && (
        <div
          style={{
            position: "absolute",
            width: 70,
            height: 70,
            left: -35,
            top: -35,
            borderRadius: "50%",
            border: `3px solid ${rippleColor}`,
            boxShadow: `0 0 20px ${rippleColor}`,
            transform: `scale(${1 + 0.55 * ripple})`,
            opacity: 1 - ripple,
          }}
        />
      )}

      {/* Touch pointer head */}
      <div
        style={{
          width: 38,
          height: 38,
          borderRadius: "50%",
          background: "rgba(255, 255, 255, 0.9)",
          boxShadow: `0 0 24px ${rippleColor}, 0 4px 12px rgba(0,0,0,0.5)`,
          border: "2px solid rgba(255, 255, 255, 0.4)",
          transform: `scale(${1 - 0.15 * press})`,
          display: "grid",
          placeItems: "center",
        }}
      >
        <div
          style={{
            width: 12,
            height: 12,
            borderRadius: "50%",
            background: "rgba(15, 23, 42, 0.6)",
          }}
        />
      </div>
    </div>
  );
};

// =========================================================================
// FLYING 3D KINETIC ICON BUBBLES (FALLING, POPPING, DRIFTING)
// =========================================================================
interface FlyingIconProps {
  icon: React.ReactNode;
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  delayFrame: number;
  durationFrames?: number;
  size?: number;
  color?: string;
  glowColor?: string;
  spinSpeed?: number;
}

const FlyingIcon: React.FC<FlyingIconProps> = ({
  icon,
  startX,
  startY,
  targetX,
  targetY,
  delayFrame,
  durationFrames = 35,
  size = 56,
  color = "#FFFFFF",
  glowColor = "#6366F1",
  spinSpeed = 1.2,
}) => {
  const frame = useCurrentFrame();
  const relFrame = frame - delayFrame;

  if (relFrame < 0) return null;

  const t = Math.min(1, relFrame / durationFrames);
  const eased = easeOutBack(t);

  // Animate from start to target with natural gravitational bounce
  const currentX = interpolate(eased, [0, 1], [startX, targetX]);
  const currentY =
    interpolate(eased, [0, 1], [startY, targetY]) +
    Math.sin(relFrame * 0.08) * 8;
  const currentRotation = relFrame * spinSpeed;
  const scale = interpolate(eased, [0, 1], [0.2, 1.0]);
  const opacity = Math.min(1, relFrame / 10);

  return (
    <div
      style={{
        position: "absolute",
        left: currentX,
        top: currentY,
        width: size,
        height: size,
        borderRadius: size * 0.35,
        background: "rgba(15, 23, 42, 0.85)",
        backdropFilter: "blur(20px)",
        WebkitBackdropFilter: "blur(20px)",
        border: "1.5px solid rgba(255, 255, 255, 0.25)",
        boxShadow: `0 16px 36px rgba(0, 0, 0, 0.7), 0 0 24px ${glowColor}66, inset 0 1px 2px rgba(255, 255, 255, 0.5)`,
        display: "grid",
        placeItems: "center",
        color,
        transform: `translate(-50%, -50%) scale(${scale}) rotate(${currentRotation}deg)`,
        opacity,
        zIndex: 70,
        pointerEvents: "none",
      }}
    >
      {icon}
    </div>
  );
};

// =========================================================================
// STUDIO ATMOSPHERE: Dynamic Evolving Background & Volumetric Glow
// =========================================================================
const DynamicStudioAtmosphere: React.FC<{ theme: ThemeColors }> = ({ theme }) => {
  const frame = useCurrentFrame();

  const { fps } = useVideoConfig();
  const cut = THEME_CUTS.find((start) => frame >= start && frame < start + 0.8 * fps);
  const backgroundColor = cut === undefined
    ? theme.bgVoid
    : interpolateColors(progressAt(frame, cut, 0.8 * fps), [0, 1], [getTheme(cut - 1).bgVoid, theme.bgVoid]);

  const glowX = 540 + Math.sin(frame * 0.02) * 80;
  const glowY = 800 + Math.cos(frame * 0.018) * 60;

  return (
    <AbsoluteFill
      style={{
        backgroundColor,
        overflow: "hidden",
        pointerEvents: "none",
      }}
    >
      {/* Primary Dynamic Radial Spot */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: `radial-gradient(1300px 950px at ${glowX}px ${glowY}px, ${theme.primary}33 0%, ${theme.secondary}15 45%, ${theme.bgVoid} 95%)`,
        }}
      />

      {/* Secondary Volumetric Rim Glow */}
      <div
        style={{
          position: "absolute",
          width: 850,
          height: 850,
          borderRadius: "50%",
          left: 540 - 425 + Math.cos(frame * 0.025) * 140,
          top: 1200 + Math.sin(frame * 0.02) * 100,
          background: `radial-gradient(circle, ${theme.secondary}22 0%, transparent 70%)`,
          filter: "blur(100px)",
        }}
      />

      {/* Spatial 3D Perspective Architectural Grid Floor */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          perspective: 1000,
          transformStyle: "preserve-3d",
          opacity: 0.16,
        }}
      >
        <div
          style={{
            position: "absolute",
            width: "260%",
            height: "200%",
            left: "-80%",
            top: "10%",
            transform: "rotateX(74deg) translateZ(-80px)",
            backgroundImage: `
              linear-gradient(to right, rgba(255, 255, 255, 0.14) 1px, transparent 1px),
              linear-gradient(to bottom, rgba(255, 255, 255, 0.14) 1px, transparent 1px)
            `,
            backgroundSize: "60px 60px",
            backgroundPosition: `0px ${frame * 0.6}px`,
            maskImage:
              "linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.85) 45%, rgba(0,0,0,0.1) 85%, transparent 100%)",
            WebkitMaskImage:
              "linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.85) 45%, rgba(0,0,0,0.1) 85%, transparent 100%)",
          }}
        />
      </div>

      {/* Sweeping Laser Light Blade across Studio */}
      <div
        style={{
          position: "absolute",
          width: 1500,
          height: 3,
          left: -200,
          top: 310 + Math.sin(frame * 0.015) * 50,
          background: `linear-gradient(90deg, transparent 0%, ${theme.accent} 50%, transparent 100%)`,
          filter: "blur(2px)",
          opacity: 0.45 + Math.sin(frame * 0.04) * 0.2,
        }}
      />

      {/* Micro Cinema Dust Particles */}
      <svg
        style={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          opacity: 0.3,
        }}
      >
        {Array.from({ length: 22 }).map((_, i) => {
          const px = (i * 179 + frame * 0.5) % 1080;
          const py = (i * 313 + frame * (0.35 + (i % 3) * 0.25)) % 1920;
          const size = 1.8 + (i % 3);
          return (
            <circle
              key={i}
              cx={px}
              cy={py}
              r={size}
              fill="#FFFFFF"
              opacity={0.35 + (i % 4) * 0.18}
            />
          );
        })}
      </svg>
    </AbsoluteFill>
  );
};

// =========================================================================
// 3D SPATIAL DEVICE CHASSIS (TITANIUM FRAME & SPECULAR GLASS)
// =========================================================================
interface SpatialDeviceProps {
  imageSrc: string;
  width?: number;
  height?: number;
  rotateX?: number;
  rotateY?: number;
  rotateZ?: number;
  scale?: number;
  translateX?: number;
  translateY?: number;
  translateZ?: number;
  sheenProgress?: number;
  glowColor?: string;
  pressProgress?: number;
  children?: React.ReactNode;
}

const SpatialDevice: React.FC<SpatialDeviceProps> = ({
  imageSrc,
  width = 540,
  height = 1170, // 1080x2340 standard mobile 1:2.167 ratio
  rotateX = 0,
  rotateY = 0,
  rotateZ = 0,
  scale = 1.0,
  translateX = 0,
  translateY = 0,
  translateZ = 0,
  sheenProgress = 0,
  glowColor = "#6366F1",
  pressProgress = 0,
  children,
}) => {
  const sheenPos = (sheenProgress % 2) * 200 - 50;

  return (
    <div
      style={{
        position: "absolute",
        left: "50%",
        top: "50%",
        width,
        height,
        marginLeft: -width / 2,
        marginTop: -height / 2,
        transformStyle: "preserve-3d",
        transform: `
          translate3d(${translateX}px, ${translateY}px, ${translateZ}px)
          scale(${scale * (1 - 0.03 * pressProgress)})
          rotateX(${rotateX}deg)
          rotateY(${rotateY}deg)
          rotateZ(${rotateZ}deg)
        `,
      }}
    >
      {/* Volumetric Device Cast Shadow */}
      <div
        style={{
          position: "absolute",
          inset: -30,
          borderRadius: 64,
          background: `radial-gradient(ellipse at center, ${glowColor}38 0%, rgba(0,0,0,0.85) 60%, transparent 80%)`,
          filter: "blur(48px)",
          transform: "translateZ(-80px) translateY(40px) scale(0.92)",
          opacity: 0.85,
        }}
      />

      {/* Titanium Outer Chassis Frame */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          borderRadius: 56,
          padding: 8,
          background: `
            linear-gradient(
              135deg,
              rgba(255, 255, 255, 0.5) 0%,
              rgba(100, 116, 139, 0.4) 25%,
              rgba(15, 23, 42, 0.95) 50%,
              rgba(100, 116, 139, 0.3) 75%,
              rgba(255, 255, 255, 0.35) 100%
            )
          `,
          boxShadow: `
            0 32px 84px -16px rgba(0, 0, 0, 0.95),
            0 14px 34px -8px ${glowColor}50,
            inset 0 1px 2px rgba(255, 255, 255, 0.65),
            inset 0 -1px 2px rgba(0, 0, 0, 0.85)
          `,
          overflow: "hidden",
        }}
      >
        {/* Inner Dark Bezel */}
        <div
          style={{
            position: "absolute",
            inset: 3,
            borderRadius: 50,
            background: "#080B14",
            border: "1.5px solid rgba(255, 255, 255, 0.1)",
            overflow: "hidden",
          }}
        >
          {/* Crisp Mobile Screenshot (Zero distortion) */}
          <Img
            src={staticFile(imageSrc)}
            style={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
              display: "block",
            }}
          />

          {/* Dynamic Specular Glass Sheen Sweep */}
          <div
            style={{
              position: "absolute",
              inset: 0,
              background: `linear-gradient(
                118deg,
                transparent 30%,
                rgba(255, 255, 255, 0.05) 42%,
                rgba(255, 255, 255, 0.28) 49%,
                rgba(255, 255, 255, 0.45) 50%,
                rgba(255, 255, 255, 0.28) 51%,
                rgba(255, 255, 255, 0.05) 58%,
                transparent 70%
              )`,
              transform: `translateX(${sheenPos}%) translateY(${sheenPos * 0.4}%)`,
              pointerEvents: "none",
              mixBlendMode: "screen",
            }}
          />

          {/* Dynamic Notch */}
          <div
            style={{
              position: "absolute",
              top: 14,
              left: "50%",
              width: 120,
              height: 28,
              marginLeft: -60,
              borderRadius: 14,
              background: "#000000",
              border: "1px solid rgba(255, 255, 255, 0.1)",
              display: "flex",
              alignItems: "center",
              justifyContent: "flex-end",
              paddingRight: 10,
              zIndex: 10,
            }}
          >
            <div
              style={{
                width: 9,
                height: 9,
                borderRadius: "50%",
                background: "#0F172A",
                border: "1.5px solid #1E293B",
              }}
            />
          </div>
        </div>
      </div>

      {/* Floating 2.5D Children Elements */}
      {children}
    </div>
  );
};

// =========================================================================
// FLOATING 2.5D GLASSMORPHIC METRIC BADGE WITH HOVER/POP PHYSICS
// =========================================================================
interface SpatialBadgeProps {
  title: string;
  value: string;
  icon?: React.ReactNode;
  subtitle?: string;
  accentColor?: string;
  x?: number;
  y?: number;
  z?: number;
  scale?: number;
  glow?: boolean;
}

const SpatialBadge: React.FC<SpatialBadgeProps> = ({
  title,
  value,
  icon,
  subtitle,
  accentColor = "#6366F1",
  x = 0,
  y = 0,
  z = 100,
  scale = 1.0,
  glow = true,
}) => {
  return (
    <div
      style={{
        position: "absolute",
        left: "50%",
        top: "50%",
        transform: `translate3d(${x}px, ${y}px, ${z}px) scale(${scale})`,
        transformStyle: "preserve-3d",
        background: "rgba(13, 18, 38, 0.92)",
        backdropFilter: "blur(24px)",
        WebkitBackdropFilter: "blur(24px)",
        borderRadius: 24,
        padding: "16px 22px",
        border: "1.5px solid rgba(255, 255, 255, 0.2)",
        boxShadow: glow
          ? `0 24px 60px -10px rgba(0, 0, 0, 0.85), 0 8px 26px -6px ${accentColor}66, inset 0 1px 1px rgba(255, 255, 255, 0.4)`
          : "0 20px 40px rgba(0,0,0,0.8)",
        display: "flex",
        alignItems: "center",
        gap: 16,
        whiteSpace: "nowrap",
      }}
    >
      {icon && (
        <div
          style={{
            width: 46,
            height: 46,
            borderRadius: 14,
            background: `linear-gradient(135deg, ${accentColor} 0%, ${accentColor}88 100%)`,
            display: "grid",
            placeItems: "center",
            color: "#FFFFFF",
            boxShadow: `0 6px 18px ${accentColor}77`,
            flexShrink: 0,
          }}
        >
          {icon}
        </div>
      )}
      <div>
        <div
          style={{
            fontSize: 13,
            fontWeight: 700,
            textTransform: "uppercase",
            letterSpacing: "0.08em",
            color: "#94A3B8",
          }}
        >
          {title}
        </div>
        <div
          style={{
            fontSize: 23,
            fontWeight: 900,
            letterSpacing: "-0.02em",
            color: "#FFFFFF",
            marginTop: 2,
          }}
        >
          {value}
        </div>
        {subtitle && (
          <div
            style={{
              fontSize: 12,
              fontWeight: 600,
              color: accentColor,
              marginTop: 2,
            }}
          >
            {subtitle}
          </div>
        )}
      </div>
    </div>
  );
};

// =========================================================================
// SWISS KINETIC HEADLINE (GENEROUS NEGATIVE SPACE & SAFE MARGINS)
// =========================================================================
const SwissHeadline: React.FC<{
  eyebrow?: string;
  title: string;
  titleHighlight?: string;
  subtitle?: string;
  accentColor?: string;
  progress: number;
  top?: number;
}> = ({
  eyebrow,
  title,
  titleHighlight,
  subtitle,
  accentColor = "#6366F1",
  progress,
  top = 95,
}) => {
  const eased = easeOutExpo(progress);
  const slideY = (1 - eased) * 40;
  const opacity = Math.min(1, progress * 1.5);

  return (
    <div
      style={{
        position: "absolute",
        top,
        left: 0,
        right: 0,
        textAlign: "center",
        padding: "0 40px",
        zIndex: 50,
      }}
    >
      {/* Eyebrow Label with Pulsing Glow Dot */}
      {eyebrow && (
        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 10,
            background: "rgba(15, 23, 42, 0.8)",
            backdropFilter: "blur(18px)",
            border: "1px solid rgba(255, 255, 255, 0.16)",
            borderRadius: 100,
            padding: "6px 18px",
            marginBottom: 12,
            opacity,
            transform: `translateY(${slideY * 0.6}px)`,
          }}
        >
          <div
            style={{
              width: 8,
              height: 8,
              borderRadius: "50%",
              background: accentColor,
              boxShadow: `0 0 12px ${accentColor}`,
            }}
          />
          <span
            style={{
              fontSize: 14,
              fontWeight: 800,
              letterSpacing: "0.14em",
              textTransform: "uppercase",
              color: "#FFFFFF",
            }}
          >
            {eyebrow}
          </span>
        </div>
      )}

      {/* Main Display Headline */}
      <div style={{ overflow: "hidden", paddingBottom: 4 }}>
        <h1
          style={{
            fontSize: 48,
            fontWeight: 900,
            lineHeight: 1.1,
            letterSpacing: "-0.03em",
            color: "#FFFFFF",
            margin: 0,
            transform: `translateY(${slideY}px)`,
            opacity,
          }}
        >
          {title}{" "}
          {/* Refresh the text clip when two overlapping acts switch palettes. */}
          {titleHighlight && (
            <span
              key={accentColor}
              style={{
                background: `linear-gradient(135deg, ${accentColor} 0%, #A855F7 100%)`,
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
              }}
            >
              {titleHighlight}
            </span>
          )}
        </h1>
      </div>

      {/* Subtitle */}
      {subtitle && (
        <div style={{ overflow: "hidden", marginTop: 8 }}>
          <p
            style={{
              fontSize: 20,
              fontWeight: 500,
              lineHeight: 1.4,
              color: "#94A3B8",
              margin: 0,
              transform: `translateY(${slideY * 1.2}px)`,
              opacity,
            }}
          >
            {subtitle}
          </p>
        </div>
      )}
    </div>
  );
};

// =========================================================================
// APP LOGO COMPONENT
// =========================================================================
const SaveFixLogo: React.FC<{ size?: number; glow?: boolean }> = ({
  size = 80,
  glow = true,
}) => {
  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.28,
        background:
          "linear-gradient(135deg, #6366F1 0%, #8B5CF6 50%, #EC4899 100%)",
        display: "grid",
        placeItems: "center",
        boxShadow: glow
          ? "0 18px 45px rgba(99, 102, 241, 0.7), 0 0 32px rgba(236, 72, 153, 0.45), inset 0 2px 3px rgba(255, 255, 255, 0.45)"
          : "none",
        border: "2px solid rgba(255, 255, 255, 0.35)",
        position: "relative",
      }}
    >
      <svg
        width={size * 0.58}
        height={size * 0.58}
        viewBox="0 0 24 24"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
        <path d="m9 12 2 2 4-4" />
      </svg>
    </div>
  );
};

// =========================================================================
// =========================================================================
// MAIN ORCHESTRATION: 5 CONTINUOUS COMMERCIAL ACTS (900 FRAMES @ 30FPS)
// =========================================================================
// =========================================================================
export const SaveFixPromo: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const theme = useMemo(() => getTheme(frame), [frame]);

  // -----------------------------------------------------------------------
  // ACT 1: THE CINEMATIC HOOK [0 – 150 frames, 0.0s – 5.0s]
  // Speech: "فلوسك في تطبيق، وعاداتك في تطبيق تاني؟ التشتت ده خلص. قابل SaveFix."
  // -----------------------------------------------------------------------
  const inAct1 = frame >= 0 && frame < 155;
  const act1Progress = Math.min(1, Math.max(0, frame / 150));
  const act1Entry = easeOutExpo(Math.min(1, frame / 45));

  const act1RotY = interpolate(act1Progress, [0, 1], [30, 10]);
  const act1RotX = interpolate(act1Progress, [0, 1], [16, 4]);
  const act1Scale = interpolate(act1Progress, [0, 1], [1.26, 0.96]);
  const act1TransY = interpolate(act1Progress, [0, 1], [150, 105]) + drift(frame, 0.06);

  // Simulated tap in Act 1: Touch taps the Cockpit card at frame 70-85
  const act1DevicePress = pressAt(frame, fps, 70, 79);

  // -----------------------------------------------------------------------
  // ACT 2: VALUE PROPOSITION & DEPTH [140 – 335 frames, 4.7s – 11.2s]
  // Speech: "كل طاقتك المالية في قمرة قيادة واحدة.. تعرف دخلك والتزاماتك بدون أي لخبطة."
  // -----------------------------------------------------------------------
  const inAct2 = frame >= 140 && frame < 335;
  const act2LocalFrame = Math.max(0, frame - 145);
  const act2Progress = Math.min(1, Math.max(0, act2LocalFrame / 185));
  const act2Entry = easeOutExpo(Math.min(1, act2LocalFrame / 45));

  const act2TransX = interpolate(act2Progress, [0, 1], [-40, -210]);
  const act2RotY = interpolate(act2Progress, [0, 1], [10, 16]) + Math.sin(frame * 0.02) * 1.5;
  const act2RotX = interpolate(act2Progress, [0, 1], [4, 6]);
  const act2Scale = interpolate(act2Progress, [0, 1], [0.96, 0.88]);
  const act2TransY = 125 + drift(frame, 0.05);

  // Simulated animated counter: numbers roll up dynamically from 0 to 13,215
  const act2RollingBalance = Math.floor(
    interpolate(act2LocalFrame, [10, 70], [2400, 13215], {
      extrapolateRight: "clamp",
    })
  );

  // -----------------------------------------------------------------------
  // ACT 3: MACRO FEATURE DEEP-DIVE [325 – 545 frames, 10.8s – 18.2s]
  // Speech: "افهم بتصرف ليه.. وحاسبة ذكية تحول أي سعر لساعات حقيقية من عمرك."
  // -----------------------------------------------------------------------
  const inAct3 = frame >= 325 && frame < 545;
  const act3LocalFrame = Math.max(0, frame - 330);
  const act3Progress = Math.min(1, Math.max(0, act3LocalFrame / 210));
  const act3Entry = easeOutExpo(Math.min(1, act3LocalFrame / 50));

  const act3Scale = interpolate(act3Progress, [0, 1], [0.96, 1.52]);
  const act3TransX = interpolate(act3Progress, [0, 1], [-210, 0]);
  const act3TransY = interpolate(act3Progress, [0, 1], [125, -180]) + drift(frame, 0.04);
  const act3RotY = interpolate(act3Progress, [0, 1], [16, -4]);
  const act3RotX = interpolate(act3Progress, [0, 1], [6, 10]);

  // Touch pointer moves to the Time Cost slider at frame 380-410
  const act3SliderVal = interpolate(act3LocalFrame, [40, 90], [1.5, 4.8], {
    extrapolateRight: "clamp",
  });

  // -----------------------------------------------------------------------
  // ACT 4: DYNAMIC MULTI-LAYER SHOWCASE [535 – 755 frames, 17.8s – 25.2s]
  // Speech: "ابني عاداتك.. واقفل تشتيت السوشيال ميديا لحد ما تخلص أهداف يومك. ومدرب ذكي يتابع طاقتك ومزاجك.."
  // -----------------------------------------------------------------------
  const inAct4 = frame >= 535 && frame < 755;
  const act4LocalFrame = Math.max(0, frame - 540);
  const act4Progress = Math.min(1, Math.max(0, act4LocalFrame / 210));
  const act4Entry = easeOutExpo(Math.min(1, act4LocalFrame / 45));

  const act4CenterScale = interpolate(act4Progress, [0, 1], [0.82, 0.92]);
  const act4CenterRotY = Math.sin(frame * 0.02) * 5;
  const act4LeftRotY = interpolate(act4Progress, [0, 1], [30, 22]);
  const act4RightRotY = interpolate(act4Progress, [0, 1], [-30, -20]);
  const act4Spread = interpolate(act4Progress, [0, 1], [300, 380]);

  const focusActivationFrame = THEME_CUTS[2] + 36;
  const act4LockActive = frame >= focusActivationFrame;
  const focusGlow = progressAt(frame, focusActivationFrame, 0.3 * fps);
  const focusBadgeColor = interpolateColors(focusGlow, [0, 1], ["rgba(100, 116, 139, 0.8)", "rgba(244, 63, 94, 0.95)"]);

  // -----------------------------------------------------------------------
  // ACT 5: SIGNATURE FINALE & CTA [745 – 900 frames, 24.8s – 30.0s]
  // Speech: "حياتك كلها في تناغم كامل. حمّل SaveFix الآن."
  // -----------------------------------------------------------------------
  const inAct5 = frame >= 745;
  const act5LocalFrame = Math.max(0, frame - 750);
  const act5Progress = Math.min(1, Math.max(0, act5LocalFrame / 150));
  const act5Entry = easeOutExpo(Math.min(1, act5LocalFrame / 40));

  const act5Scale = interpolate(act5Progress, [0, 1], [0.92, 1.06]);
  const act5DriftY = drift(act5LocalFrame, 0.05);

  return (
    <AbsoluteFill
      style={{
        backgroundColor: theme.bgVoid,
        fontFamily:
          "-apple-system, BlinkMacSystemFont, 'SF Pro Display', 'Inter', 'Segoe UI', Roboto, sans-serif",
      }}
    >
      {/* Broadcast Master Audio Track (Karim Voiceover + Ducked Beats) */}
      <Audio
        src={staticFile("savefix/final_mixed_audio.wav")}
        volume={1.0}
      />

      {/* Dynamic Ambient Background */}
      <DynamicStudioAtmosphere theme={theme} />

      {/* ===================================================================
          ACT 1: THE CINEMATIC HOOK [0 – 150 frames]
          =================================================================== */}
      {inAct1 && (
        <AbsoluteFill
          style={{
            opacity:
              frame > 140
                ? interpolate(frame, [140, 155], [1, 0])
                : 1,
          }}
        >
          {/* Swiss Headline */}
          <SwissHeadline
            eyebrow="INTRODUCING SAVEFIX"
            title="TIRED OF"
            titleHighlight="SCATTERED APPS?"
            subtitle="Financial Cockpit · Habit Engine · Focus System"
            accentColor={theme.primary}
            progress={act1Entry}
            top={95}
          />

          {/* Flying Chaotic App Icons dropping into phone */}
          <FlyingIcon
            icon={<DollarSign size={28} />}
            startX={180}
            startY={-100}
            targetX={220}
            targetY={650}
            delayFrame={6}
            color="#10B981"
            glowColor="#10B981"
            spinSpeed={1.5}
          />
          <FlyingIcon
            icon={<Calendar size={28} />}
            startX={900}
            startY={-100}
            targetX={860}
            targetY={690}
            delayFrame={12}
            color="#38BDF8"
            glowColor="#38BDF8"
            spinSpeed={-1.2}
          />
          <FlyingIcon
            icon={<Clock size={28} />}
            startX={-80}
            startY={400}
            targetX={140}
            targetY={900}
            delayFrame={18}
            color="#F59E0B"
            glowColor="#F59E0B"
            spinSpeed={2.0}
          />
          <FlyingIcon
            icon={<Lock size={28} />}
            startX={1150}
            startY={450}
            targetX={940}
            targetY={920}
            delayFrame={24}
            color="#F43F5E"
            glowColor="#F43F5E"
            spinSpeed={-1.8}
          />

          {/* 3D Spatial Device */}
          <SpatialDevice
            imageSrc="savefix/financial_cockpit.jpg"
            rotateY={act1RotY}
            rotateX={act1RotX}
            scale={act1Scale}
            translateY={act1TransY}
            sheenProgress={frame * 0.012}
            glowColor={theme.primary}
            pressProgress={act1DevicePress}
          >
            {/* Floating 2.5D Badge 1: Life Index Score */}
            <SpatialBadge
              title="LIFE HARMONY INDEX"
              value="82 / 100"
              subtitle="Optimal Flow State"
              icon={<Activity size={24} />}
              accentColor="#10B981"
              x={130}
              y={-170}
              z={120}
              scale={0.94}
            />

            {/* Floating 2.5D Badge 2: Net Cashflow */}
            <SpatialBadge
              title="MONTHLY NET FLOW"
              value="+$2,450.00"
              subtitle="Clean Surplus"
              icon={<TrendingUp size={24} />}
              accentColor="#6366F1"
              x={-140}
              y={250}
              z={90}
              scale={0.92}
            />
          </SpatialDevice>

          {/* Simulated Touch Pointer tapping on the UI */}
          {frame >= 55 && frame <= 100 && (
            <TouchPointer
              x={interpolate(frame, [55, 70], [680, 540], { extrapolateRight: "clamp" })}
              y={interpolate(frame, [55, 70], [920, 840], { extrapolateRight: "clamp" })}
              pressStart={68}
              releaseStart={83}
              rippleColor={theme.primary}
            />
          )}
        </AbsoluteFill>
      )}

      {/* ===================================================================
          ACT 2: VALUE PROPOSITION & DEPTH [140 – 335 frames]
          =================================================================== */}
      {inAct2 && (
        <AbsoluteFill
          style={{
            opacity:
              frame < 155
                ? interpolate(frame, [140, 155], [0, 1])
                : frame > 325
                ? interpolate(frame, [325, 335], [1, 0])
                : 1,
          }}
        >
          {/* Swiss Headline */}
          <SwissHeadline
            eyebrow="ONE UNIFIED COCKPIT"
            title="ALL YOUR FINANCIAL ENERGY."
            titleHighlight="ZERO CHAOS."
            subtitle="Income, commitments, and habits in total sync."
            accentColor={theme.primary}
            progress={act2Entry}
            top={95}
          />

          {/* Floating Currency & Metric Icons */}
          <FlyingIcon
            icon={<TrendingUp size={28} />}
            startX={-50}
            startY={1200}
            targetX={120}
            targetY={750}
            delayFrame={155}
            color="#10B981"
            glowColor="#10B981"
          />
          <FlyingIcon
            icon={<Sparkles size={26} />}
            startX={1100}
            startY={1100}
            targetX={960}
            targetY={780}
            delayFrame={165}
            color="#F59E0B"
            glowColor="#F59E0B"
          />

          {/* Flanked 3D Device */}
          <SpatialDevice
            imageSrc="savefix/life_index.jpg"
            translateX={act2TransX}
            translateY={act2TransY}
            rotateY={act2RotY}
            rotateX={act2RotX}
            scale={act2Scale}
            sheenProgress={frame * 0.01}
            glowColor={theme.primary}
          >
            {/* Live Interactive Balance Counter overlay on screen */}
            <div
              style={{
                position: "absolute",
                top: 240,
                left: "50%",
                transform: "translateX(-50%) translateZ(40px)",
                background: "rgba(16, 185, 129, 0.95)",
                padding: "8px 20px",
                borderRadius: 100,
                boxShadow: "0 8px 25px rgba(16, 185, 129, 0.6)",
                display: "flex",
                alignItems: "center",
                gap: 8,
                color: "#FFFFFF",
                whiteSpace: "nowrap",
                fontWeight: 900,
                fontSize: 16,
              }}
            >
              <Zap size={16} fill="#FFFFFF" />
              <span>LIVE: +{act2RollingBalance.toLocaleString()} EGP</span>
            </div>
          </SpatialDevice>

          {/* Cascading 2.5D Metric Stack on Right Flank */}
          <div
            style={{
              position: "absolute",
              right: 60,
              top: 500,
              display: "flex",
              flexDirection: "column",
              gap: 22,
              zIndex: 40,
              transform: `translateX(${(1 - act2Entry) * 120}px)`,
              opacity: act2Entry,
            }}
          >
            {/* Metric Card 1: Energy Flow */}
            <div
              style={{
                width: 370,
                background: "rgba(15, 23, 42, 0.9)",
                backdropFilter: "blur(24px)",
                borderRadius: 24,
                padding: "20px 24px",
                border: "1.5px solid rgba(255, 255, 255, 0.18)",
                boxShadow: "0 20px 50px rgba(0,0,0,0.65)",
                transform: `translateY(${Math.sin(frame * 0.03) * 6}px)`,
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontSize: 13, fontWeight: 800, color: "#94A3B8", letterSpacing: "0.06em" }}>
                  ENERGY METRICS
                </span>
                <span style={{ fontSize: 12, fontWeight: 800, color: "#10B981", background: "rgba(16, 185, 129, 0.18)", padding: "3px 10px", borderRadius: 100 }}>
                  ACTIVE
                </span>
              </div>
              <div style={{ fontSize: 30, fontWeight: 900, color: "#FFFFFF", marginTop: 8 }}>
                94.8% Flow
              </div>
              <div style={{ fontSize: 13, color: "#64748B", marginTop: 4 }}>
                Expenses mapped directly to emotional intent
              </div>
            </div>

            {/* Metric Card 2: Habit Consistency */}
            <div
              style={{
                width: 370,
                background: "rgba(15, 23, 42, 0.9)",
                backdropFilter: "blur(24px)",
                borderRadius: 24,
                padding: "20px 24px",
                border: "1.5px solid rgba(255, 255, 255, 0.18)",
                boxShadow: "0 20px 50px rgba(0,0,0,0.65)",
                transform: `translateY(${Math.sin(frame * 0.03 + 1.2) * 6}px)`,
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontSize: 13, fontWeight: 800, color: "#94A3B8", letterSpacing: "0.06em" }}>
                  DAILY DISCIPLINE
                </span>
                <span style={{ fontSize: 12, fontWeight: 800, color: "#6366F1", background: "rgba(99, 102, 241, 0.18)", padding: "3px 10px", borderRadius: 100 }}>
                  14-DAY STREAK
                </span>
              </div>
              <div style={{ fontSize: 30, fontWeight: 900, color: "#FFFFFF", marginTop: 8 }}>
                5 of 5 Targets Met
              </div>
              <div style={{ fontSize: 13, color: "#64748B", marginTop: 4 }}>
                Sleep, hydration, and deep work linked
              </div>
            </div>

            {/* Metric Card 3: Say-No Engine */}
            <div
              style={{
                width: 370,
                background: "rgba(15, 23, 42, 0.9)",
                backdropFilter: "blur(24px)",
                borderRadius: 24,
                padding: "20px 24px",
                border: "1.5px solid rgba(255, 255, 255, 0.18)",
                boxShadow: "0 20px 50px rgba(0,0,0,0.65)",
                transform: `translateY(${Math.sin(frame * 0.03 + 2.4) * 6}px)`,
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontSize: 13, fontWeight: 800, color: "#94A3B8", letterSpacing: "0.06em" }}>
                  AI BOUNDARY ENGINE
                </span>
                <Shield size={18} color="#F59E0B" />
              </div>
              <div style={{ fontSize: 30, fontWeight: 900, color: "#FFFFFF", marginTop: 8 }}>
                Polite Defense
              </div>
              <div style={{ fontSize: 13, color: "#64748B", marginTop: 4 }}>
                Decline social pressure with confidence
              </div>
            </div>
          </div>
        </AbsoluteFill>
      )}

      {/* ===================================================================
          ACT 3: MACRO FEATURE DEEP-DIVE [325 – 545 frames]
          =================================================================== */}
      {inAct3 && (
        <AbsoluteFill
          style={{
            opacity:
              frame < 335
                ? interpolate(frame, [325, 335], [0, 1])
                : frame > 535
                ? interpolate(frame, [535, 545], [1, 0])
                : 1,
          }}
        >
          {/* Swiss Headline */}
          <SwissHeadline
            eyebrow="PSYCHOLOGICAL RE-FRAMING"
            title="SEE THE REAL PRICE:"
            titleHighlight="HOURS OF LIFE."
            subtitle="Converts any impulse buy into real hours of your time."
            accentColor={theme.primary}
            progress={act3Entry}
            top={90}
          />

          {/* Flying Clocks and Hourglass icons */}
          <FlyingIcon
            icon={<Clock size={32} />}
            startX={100}
            startY={1400}
            targetX={160}
            targetY={760}
            delayFrame={340}
            color="#F59E0B"
            glowColor="#F59E0B"
            spinSpeed={2.4}
          />
          <FlyingIcon
            icon={<Sliders size={30} />}
            startX={980}
            startY={1300}
            targetX={920}
            targetY={780}
            delayFrame={350}
            color="#EC4899"
            glowColor="#EC4899"
            spinSpeed={-1.5}
          />

          {/* Macro Zoom Spatial Device */}
          <SpatialDevice
            imageSrc="savefix/time_cost.jpg"
            scale={act3Scale}
            translateX={act3TransX}
            translateY={act3TransY}
            rotateY={act3RotY}
            rotateX={act3RotX}
            sheenProgress={frame * 0.014}
            glowColor={theme.primary}
          >
            {/* Live Interactive Slider Tracker Thumb */}
            <div
              style={{
                position: "absolute",
                bottom: 275,
                left: `${interpolate(act3SliderVal, [1.5, 4.8], [30, 75])}%`,
                transform: "translate(-50%, -50%) translateZ(50px)",
                width: 28,
                height: 28,
                borderRadius: "50%",
                background: "#F59E0B",
                boxShadow: "0 0 20px #F59E0B, 0 4px 10px rgba(0,0,0,0.6)",
                border: "3px solid #FFFFFF",
              }}
            />

            {/* Elevated 3D Holographic Focus Badge */}
            <SpatialBadge
              title="TIME COST CALCULATION"
              value={`${act3SliderVal.toFixed(1)} Hours of Work`}
              subtitle="vs. $120 Impulse Expense"
              icon={<Clock size={24} />}
              accentColor="#F59E0B"
              x={0}
              y={180}
              z={180}
              scale={1.05}
            />
          </SpatialDevice>

          {/* Pulsing Holographic Macro Ring on Target Calculation Button */}
          <div
            style={{
              position: "absolute",
              left: 540 - 130,
              top: 940,
              width: 260,
              height: 260,
              borderRadius: "50%",
              border: `2px dashed ${theme.primary}`,
              boxShadow: `0 0 40px ${theme.primary}55, inset 0 0 20px ${theme.primary}33`,
              transform: `rotate(${frame * 0.8}deg) scale(${1 + Math.sin(frame * 0.06) * 0.05})`,
              pointerEvents: "none",
              opacity: act3Entry * 0.85,
            }}
          />

          {/* Simulated Touch Pointer interacting with slider */}
          {frame >= 375 && frame <= 425 && (
            <TouchPointer
              x={interpolate(frame, [375, 395], [640, 520], { extrapolateRight: "clamp" })}
              y={interpolate(frame, [375, 395], [1050, 990], { extrapolateRight: "clamp" })}
              pressStart={385}
              releaseStart={406}
              rippleColor={theme.primary}
            />
          )}
        </AbsoluteFill>
      )}

      {/* ===================================================================
          ACT 4: DYNAMIC MULTI-LAYER SHOWCASE [535 – 755 frames]
          =================================================================== */}
      {inAct4 && (
        <AbsoluteFill
          style={{
            opacity:
              frame < 545
                ? interpolate(frame, [535, 545], [0, 1])
                : frame > 745
                ? interpolate(frame, [745, 755], [1, 0])
                : 1,
          }}
        >
          {/* Swiss Headline */}
          <SwissHeadline
            eyebrow="MULTI-PLANE ECOSYSTEM"
            title="HABITS, FOCUS, AI COACH."
            titleHighlight="CONNECTED."
            subtitle="Lock distracting apps until your daily goals are achieved."
            accentColor={theme.primary}
            progress={act4Entry}
            top={90}
          />

          {/* Flying Repelled Social Media Icons dropping from above */}
          <FlyingIcon
            icon={<Smartphone size={28} />}
            startX={200}
            startY={-100}
            targetX={240}
            targetY={620}
            delayFrame={550}
            color="#F43F5E"
            glowColor="#F43F5E"
            spinSpeed={1.8}
          />
          <FlyingIcon
            icon={<Lock size={28} />}
            startX={880}
            startY={-100}
            targetX={840}
            targetY={640}
            delayFrame={560}
            color="#A855F7"
            glowColor="#A855F7"
            spinSpeed={-1.5}
          />

          {/* Left Device: Habits & App Focus Lock */}
          <SpatialDevice
            imageSrc="savefix/focus_lock.jpg"
            translateX={-act4Spread}
            translateY={130 + drift(frame, -0.04)}
            translateZ={-140}
            rotateY={act4LeftRotY}
            rotateX={6}
            scale={0.84}
            sheenProgress={frame * 0.009}
            glowColor="#F43F5E"
          >
            {/* Live Interactive Focus Mode Badge with Toggle */}
            <div
              style={{
                position: "absolute",
                top: 220,
                left: "50%",
                transform: "translateX(-50%) translateZ(60px)",
                backgroundColor: focusBadgeColor,
                padding: "8px 22px",
                borderRadius: 100,
                boxShadow: `0 ${8 * focusGlow}px ${30 * focusGlow}px rgba(244, 63, 94, ${0.8 * focusGlow})`,
                display: "flex",
                alignItems: "center",
                gap: 8,
                color: "#FFFFFF",
                whiteSpace: "nowrap",
                fontWeight: 900,
                fontSize: 15,
              }}
            >
              <Lock size={16} />
              <span>{act4LockActive ? "FOCUS LOCK: ACTIVE" : "FOCUS LOCK: IDLE"}</span>
            </div>

            <SpatialBadge
              title="DISTRACTION BLOCKER"
              value="Social Media Locked"
              subtitle="Deep Work Enforced"
              icon={<Shield size={20} />}
              accentColor="#F43F5E"
              x={-50}
              y={-180}
              z={90}
              scale={0.82}
            />
          </SpatialDevice>

          {/* Right Device: Say-No Engine */}
          <SpatialDevice
            imageSrc="savefix/say_no_engine.jpg"
            translateX={act4Spread}
            translateY={130 + drift(frame, 0.04)}
            translateZ={-140}
            rotateY={act4RightRotY}
            rotateX={6}
            scale={0.84}
            sheenProgress={frame * 0.009 + 0.5}
            glowColor="#A855F7"
          >
            <SpatialBadge
              title="POLITE REFUSAL ENGINE"
              value="Boundary Set"
              subtitle="Preserve Your Budget"
              icon={<Shield size={20} />}
              accentColor="#A855F7"
              x={50}
              y={-180}
              z={90}
              scale={0.82}
            />
          </SpatialDevice>

          {/* Center Device: Holistic AI Coach */}
          <SpatialDevice
            imageSrc="savefix/holistic_coach.jpg"
            translateX={0}
            translateY={70 + drift(frame, 0.03)}
            translateZ={60}
            rotateY={act4CenterRotY}
            rotateX={4}
            scale={act4CenterScale}
            sheenProgress={frame * 0.012}
            glowColor="#6366F1"
          >
            <SpatialBadge
              title="AI LIFE COACH"
              value="High Energy Alignment"
              subtitle="Burnout Risk: Minimal"
              icon={<Brain size={22} />}
              accentColor="#6366F1"
              x={0}
              y={240}
              z={120}
              scale={0.94}
            />
          </SpatialDevice>

          {/* Simulated Touch Pointer activating lock */}
          {frame >= 565 && frame <= 605 && (
            <TouchPointer
              x={interpolate(frame, [565, 580], [320, 240], { extrapolateRight: "clamp" })}
              y={interpolate(frame, [565, 580], [860, 780], { extrapolateRight: "clamp" })}
              pressStart={578}
              releaseStart={591}
              rippleColor="#F43F5E"
            />
          )}
        </AbsoluteFill>
      )}

      {/* ===================================================================
          ACT 5: SIGNATURE FINALE & CTA [745 – 900 frames]
          =================================================================== */}
      {inAct5 && (
        <AbsoluteFill
          style={{
            opacity:
              frame < 755
                ? interpolate(frame, [745, 755], [0, 1])
                : 1,
          }}
        >
          {/* Background Paired Symmetrical Devices */}
          <div
            style={{
              position: "absolute",
              inset: 0,
              filter: "blur(10px) brightness(0.65)",
              opacity: 0.45 * act5Entry,
              transform: `scale(${0.95 + act5Progress * 0.05})`,
              pointerEvents: "none",
            }}
          >
            <SpatialDevice
              imageSrc="savefix/financial_cockpit.jpg"
              translateX={-320}
              translateY={60}
              translateZ={-200}
              rotateY={24}
              scale={0.78}
            />
            <SpatialDevice
              imageSrc="savefix/life_index.jpg"
              translateX={320}
              translateY={60}
              translateZ={-200}
              rotateY={-24}
              scale={0.78}
            />
          </div>

          {/* Flying Celebration Stars */}
          <FlyingIcon
            icon={<Star size={30} fill="#F59E0B" />}
            startX={200}
            startY={1400}
            targetX={220}
            targetY={700}
            delayFrame={755}
            color="#F59E0B"
            glowColor="#F59E0B"
          />
          <FlyingIcon
            icon={<Sparkles size={30} />}
            startX={880}
            startY={1400}
            targetX={860}
            targetY={720}
            delayFrame={765}
            color="#EC4899"
            glowColor="#EC4899"
          />

          {/* Symmetrical Hero Lockup Container */}
          <div
            style={{
              position: "absolute",
              inset: 0,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              padding: "0 60px",
              zIndex: 60,
              transform: `scale(${act5Scale}) translateY(${act5DriftY}px)`,
            }}
          >
            {/* Glowing 3D App Icon */}
            <div
              style={{
                transform: `scale(${act5Entry}) rotate(${Math.sin(frame * 0.02) * 4}deg)`,
                marginBottom: 36,
              }}
            >
              <SaveFixLogo size={120} glow={true} />
            </div>

            {/* Brand Title */}
            <h1
              style={{
                fontSize: 76,
                fontWeight: 900,
                letterSpacing: "-0.04em",
                margin: 0,
                color: "#FFFFFF",
                textShadow: "0 10px 40px rgba(0,0,0,0.8)",
                transform: `translateY(${(1 - act5Entry) * 40}px)`,
              }}
            >
              SAVE
              <span
                style={{
                  background: "linear-gradient(135deg, #6366F1 0%, #A855F7 100%)",
                  WebkitBackgroundClip: "text",
                  WebkitTextFillColor: "transparent",
                }}
              >
                FIX
              </span>
            </h1>

            {/* Subtitle */}
            <p
              style={{
                fontSize: 28,
                fontWeight: 600,
                letterSpacing: "-0.01em",
                color: "#94A3B8",
                marginTop: 12,
                marginBottom: 44,
                textAlign: "center",
                maxWidth: 680,
                lineHeight: 1.35,
                transform: `translateY(${(1 - act5Entry) * 30}px)`,
              }}
            >
              Your Entire Life in Full Harmony.
            </p>

            {/* High-Contrast Metallic CTA Pill with Laser Light Sweep */}
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 16,
                background: "linear-gradient(135deg, #FFFFFF 0%, #E2E8F0 100%)",
                borderRadius: 100,
                padding: "20px 44px",
                boxShadow:
                  "0 20px 60px -10px rgba(99, 102, 241, 0.7), 0 0 32px rgba(255, 255, 255, 0.4)",
                transform: `scale(${act5Entry}) translateY(${(1 - act5Entry) * 20}px)`,
                position: "relative",
                overflow: "hidden",
              }}
            >
              {/* Metallic Light Sweep */}
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  background:
                    "linear-gradient(120deg, transparent 20%, rgba(255,255,255,0.7) 50%, transparent 80%)",
                  transform: `translateX(${((frame * 0.03) % 2) * 200 - 100}%)`,
                  pointerEvents: "none",
                }}
              />

              <div
                style={{
                  width: 32,
                  height: 32,
                  display: "grid",
                  placeItems: "center",
                }}
              >
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none">
                  <path
                    d="M3.6 2.4C3.2 2.8 3 3.4 3 4.2V19.8C3 20.6 3.2 21.2 3.6 21.6L3.7 21.7L13.5 12V11.8L3.7 2.3L3.6 2.4Z"
                    fill="#00E676"
                  />
                  <path
                    d="M16.8 15.3L13.5 12V11.8L16.8 8.5L16.9 8.6L20.8 10.8C21.9 11.4 21.9 12.4 20.8 13.1L16.9 15.2L16.8 15.3Z"
                    fill="#FFD600"
                  />
                  <path
                    d="M13.5 12L3.6 21.7C4 22.1 4.7 22.2 5.5 21.7L16.9 15.3L13.5 12Z"
                    fill="#FF1744"
                  />
                  <path
                    d="M13.5 12L16.9 8.7L5.5 2.3C4.7 1.8 4 1.9 3.6 2.3L13.5 12Z"
                    fill="#00B0FF"
                  />
                </svg>
              </div>

              <div style={{ textAlign: "left" }}>
                <div
                  style={{
                    fontSize: 12,
                    fontWeight: 700,
                    letterSpacing: "0.08em",
                    textTransform: "uppercase",
                    color: "#475569",
                  }}
                >
                  GET IT ON
                </div>
                <div
                  style={{
                    fontSize: 24,
                    fontWeight: 900,
                    letterSpacing: "-0.02em",
                    color: "#0F172A",
                    lineHeight: 1.1,
                  }}
                >
                  Google Play
                </div>
              </div>

              <ArrowRight size={22} color="#0F172A" style={{ marginLeft: 8 }} />
            </div>

            {/* Quality & Trust Badges */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 24,
                marginTop: 36,
                opacity: act5Entry,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 6, color: "#FFFFFF" }}>
                <Star size={16} fill="#F59E0B" color="#F59E0B" />
                <span style={{ fontSize: 16, fontWeight: 700 }}>4.9 Rating</span>
              </div>
              <div style={{ width: 4, height: 4, borderRadius: "50%", background: "#475569" }} />
              <div style={{ display: "flex", alignItems: "center", gap: 6, color: "#94A3B8" }}>
                <Shield size={16} color="#10B981" />
                <span style={{ fontSize: 15, fontWeight: 600 }}>100% Local-First & Private</span>
              </div>
            </div>
          </div>
        </AbsoluteFill>
      )}

      {/* Subtle Cinema Film Grain Overlay */}
      <AbsoluteFill style={{ pointerEvents: "none", mixBlendMode: "overlay", zIndex: 100, overflow: "hidden" }}>
        {Array.from({ length: Math.ceil(height / width) }, (_, tile) => (
          <Img
            key={tile}
            src={GRAIN_TILE}
            style={{ position: "absolute", left: 0, top: tile * width, width, height: width }}
          />
        ))}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
