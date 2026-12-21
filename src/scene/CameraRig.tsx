import { useEffect, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import type { CameraPreset } from "../state/useGameState";

const PRESETS: Record<CameraPreset, { pos: [number, number, number]; target: [number, number, number] }> = {
  threeQuarter: { pos: [66, 68, 92], target: [0, 22, 8] },
  top: { pos: [0, 118, 22], target: [0, 18, 12] },
  side: { pos: [108, 34, 14], target: [0, 24, 6] },
};

interface CameraRigProps {
  preset: CameraPreset;
  trigger: number;
  orbitEnabled: boolean;
}

export function CameraRig({ preset, trigger, orbitEnabled }: CameraRigProps) {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { camera } = useThree();
  const lerpingRef = useRef(false);
  const goalPos = useRef(new THREE.Vector3(...PRESETS.threeQuarter.pos));
  const goalTarget = useRef(new THREE.Vector3(...PRESETS.threeQuarter.target));

  useEffect(() => {
    const p = PRESETS[preset];
    goalPos.current.set(...p.pos);
    goalTarget.current.set(...p.target);
    lerpingRef.current = true;
  }, [preset, trigger]);

  useFrame((_, dt) => {
    if (!lerpingRef.current || !controlsRef.current) return;
    const k = 1 - Math.exp(-Math.min(dt, 0.05) * 8);
    camera.position.lerp(goalPos.current, k);
    controlsRef.current.target.lerp(goalTarget.current, k);
    controlsRef.current.update();
    if (
      camera.position.distanceTo(goalPos.current) < 0.35 &&
      controlsRef.current.target.distanceTo(goalTarget.current) < 0.35
    ) {
      lerpingRef.current = false;
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      enabled={orbitEnabled}
      enableDamping
      dampingFactor={0.08}
      minDistance={48}
      maxDistance={175}
      maxPolarAngle={Math.PI * 0.48}
      minPolarAngle={0.08}
      target={[0, 22, 8]}
      onStart={() => {
        lerpingRef.current = false;
      }}
    />
  );
}
