import { useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { KitchenSet } from "./startKitchen/KitchenSet.tsx";
import { PALETTE } from "./startKitchen/palette.ts";

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

const LOOK = new THREE.Vector3(-0.05, 1.22, -1.55);

function LobbyCamera() {
  const { camera, size } = useThree();
  const reduced = useRef(prefersReducedMotion());
  const base = useRef(new THREE.Vector3());

  useFrame((state) => {
    const aspect = size.width / Math.max(1, size.height);
    const portrait = aspect < 0.75;
    // ~35° down, three-quarter, pulled back on narrow portrait phones.
    const dist = portrait ? 3.55 : 3.25;
    const height = portrait ? 2.72 : 2.58;
    const t = reduced.current ? 0 : state.clock.elapsedTime;
    const driftX = Math.sin(t * 0.18) * 0.05;
    const driftY = Math.sin(t * 0.13) * 0.025;
    base.current.set(1.28 + driftX, height + driftY, dist);
    camera.position.copy(base.current);
    camera.lookAt(LOOK);
    if ("fov" in camera) {
      const pc = camera as THREE.PerspectiveCamera;
      const fov = portrait ? 48 : 40;
      if (Math.abs(pc.fov - fov) > 0.05) {
        pc.fov = fov;
        pc.updateProjectionMatrix();
      }
    }
  });
  return null;
}

function LobbyLights() {
  return (
    <>
      <hemisphereLight args={["#fff4dc", "#8aa37a", 0.85]} />
      <ambientLight intensity={0.28} />
      {/* Warm key from the window */}
      <directionalLight position={[2.4, 2.6, -1.2]} intensity={1.05} color="#FFE7B0" />
      <directionalLight position={[-1.6, 2.2, 2.4]} intensity={0.28} color="#fff6e8" />
    </>
  );
}

export function StartKitchenScene() {
  return (
    <div
      data-start-kitchen="true"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 0,
        touchAction: "none",
        background: PALETTE.wall,
      }}
    >
      <Canvas
        frameloop="always"
        dpr={[1, 1.5]}
        camera={{ fov: 48, near: 0.1, far: 24, position: [1.55, 2.72, 3.55] }}
        gl={{ antialias: true, powerPreference: "default", alpha: false }}
        shadows={false}
      >
        <color attach="background" args={[PALETTE.wall]} />
        <LobbyLights />
        <LobbyCamera />
        <KitchenSet />
      </Canvas>
    </div>
  );
}
