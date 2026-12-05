import React, { useMemo } from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { seededRange, WEDDING_SEED } from "../lib/seededRandom";
import { GOLD_GRADIENT } from "../styles";

export interface ParticleFieldProps {
  readonly count?: number;
  readonly seed?: number;
  readonly opacity?: number;
}

interface Particle {
  readonly x: number;
  readonly y: number;
  readonly size: number;
  readonly phase: number;
  readonly drift: number;
  readonly alpha: number;
}

/**
 * Static seeded positions, slow sine drift. Positions never change per frame, so the
 * field is deterministic and cheap; only the transform updates.
 */
export const ParticleField: React.FC<ParticleFieldProps> = ({
  count = 14,
  seed = WEDDING_SEED,
  opacity = 0.35,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const time = frame / fps;

  const particles = useMemo<Particle[]>(
    () =>
      Array.from({ length: count }, (_, index) => ({
        x: seededRange(seed + index * 131, 4, 96),
        y: seededRange(seed + index * 137, 8, 92),
        size: seededRange(seed + index * 139, 2, 6),
        phase: seededRange(seed + index * 149, 0, Math.PI * 2),
        drift: seededRange(seed + index * 151, 6, 18),
        alpha: seededRange(seed + index * 157, 0.4, 1),
      })),
    [count, seed],
  );

  return (
    <div
      aria-hidden="true"
      style={{
        position: "absolute",
        inset: 0,
        overflow: "hidden",
        pointerEvents: "none",
      }}
    >
      {particles.map((particle, index) => {
        const sway =
          Math.sin(time * Math.PI * 2 * 0.08 + particle.phase) * particle.drift;
        return (
          <span
            key={index}
            style={{
              position: "absolute",
              insetInlineStart: `${particle.x}%`,
              top: `${particle.y}%`,
              width: particle.size,
              height: particle.size,
              borderRadius: "50%",
              background: GOLD_GRADIENT,
              opacity: opacity * particle.alpha,
              transform: `translateY(${sway}px)`,
            }}
          />
        );
      })}
    </div>
  );
};
