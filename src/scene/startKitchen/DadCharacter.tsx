import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { PALETTE } from "./palette.ts";
import { RBox, Toon } from "./ToonBits.tsx";

const HEAD_R = 0.255;
const HEAD_W = HEAD_R * 2;
const FRAME_T = HEAD_W * 0.02;
const LENS_W = HEAD_W * 0.28;
const LENS_H = HEAD_W * 0.17;

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function Capsule({
  radius,
  length,
  color,
  position,
  rotation,
}: {
  radius: number;
  length: number;
  color: string;
  position?: [number, number, number];
  rotation?: [number, number, number];
}) {
  return (
    <mesh position={position} rotation={rotation}>
      <capsuleGeometry args={[radius, length, 4, 10]} />
      <Toon color={color} />
    </mesh>
  );
}

/**
 * Procedural Dad: ~3.5 heads tall, completely bald, thin rectangular glasses,
 * mustard polo with collar and 3-button placket, untucked over the belly,
 * plain blue jeans, brown boots.
 * Hands stay on hips; idle is a 3s breath, head bob, blinks, and a periodic "hmm" tilt.
 */
export function DadCharacter({
  position = [0, 0, 0],
  rotationY = 0.52,
}: {
  position?: [number, number, number];
  rotationY?: number;
}) {
  const root = useRef<THREE.Group>(null);
  const torso = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const leftEye = useRef<THREE.Mesh>(null);
  const rightEye = useRef<THREE.Mesh>(null);
  const reduced = useMemo(() => prefersReducedMotion(), []);
  const blinkAt = useRef(3.2);
  const hmmAt = useRef(6.4);
  const hmmT = useRef(-1);

  useFrame((state) => {
    if (reduced) return;
    const t = state.clock.elapsedTime;
    const breath = 1 + 0.02 * (0.5 + 0.5 * Math.sin((t / 3) * Math.PI * 2));
    if (torso.current) torso.current.scale.y = breath;

    if (head.current) {
      const bob = THREE.MathUtils.degToRad(3) * Math.sin(t * 1.15);
      let tilt = 0;
      if (hmmT.current < 0 && t >= hmmAt.current) hmmT.current = 0;
      if (hmmT.current >= 0) {
        const u = Math.min(1, (t - hmmAt.current) / 0.6);
        tilt = Math.sin(u * Math.PI) * THREE.MathUtils.degToRad(11);
        if (u >= 1) {
          hmmT.current = -1;
          hmmAt.current = t + 6 + ((t * 13) % 2);
        }
      }
      head.current.rotation.z = bob * 0.35 + tilt;
      head.current.rotation.x = 0.18 + bob;
      head.current.rotation.y = -0.28 - tilt * 0.35;
    }

    const blinking = t >= blinkAt.current && t < blinkAt.current + 0.12;
    const eyeScale = blinking ? 0.12 : 1;
    if (leftEye.current) leftEye.current.scale.y = eyeScale;
    if (rightEye.current) rightEye.current.scale.y = eyeScale;
    if (t >= blinkAt.current + 0.12) {
      blinkAt.current = t + 3 + ((t * 7) % 2);
    }

    if (root.current) {
      root.current.position.y = position[1] + Math.sin(t * 1.15) * 0.008;
    }
  });

  return (
    <group ref={root} position={position} rotation={[0.08, rotationY, 0]}>
      {/* Contact blob */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0.02]}>
        <circleGeometry args={[0.34, 18]} />
        <meshBasicMaterial color="#3a4a36" transparent opacity={0.22} depthWrite={false} />
      </mesh>

      {/* Boots */}
      <RBox size={[0.2, 0.16, 0.3]} color={PALETTE.boot} position={[-0.13, 0.09, 0.04]} />
      <RBox size={[0.2, 0.16, 0.3]} color={PALETTE.boot} position={[0.13, 0.09, 0.04]} />
      <RBox size={[0.21, 0.05, 0.31]} color={PALETTE.bootSole} position={[-0.13, 0.025, 0.04]} radius={0.02} />
      <RBox size={[0.21, 0.05, 0.31]} color={PALETTE.bootSole} position={[0.13, 0.025, 0.04]} radius={0.02} />

      {/* Plain jeans with darker seams */}
      <RBox size={[0.38, 0.16, 0.26]} color={PALETTE.denim} position={[0, 0.62, 0.01]} radius={0.04} />
      <Capsule radius={0.09} length={0.38} color={PALETTE.denim} position={[-0.12, 0.42, 0]} />
      <Capsule radius={0.09} length={0.38} color={PALETTE.denim} position={[0.12, 0.42, 0]} />
      <mesh position={[-0.12, 0.42, 0.085]}>
        <boxGeometry args={[0.012, 0.5, 0.012]} />
        <Toon color={PALETTE.denimSeam} />
      </mesh>
      <mesh position={[0.12, 0.42, 0.085]}>
        <boxGeometry args={[0.012, 0.5, 0.012]} />
        <Toon color={PALETTE.denimSeam} />
      </mesh>

      <group ref={torso} position={[0, 0.78, 0]}>
        {/* Mustard polo, untucked over the belly */}
        <mesh position={[0, 0.08, 0.02]} scale={[1.05, 1, 0.92]}>
          <capsuleGeometry args={[0.22, 0.28, 5, 12]} />
          <Toon color={PALETTE.mustard} />
        </mesh>
        <mesh position={[0, -0.04, 0.1]} scale={[1.08, 0.95, 1.15]}>
          <sphereGeometry args={[0.2, 14, 12]} />
          <Toon color={PALETTE.mustard} />
        </mesh>
        <RBox size={[0.44, 0.18, 0.32]} color={PALETTE.mustard} position={[0, -0.18, 0.04]} radius={0.05} />
        {/* Polo collar */}
        <RBox size={[0.12, 0.08, 0.09]} color="#F0C44A" position={[-0.08, 0.3, 0.1]} rotation={[0.4, 0.15, 0.4]} radius={0.015} />
        <RBox size={[0.12, 0.08, 0.09]} color="#F0C44A" position={[0.08, 0.3, 0.1]} rotation={[0.4, -0.15, -0.4]} radius={0.015} />
        {/* 3-button placket */}
        <RBox size={[0.05, 0.18, 0.025]} color="#D9A22E" position={[0, 0.16, 0.22]} radius={0.008} />
        <mesh position={[0, 0.22, 0.236]}>
          <sphereGeometry args={[0.016, 8, 8]} />
          <Toon color="#C49220" />
        </mesh>
        <mesh position={[0, 0.16, 0.236]}>
          <sphereGeometry args={[0.016, 8, 8]} />
          <Toon color="#C49220" />
        </mesh>
        <mesh position={[0, 0.1, 0.236]}>
          <sphereGeometry args={[0.016, 8, 8]} />
          <Toon color="#C49220" />
        </mesh>

        {/* Short sleeves + hands on hips */}
        <group position={[-0.24, 0.14, 0.02]} rotation={[0.1, 0, 0.85]}>
          <Capsule radius={0.058} length={0.12} color={PALETTE.mustard} />
        </group>
        <group position={[0.24, 0.14, 0.02]} rotation={[0.1, 0, -0.85]}>
          <Capsule radius={0.058} length={0.12} color={PALETTE.mustard} />
        </group>
        <group position={[-0.3, -0.02, 0.06]} rotation={[0.55, 0.15, 0.15]}>
          <Capsule radius={0.046} length={0.14} color={PALETTE.skin} />
        </group>
        <group position={[0.3, -0.02, 0.06]} rotation={[0.55, -0.15, -0.15]}>
          <Capsule radius={0.046} length={0.14} color={PALETTE.skin} />
        </group>
        <mesh position={[-0.2, -0.16, 0.12]}>
          <sphereGeometry args={[0.058, 10, 8]} />
          <Toon color={PALETTE.skin} />
        </mesh>
        <mesh position={[0.2, -0.16, 0.12]}>
          <sphereGeometry args={[0.058, 10, 8]} />
          <Toon color={PALETTE.skin} />
        </mesh>
      </group>

      {/* Head */}
      <group ref={head} position={[0, 1.28, 0.02]}>
        <mesh scale={[1, 0.95, 1]}>
          <sphereGeometry args={[HEAD_R, 22, 16]} />
          <Toon color={PALETTE.skin} />
        </mesh>
        <mesh position={[-HEAD_R * 0.92, -0.02, 0]} scale={[0.55, 0.7, 0.45]}>
          <sphereGeometry args={[0.07, 8, 8]} />
          <Toon color={PALETTE.ear} />
        </mesh>
        <mesh position={[HEAD_R * 0.92, -0.02, 0]} scale={[0.55, 0.7, 0.45]}>
          <sphereGeometry args={[0.07, 8, 8]} />
          <Toon color={PALETTE.ear} />
        </mesh>

        {/* Eyes */}
        <mesh ref={leftEye} position={[-0.07, 0.02, 0.22]}>
          <sphereGeometry args={[0.028, 8, 8]} />
          <meshBasicMaterial color={PALETTE.glasses} />
        </mesh>
        <mesh ref={rightEye} position={[0.07, 0.02, 0.22]}>
          <sphereGeometry args={[0.028, 8, 8]} />
          <meshBasicMaterial color={PALETTE.glasses} />
        </mesh>
        {/* Brows */}
        <mesh position={[-0.075, 0.08, 0.215]} rotation={[0, 0, 0.15]}>
          <capsuleGeometry args={[0.012, 0.05, 3, 6]} />
          <Toon color={PALETTE.brow} />
        </mesh>
        <mesh position={[0.075, 0.08, 0.215]} rotation={[0, 0, -0.15]}>
          <capsuleGeometry args={[0.012, 0.05, 3, 6]} />
          <Toon color={PALETTE.brow} />
        </mesh>
        {/* Smile */}
        <mesh position={[0, -0.07, 0.21]} rotation={[0.2, 0, Math.PI]}>
          <torusGeometry args={[0.055, 0.01, 6, 12, Math.PI]} />
          <Toon color="#C47A62" />
        </mesh>

        {/* Lens boxes ~0.28 x 0.17 of head width; frames ~0.02 of head width */}
        {([-LENS_W * 0.58, LENS_W * 0.58] as const).map((x) => (
          <group key={x} position={[x, 0.02, 0.236]}>
            <mesh position={[0, LENS_H / 2 - FRAME_T / 2, 0]}>
              <boxGeometry args={[LENS_W, FRAME_T, FRAME_T]} />
              <Toon color={PALETTE.glasses} />
            </mesh>
            <mesh position={[0, -LENS_H / 2 + FRAME_T / 2, 0]}>
              <boxGeometry args={[LENS_W, FRAME_T, FRAME_T]} />
              <Toon color={PALETTE.glasses} />
            </mesh>
            <mesh position={[-LENS_W / 2 + FRAME_T / 2, 0, 0]}>
              <boxGeometry args={[FRAME_T, LENS_H, FRAME_T]} />
              <Toon color={PALETTE.glasses} />
            </mesh>
            <mesh position={[LENS_W / 2 - FRAME_T / 2, 0, 0]}>
              <boxGeometry args={[FRAME_T, LENS_H, FRAME_T]} />
              <Toon color={PALETTE.glasses} />
            </mesh>
            <mesh>
              <boxGeometry args={[LENS_W - FRAME_T * 2, LENS_H - FRAME_T * 2, FRAME_T * 0.4]} />
              <meshStandardMaterial color="#d7eef2" transparent opacity={0.18} roughness={0.15} metalness={0.08} />
            </mesh>
          </group>
        ))}
        <mesh position={[0, 0.02, 0.236]}>
          <boxGeometry args={[HEAD_W * 0.08, FRAME_T, FRAME_T]} />
          <Toon color={PALETTE.glasses} />
        </mesh>
        <mesh position={[-HEAD_W * 0.32, 0.02, 0.12]} rotation={[0, 0.45, 0]}>
          <boxGeometry args={[HEAD_W * 0.24, FRAME_T, FRAME_T]} />
          <Toon color={PALETTE.glasses} />
        </mesh>
        <mesh position={[HEAD_W * 0.32, 0.02, 0.12]} rotation={[0, -0.45, 0]}>
          <boxGeometry args={[HEAD_W * 0.24, FRAME_T, FRAME_T]} />
          <Toon color={PALETTE.glasses} />
        </mesh>
      </group>
    </group>
  );
}
