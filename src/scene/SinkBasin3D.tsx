import { Canvas } from "@react-three/fiber";
import * as THREE from "three";

export interface SinkDishCircle {
  readonly id: string;
  readonly label: string;
  readonly x: number;
  readonly z: number;
  readonly radius: number;
  readonly handleEndX?: number;
  readonly handleHalfW?: number;
}

/**
 * Rectangular stainless-steel sink basin geometry (tech-plan.md §15 & v5/final/04-inventory.png).
 * Units in cm. Inner basin spans x ∈ [-35.6, +35.6], z ∈ [-24.6, +24.6], floor at y = 0, walls to y = 14.5.
 */
export const SINK_BASIN_SPEC = {
  outerW: 76,
  outerD: 54,
  wallT: 2.4,
  wallH: 14.5,
  floorT: 1.6,
  innerHalfW: 35.6,
  innerHalfD: 24.6,
} as const;

/** All 6 Level 1 dishes arranged cleanly on the rectangular basin floor with zero intersections. */
export const SINK_DISH_LAYOUT: readonly SinkDishCircle[] = [
  { id: "plate-1", label: "Cobalt plate 1", x: -23.5, z: -12.2, radius: 7.1 },
  { id: "plate-2", label: "Cobalt plate 2", x: -7.5, z: -12.2, radius: 7.1 },
  { id: "plate-3", label: "Cobalt plate 3", x: 8.5, z: -12.2, radius: 7.1 },
  {
    id: "saucepan",
    label: "Steel saucepan",
    x: -20.5,
    z: 8.5,
    radius: 8.8,
    handleEndX: -2.2,
    handleHalfW: 1.35,
  },
  { id: "bowl", label: "Cream bowl", x: 9.2, z: 9.8, radius: 5.5 },
  { id: "spatula", label: "Mustard spatula", x: 26.8, z: -1.5, radius: 4.4 },
] as const;

