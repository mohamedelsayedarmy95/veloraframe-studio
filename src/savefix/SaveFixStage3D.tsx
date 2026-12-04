import React, { useMemo } from "react";
import { ThreeCanvas } from "@remotion/three";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import * as THREE from "three";

export interface SaveFixStage3DProps {
  primaryColor?: string;
  secondaryColor?: string;
  accentColor?: string;
  intensity?: number;
  bpm?: number;
  seed?: number;
  showCore?: boolean;
}

function seededRand(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

const StageContent: React.FC<SaveFixStage3DProps> = ({
  primaryColor = "#F59E0B",
  secondaryColor = "#38BDF8",
  accentColor = "#2EE6A6",
  intensity = 1,
  bpm = 124,
  seed = 707,
  showCore = true,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  // Musical beat pulse (pure function of frame & fps)
  const beatPhase = ((t * bpm) / 60) % 1;
  const beatPulse = Math.exp(-beatPhase * 4.5);

  const { positions, colors, ringRotA, ringRotB } = useMemo(() => {
    const count = 2400;
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const c1 = new THREE.Color(primaryColor);
    const c2 = new THREE.Color(secondaryColor);
    const c3 = new THREE.Color(accentColor);

    for (let i = 0; i < count; i++) {
      const r = 2.2 + seededRand(seed + i * 3) * 5.8;
      const theta = seededRand(seed + i * 5) * Math.PI * 2;
      const phi = (seededRand(seed + i * 7) - 0.5) * Math.PI * 0.85;
      pos[i * 3] = Math.cos(theta) * Math.cos(phi) * r;
      pos[i * 3 + 1] = Math.sin(phi) * r * 0.65;
      pos[i * 3 + 2] = Math.sin(theta) * Math.cos(phi) * r - 1.5;

      const pick = seededRand(seed + i * 11);
      const chosen = pick < 0.45 ? c1 : pick < 0.8 ? c2 : c3;
      col[i * 3] = chosen.r;
      col[i * 3 + 1] = chosen.g;
      col[i * 3 + 2] = chosen.b;
    }

    return {
      positions: pos,
      colors: col,
      ringRotA: 0.42,
      ringRotB: -0.34,
    };
  }, [primaryColor, secondaryColor, accentColor, seed]);

  const camX = Math.sin(t * 0.6) * 0.28;
  const camY = Math.cos(t * 0.45) * 0.16;
  const morphSpin = t * 0.55;
  const coreScale = showCore ? (0.85 + beatPulse * 0.08) * interpolate(Math.min(t, 0.6), [0, 0.6], [0.6, 1]) : 0;

  return (
    <group position={[-camX, -camY, 0]}>
      <ambientLight intensity={0.85} color="#F8FAFC" />
      <directionalLight position={[5, 6, 5]} intensity={2.4 * intensity} color="#FFFFFF" />
      <directionalLight position={[-5, 4, 4]} intensity={1.8 * intensity} color="#E0F2FE" />
      <pointLight position={[-4, 2.5, 3]} intensity={(3.6 + beatPulse * 1.4) * intensity} distance={20} color={primaryColor} />
      <pointLight position={[4, -2.5, 2.5]} intensity={3.2 * intensity} distance={18} color={secondaryColor} />

      {/* Gyroscopic Liquid-Chrome / Emissive Rings */}
      <group position={[0, 0, -1.6]} rotation={[ringRotA + Math.sin(t * 0.4) * 0.08, t * 0.25, -0.2]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[2.8, 0.016, 16, 128]} />
          <meshStandardMaterial
            color={primaryColor}
            emissive={primaryColor}
            emissiveIntensity={1.1 + beatPulse * 0.5}
            metalness={0.9}
            roughness={0.08}
            transparent
            opacity={0.78}
          />
        </mesh>
        <mesh rotation={[Math.PI / 2 + ringRotB, 0.4, -t * 0.32]}>
          <torusGeometry args={[3.45, 0.012, 16, 128]} />
          <meshStandardMaterial
            color={secondaryColor}
            emissive={secondaryColor}
            emissiveIntensity={0.95}
            metalness={0.9}
            roughness={0.1}
            transparent
            opacity={0.55}
          />
        </mesh>
      </group>

      {/* Iridescent Liquid-Chrome Core (IronLink Benchmark Aesthetic) */}
      {showCore && (
        <group position={[0, 0.15, -2.3]} scale={[coreScale, coreScale, coreScale]} rotation={[morphSpin * 0.6, morphSpin, 0.2]}>
          <mesh>
            <torusKnotGeometry args={[0.92, 0.24, 160, 32]} />
            <meshPhysicalMaterial
              color="#CBD5E1"
              emissive={primaryColor}
              emissiveIntensity={0.28 + beatPulse * 0.18}
              metalness={0.62}
              roughness={0.14}
              clearcoat={1}
              clearcoatRoughness={0.04}
              iridescence={0.85}
              iridescenceIOR={1.55}
            />
          </mesh>
          <mesh>
            <icosahedronGeometry args={[0.45, 2]} />
            <meshPhysicalMaterial
              color={accentColor}
              emissive={primaryColor}
              emissiveIntensity={0.7 + beatPulse * 0.6}
              metalness={0.2}
              roughness={0.08}
              transmission={0.75}
              ior={1.45}
            />
          </mesh>
        </group>
      )}

      {/* Particle Starfield */}
      <points rotation={[0, t * 0.08, 0]}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[positions, 3]} />
          <bufferAttribute attach="attributes-color" args={[colors, 3]} />
        </bufferGeometry>
        <pointsMaterial size={0.042} vertexColors transparent opacity={0.82 * intensity} sizeAttenuation />
      </points>
    </group>
  );
};

export const SaveFixStage3D: React.FC<SaveFixStage3DProps> = (props) => {
  const { width, height } = useVideoConfig();
  return (
    <ThreeCanvas
      width={width}
      height={height}
      style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
      camera={{ position: [0, 0, 6.2], fov: 42 }}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
    >
      <StageContent {...props} />
    </ThreeCanvas>
  );
};