function BasinMesh() {
  const { outerW, outerD, wallT, wallH, floorT } = SINK_BASIN_SPEC;
  const innerW = outerW - wallT * 2;
  const innerD = outerD - wallT * 2;
  const lipH = 1.4;
  const lipPad = 2.6;

  return (
    <group>
      {/* Mint kitchen tile backsplash behind the sink */}
      <mesh position={[0, 26, -outerD / 2 - 14]}>
        <planeGeometry args={[170, 80]} />
        <meshStandardMaterial color="#bcece8" roughness={0.85} />
      </mesh>
      {/* Subtle vertical & horizontal tile grout lines */}
      {[-60, -40, -20, 0, 20, 40, 60].map((gx) => (
        <mesh key={`vx-${gx}`} position={[gx, 26, -outerD / 2 - 13.8]}>
          <boxGeometry args={[0.35, 80, 0.1]} />
          <meshStandardMaterial color="#9adbd6" roughness={0.9} />
        </mesh>
      ))}
      {[18, 32, 46].map((gy) => (
        <mesh key={`hy-${gy}`} position={[0, gy, -outerD / 2 - 13.8]}>
          <boxGeometry args={[170, 0.35, 0.1]} />
          <meshStandardMaterial color="#9adbd6" roughness={0.9} />
        </mesh>
      ))}

      {/* Warm light-wood countertop framing all four sides around the basin */}
      {/* Back counter strip */}
      <mesh position={[0, wallH - 0.6, -outerD / 2 - 7.5]} receiveShadow>
        <boxGeometry args={[160, 2.2, 15]} />
        <meshStandardMaterial color="#e9cfa7" roughness={0.62} />
      </mesh>
      {/* Front counter strip */}
      <mesh position={[0, wallH - 0.6, outerD / 2 + 8]} receiveShadow>
        <boxGeometry args={[160, 2.2, 16]} />
        <meshStandardMaterial color="#e9cfa7" roughness={0.62} />
      </mesh>
      {/* Left counter wing */}
      <mesh position={[-outerW / 2 - 22, wallH - 0.6, 0]} receiveShadow>
        <boxGeometry args={[44, 2.2, outerD + 30]} />
        <meshStandardMaterial color="#e9cfa7" roughness={0.62} />
      </mesh>
      {/* Right counter wing */}
      <mesh position={[outerW / 2 + 22, wallH - 0.6, 0]} receiveShadow>
        <boxGeometry args={[44, 2.2, outerD + 30]} />
        <meshStandardMaterial color="#e9cfa7" roughness={0.62} />
      </mesh>

      {/* Rectangular basin floor */}
      <mesh position={[0, -floorT / 2, 0]} receiveShadow>
        <boxGeometry args={[outerW, floorT, outerD]} />
        <meshStandardMaterial color="#c4cfd6" metalness={0.38} roughness={0.38} />
      </mesh>

      {/* 4 basin walls: back, front, left, right */}
      <mesh position={[0, wallH / 2, -(innerD / 2 + wallT / 2)]} receiveShadow castShadow>
        <boxGeometry args={[outerW, wallH, wallT]} />
        <meshStandardMaterial color="#b3c0c9" metalness={0.42} roughness={0.34} />
      </mesh>
      <mesh position={[0, wallH / 2, innerD / 2 + wallT / 2]} receiveShadow castShadow>
        <boxGeometry args={[outerW, wallH, wallT]} />
        <meshStandardMaterial color="#bcc8d0" metalness={0.4} roughness={0.35} />
      </mesh>
      <mesh position={[-(innerW / 2 + wallT / 2), wallH / 2, 0]} receiveShadow castShadow>
        <boxGeometry args={[wallT, wallH, innerD]} />
        <meshStandardMaterial color="#aab7c0" metalness={0.42} roughness={0.34} />
      </mesh>
      <mesh position={[innerW / 2 + wallT / 2, wallH / 2, 0]} receiveShadow castShadow>
        <boxGeometry args={[wallT, wallH, innerD]} />
        <meshStandardMaterial color="#aab7c0" metalness={0.42} roughness={0.34} />
      </mesh>

      {/* Brushed stainless top rim lip around the 4 walls */}
      <mesh position={[0, wallH + lipH / 2 - 0.1, -(outerD / 2 + lipPad / 2 - wallT / 2)]}>
        <boxGeometry args={[outerW + lipPad * 2, lipH, wallT + lipPad]} />
        <meshStandardMaterial color="#dce4ea" metalness={0.55} roughness={0.25} />
      </mesh>
      <mesh position={[0, wallH + lipH / 2 - 0.1, outerD / 2 + lipPad / 2 - wallT / 2]}>
        <boxGeometry args={[outerW + lipPad * 2, lipH, wallT + lipPad]} />
        <meshStandardMaterial color="#dce4ea" metalness={0.55} roughness={0.25} />
      </mesh>
      <mesh position={[-(outerW / 2 + lipPad / 2 - wallT / 2), wallH + lipH / 2 - 0.1, 0]}>
        <boxGeometry args={[wallT + lipPad, lipH, outerD]} />
        <meshStandardMaterial color="#dce4ea" metalness={0.55} roughness={0.25} />
      </mesh>
      <mesh position={[outerW / 2 + lipPad / 2 - wallT / 2, wallH + lipH / 2 - 0.1, 0]}>
        <boxGeometry args={[wallT + lipPad, lipH, outerD]} />
        <meshStandardMaterial color="#dce4ea" metalness={0.55} roughness={0.25} />
      </mesh>

      {/* Center stainless drain on the basin floor */}
      <mesh position={[0, 0.08, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[2.1, 3.2, 24]} />
        <meshStandardMaterial color="#83919c" metalness={0.6} roughness={0.3} />
      </mesh>
      <mesh position={[0, 0.06, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[2.1, 24]} />
        <meshStandardMaterial color="#58646e" roughness={0.6} />
      </mesh>

      {/* Chrome goose-neck faucet centered behind the back rim */}
      <group position={[0, wallH + 0.5, -outerD / 2 - 4.5]}>
        <mesh position={[0, 1.2, 0]} castShadow>
          <cylinderGeometry args={[2.2, 2.7, 2.4, 20]} />
          <meshStandardMaterial color="#d8e0e6" metalness={0.78} roughness={0.18} />
        </mesh>
        <mesh position={[0, 8.2, 0]} castShadow>
          <cylinderGeometry args={[1.35, 1.45, 13.5, 18]} />
          <meshStandardMaterial color="#e4ebf0" metalness={0.82} roughness={0.16} />
        </mesh>
        <mesh position={[0, 14.5, 4.2]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[1.2, 1.3, 8.6, 18]} />
          <meshStandardMaterial color="#e4ebf0" metalness={0.82} roughness={0.16} />
        </mesh>
        <mesh position={[0, 13.2, 8.2]} castShadow>
          <cylinderGeometry args={[1.35, 1.15, 2.8, 18]} />
          <meshStandardMaterial color="#cfd8df" metalness={0.8} roughness={0.2} />
        </mesh>
        {/* Single side lever */}
        <mesh position={[3.2, 5.2, 0]} rotation={[0, 0, -Math.PI / 2]}>
          <cylinderGeometry args={[0.55, 0.7, 4.8, 12]} />
          <meshStandardMaterial color="#d6dfe6" metalness={0.8} roughness={0.18} />
        </mesh>
      </group>
    </group>
  );
}

function SinkCobaltPlate({ x, z }: { x: number; z: number }) {
  return (
    <group position={[x, 0.7, z]}>
      <mesh castShadow receiveShadow>
        <cylinderGeometry args={[7.0, 5.4, 1.2, 28]} />
        <meshStandardMaterial color="#2f66c8" roughness={0.24} metalness={0.08} />
      </mesh>
      <mesh position={[0, 0.56, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[4.8, 6.7, 28]} />
        <meshStandardMaterial color="#4c84e3" roughness={0.2} />
      </mesh>
      <mesh position={[0, 0.52, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[4.75, 28]} />
        <meshStandardMaterial color="#2654aa" roughness={0.28} />
      </mesh>
    </group>
  );
}

function SinkSaucepan({ x, z }: { x: number; z: number }) {
  return (
    <group position={[x, 0, z]}>
      {/* Pot cylinder resting flat on basin floor */}
      <mesh position={[0, 4.8, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[8.7, 8.2, 9.6, 28]} />
        <meshStandardMaterial color="#9aa7b3" metalness={0.68} roughness={0.24} />
      </mesh>
      {/* Inner dark-steel cavity */}
      <mesh position={[0, 5.6, 0]}>
        <cylinderGeometry args={[8.0, 7.6, 8.2, 24]} />
        <meshStandardMaterial color="#687683" metalness={0.55} roughness={0.35} />
      </mesh>
      {/* Rim */}
      <mesh position={[0, 9.5, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[8.6, 0.38, 12, 28]} />
        <meshStandardMaterial color="#dce4eb" metalness={0.75} roughness={0.2} />
      </mesh>
      {/* Handle extending cleanly toward +x inside basin */}
      <mesh position={[13.2, 7.4, 0]} rotation={[0, 0, 0.08]} castShadow>
        <boxGeometry args={[10.2, 1.1, 2.3]} />
        <meshStandardMaterial color="#37444f" roughness={0.48} metalness={0.25} />
      </mesh>
    </group>
  );
}

function SinkCreamBowl({ x, z }: { x: number; z: number }) {
  const points = [
    new THREE.Vector2(3.1, 0),
    new THREE.Vector2(4.6, 1.6),
    new THREE.Vector2(5.45, 5.8),
    new THREE.Vector2(4.95, 5.8),
    new THREE.Vector2(4.1, 1.8),
    new THREE.Vector2(2.7, 0.45),
  ];
  return (
    <group position={[x, 0.1, z]}>
      <mesh castShadow receiveShadow>
        <latheGeometry args={[points, 28]} />
        <meshStandardMaterial color="#f6ead4" roughness={0.26} metalness={0.05} />
      </mesh>
      {/* Warm stoneware rim accent */}
      <mesh position={[0, 5.75, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[5.2, 0.22, 10, 28]} />
        <meshStandardMaterial color="#e6d3b3" roughness={0.3} />
      </mesh>
    </group>
  );
}

function SinkMustardSpatula({ x, z }: { x: number; z: number }) {
  return (
    <group position={[x, 0.85, z]} rotation={[0, -0.14, 0]}>
      {/* Spatula handle */}
      <mesh position={[0, 0, 4.4]} castShadow receiveShadow>
        <boxGeometry args={[1.7, 1.1, 11.2]} />
        <meshStandardMaterial color="#e8a428" roughness={0.34} />
      </mesh>
      {/* Spatula paddle head */}
      <mesh position={[0, -0.1, -4.6]} castShadow receiveShadow>
        <boxGeometry args={[5.2, 0.85, 7.6]} />
        <meshStandardMaterial color="#f5bd41" roughness={0.3} />
      </mesh>
      {/* 3 clean slots on paddle */}
      {[-1.3, 0, 1.3].map((sx) => (
        <mesh key={sx} position={[sx, 0.05, -4.6]}>
          <boxGeometry args={[0.45, 0.95, 4.4]} />
          <meshStandardMaterial color="#c0cdd4" roughness={0.5} />
        </mesh>
      ))}
    </group>
  );
}

export function SinkBasin3D() {
  return (
    <div
      style={{
        position: "relative",
        width: "100%",
        height: "100%",
        minHeight: 190,
        borderRadius: 22,
        overflow: "hidden",
        background: "#c8f0ec",
        boxShadow: "inset 0 -2px 0 rgba(15, 58, 56, 0.1)",
      }}
    >
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ position: [0, 56, 56], fov: 36, near: 1, far: 400 }}
        onCreated={({ camera }) => {
          camera.lookAt(0, 4, 0);
        }}
      >
        <color attach="background" args={["#c8f0ec"]} />
        <ambientLight intensity={0.78} />
        <directionalLight position={[24, 64, 38]} intensity={1.1} castShadow />
        <directionalLight position={[-30, 35, 22]} intensity={0.4} color="#d9f7f4" />

        <BasinMesh />
        <SinkCobaltPlate x={SINK_DISH_LAYOUT[0].x} z={SINK_DISH_LAYOUT[0].z} />
        <SinkCobaltPlate x={SINK_DISH_LAYOUT[1].x} z={SINK_DISH_LAYOUT[1].z} />
        <SinkCobaltPlate x={SINK_DISH_LAYOUT[2].x} z={SINK_DISH_LAYOUT[2].z} />
        <SinkSaucepan x={SINK_DISH_LAYOUT[3].x} z={SINK_DISH_LAYOUT[3].z} />
        <SinkCreamBowl x={SINK_DISH_LAYOUT[4].x} z={SINK_DISH_LAYOUT[4].z} />
        <SinkMustardSpatula x={SINK_DISH_LAYOUT[5].x} z={SINK_DISH_LAYOUT[5].z} />
      </Canvas>

      {/* Clean floating callout pills matching v5/final/04-inventory.png */}
      <span
        style={{
          position: "absolute",
          top: 10,
          left: 10,
          background: "rgba(255,255,255,0.92)",
          color: "#163937",
          fontSize: 11,
          fontWeight: 800,
          padding: "3px 9px",
          borderRadius: 999,
          boxShadow: "0 3px 8px rgba(15,58,56,0.14)",
          pointerEvents: "none",
        }}
      >
        3 matching cobalt plates
      </span>
      <span
        style={{
          position: "absolute",
          top: 10,
          right: 10,
          background: "rgba(255,255,255,0.92)",
          color: "#163937",
          fontSize: 11,
          fontWeight: 800,
          padding: "3px 9px",
          borderRadius: 999,
          boxShadow: "0 3px 8px rgba(15,58,56,0.14)",
          pointerEvents: "none",
        }}
      >
        mustard spatula
      </span>
      <span
        style={{
          position: "absolute",
          bottom: 10,
          left: 10,
          background: "rgba(255,255,255,0.92)",
          color: "#163937",
          fontSize: 11,
          fontWeight: 800,
          padding: "3px 9px",
          borderRadius: 999,
          boxShadow: "0 3px 8px rgba(15,58,56,0.14)",
          pointerEvents: "none",
        }}
      >
        steel saucepan
      </span>
      <span
        style={{
          position: "absolute",
          bottom: 10,
          right: 10,
          background: "rgba(255,255,255,0.92)",
          color: "#163937",
          fontSize: 11,
          fontWeight: 800,
          padding: "3px 9px",
          borderRadius: 999,
          boxShadow: "0 3px 8px rgba(15,58,56,0.14)",
          pointerEvents: "none",
        }}
      >
        cream bowl
      </span>
    </div>
  );
}
