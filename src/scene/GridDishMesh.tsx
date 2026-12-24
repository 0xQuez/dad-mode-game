import { useMemo, useRef } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import type { DishItem, FootprintDef } from "../engine/grid/index.ts";
import { UNIT_CM, footprintBoundsCm } from "./gridCoords.ts";

export type GhostKind = "valid" | "nest" | "crevice" | "invalid";

export interface GridDishMeshProps {
  item: DishItem;
  footprint: FootprintDef;
  position: [number, number, number];
  ghost?: GhostKind;
  wobble?: boolean;
  translucentHost?: boolean;
  onClick?: () => void;
  onPointerDown?: (e: ThreeEvent<PointerEvent>) => void;
}

/**
 * High-contrast ghost palette aligned with Virgil's v6 palette:
 * - valid: warm cream-white (#FFF8E3) with saturated mustard (#F2B33D) outline/emissive so it pops off the green (#52d669) grid
 * - invalid: tomato-coral (#EA5B45) with deep tomato (#B83C2B) outline
 */
export const GHOST_STYLE: Record<
  GhostKind,
  {
    readonly meshFill: string;
    readonly meshEmissive: string;
    readonly padFill: string;
    readonly padOutline: string;
  }
> = {
  valid: {
    meshFill: "#FFF8E3",
    meshEmissive: "#F2B33D",
    padFill: "#FFFDF5",
    padOutline: "#F2B33D",
  },
  nest: {
    meshFill: "#F7F0FF",
    meshEmissive: "#8B5CF6",
    padFill: "#FAF5FF",
    padOutline: "#8B5CF6",
  },
  crevice: {
    meshFill: "#FFF9E0",
    meshEmissive: "#F2B33D",
    padFill: "#FFFDF2",
    padOutline: "#D97706",
  },
  invalid: {
    meshFill: "#EA5B45",
    meshEmissive: "#B83C2B",
    padFill: "#FFE4DF",
    padOutline: "#EA5B45",
  },
};

function variantRimColor(variantId: string): string {
  switch (variantId) {
    case "cobalt":
      return "#2b62d9";
    case "mustard":
      return "#f5b731";
    case "cream":
      return "#f8ecd4";
    case "steel":
      return "#c8d4df";
    case "cast-iron":
      return "#39424b";
    default:
      return "#389890";
  }
}

export function GridDishMesh({
  item,
  footprint,
  position,
  ghost,
  wobble,
  translucentHost,
  onClick,
  onPointerDown,
}: GridDishMeshProps) {
  const groupRef = useRef<THREE.Group>(null);
  const wobbleStartRef = useRef<number | null>(null);

  useFrame((state) => {
    const g = groupRef.current;
    if (!g) return;
    if (wobble) {
      if (wobbleStartRef.current === null) wobbleStartRef.current = state.clock.elapsedTime;
      const t = state.clock.elapsedTime - wobbleStartRef.current;
      const decay = Math.max(0, 1 - t * 2.4);
      g.rotation.z = Math.sin(t * 48) * 0.12 * decay;
      g.position.x = position[0] + Math.sin(t * 48) * 0.8 * decay;
    } else if (ghost) {
      wobbleStartRef.current = null;
      g.rotation.z = 0;
      g.position.x = position[0];
      const pulse = 1 + Math.sin(state.clock.elapsedTime * 5.2) * 0.022;
      g.scale.set(pulse, 1, pulse);
    } else {
      wobbleStartRef.current = null;
      g.rotation.z = 0;
      g.position.x = position[0];
      g.scale.set(1, 1, 1);
    }
  });

  const bounds = useMemo(() => footprintBoundsCm(footprint), [footprint]);

  const ghostMat = useMemo(() => {
    if (!ghost) return null;
    const st = GHOST_STYLE[ghost];
    return new THREE.MeshStandardMaterial({
      color: st.meshFill,
      emissive: st.meshEmissive,
      emissiveIntensity: ghost === "invalid" ? 0.25 : 0.22,
      transparent: true,
      opacity: ghost === "invalid" ? 0.74 : 0.86,
      roughness: 0.35,
      metalness: 0.04,
      depthWrite: false,
    });
  }, [ghost]);

  const body = useMemo(() => {
    const arch = item.archetype;
    const orient = footprint.orientationId;
    const rimColor = variantRimColor(item.variantId);

    // 1. Saucepan (upsideDown_S / N / E / W) — centered at (0,0), radius 9.3cm, height 9.3cm
    if (arch === "saucepan") {
      const dir = orient.split("_")[1] ?? "S";
      const rotY =
        dir === "S" ? 0 :
        dir === "E" ? Math.PI / 2 :
        dir === "N" ? Math.PI :
        -Math.PI / 2;

      const potOpacity = ghost ? 0.5 : translucentHost ? 0.36 : 1;
      const isTransparent = potOpacity < 1;

      return (
        <group rotation={[0, rotY, 0]}>
          {/* Upside-down pot cylinder (slightly narrower than 20cm so zero clipping) */}
          <mesh position={[0, 4.65, 0]} castShadow={!ghost} receiveShadow>
            <cylinderGeometry args={[9.0, 9.1, 9.3, 32]} />
            {ghostMat ? (
              <primitive object={ghostMat} attach="material" />
            ) : (
              <meshStandardMaterial
                color="#cfd9e3"
                metalness={0.55}
                roughness={0.28}
                transparent={isTransparent}
                opacity={potOpacity}
                depthWrite={!isTransparent}
              />
            )}
          </mesh>
          {/* Bright top rim highlight on inverted base */}
          <mesh position={[0, 9.32, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[8.4, 9.15, 32]} />
            {ghostMat ? (
              <primitive object={ghostMat} attach="material" />
            ) : (
              <meshStandardMaterial
                color="#eef4f8"
                metalness={0.4}
                roughness={0.2}
                transparent={isTransparent}
                opacity={potOpacity}
              />
            )}
          </mesh>
          {/* Collar + elevated handle (y = 6.8..8.8 cm clears 5.2 cm prongs!) */}
          <mesh position={[0, 7.8, 10.1]} castShadow={!ghost}>
            <boxGeometry args={[2.2, 1.5, 1.8]} />
            {ghostMat ? (
              <primitive object={ghostMat} attach="material" />
            ) : (
              <meshStandardMaterial color="#b0becb" metalness={0.5} roughness={0.35} />
            )}
          </mesh>
          <mesh position={[0, 7.8, 15.8]} castShadow={!ghost}>
            <boxGeometry args={[2.4, 1.7, 10.2]} />
            {ghostMat ? (
              <primitive object={ghostMat} attach="material" />
            ) : (
              <meshStandardMaterial color="#4c382f" roughness={0.62} metalness={0.05} />
            )}
          </mesh>
        </group>
      );
    }

    // 2. Bowl (upsideDown) — centered at (0,0), fits cleanly in 3x3 pot cavity
    if (arch === "bowl") {
      return (
        <group>
          <mesh position={[0, 2.5, 0]} castShadow={!ghost} receiveShadow>
            <cylinderGeometry args={[3.8, 5.5, 5.0, 28]} />
            {ghostMat ? (
              <primitive object={ghostMat} attach="material" />
            ) : (
              <meshStandardMaterial color="#f8ebd1" roughness={0.32} metalness={0.04} />
            )}
          </mesh>
          {/* Subtle base foot ring on upside-down top */}
          <mesh position={[0, 5.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[2.7, 3.6, 28]} />
            {ghostMat ? (
              <primitive object={ghostMat} attach="material" />
            ) : (
              <meshStandardMaterial color="#ead5b0" roughness={0.45} />
            )}
          </mesh>
        </group>
      );
    }

    // 3. Small Plate or Dinner Plate (upright_EW or upright_NS) — §15: 10 deg lean, centered in prong lane
    if (arch === "smallPlate" || arch === "dinnerPlate") {
      const isDinner = arch === "dinnerPlate";
      const radius = isDinner ? 9.6 : 7.0;
      const thickness = 0.85;
      const isNS = orient.endsWith("NS");
      const leanRad = THREE.MathUtils.degToRad(10);
      return (
        <group
          position={[bounds.centerX, radius * Math.cos(leanRad) + 0.35, bounds.centerZ]}
          rotation={[0, isNS ? Math.PI / 2 : 0, 0]}
        >
          <group rotation={[leanRad, 0, 0]}>
          {/* Main ceramic disc */}
          <mesh rotation={[Math.PI / 2, 0, 0]} castShadow={!ghost} receiveShadow>
            <cylinderGeometry args={[radius, radius, thickness, 32]} />
            {ghostMat ? (
              <primitive object={ghostMat} attach="material" />
            ) : (
              <meshStandardMaterial color="#fcfaf4" roughness={0.22} metalness={0.03} />
            )}
          </mesh>
          {/* Vibrant cobalt rim ring on both faces */}
          {!ghostMat && (
            <>
              <mesh position={[0, 0, thickness / 2 + 0.04]}>
                <ringGeometry args={[radius - 1.05, radius - 0.12, 32]} />
                <meshStandardMaterial color={rimColor} roughness={0.28} />
              </mesh>
              <mesh position={[0, 0, -thickness / 2 - 0.04]} rotation={[0, Math.PI, 0]}>
                <ringGeometry args={[radius - 1.05, radius - 0.12, 32]} />
                <meshStandardMaterial color={rimColor} roughness={0.28} />
              </mesh>
              {/* Cobalt outer edge band */}
              <mesh rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[radius + 0.04, radius + 0.04, thickness * 0.55, 32, 1, true]} />
                <meshStandardMaterial color={rimColor} roughness={0.3} />
              </mesh>
            </>
          )}
          </group>
        </group>
      );
    }

    // 4. Utensil / Mustard Spatula (flatCrevice_NS or flatCrevice_EW)
    if (arch === "utensil") {
      const isEW = orient.endsWith("EW");
      return (
        <group
          position={[bounds.centerX, 0.75, bounds.centerZ]}
          rotation={[0, isEW ? Math.PI / 2 : 0, 0]}
        >
          {/* Mustard spatula blade */}
          <mesh position={[0, 0, -3.2]} castShadow={!ghost} receiveShadow>
            <boxGeometry args={[3.1, 0.45, 4.4]} />
            {ghostMat ? (
              <primitive object={ghostMat} attach="material" />
            ) : (
              <meshStandardMaterial color="#f5b731" roughness={0.36} metalness={0.04} />
            )}
          </mesh>
          {/* Neck */}
          <mesh position={[0, 0.05, -0.3]} castShadow={!ghost}>
            <boxGeometry args={[0.95, 0.5, 1.8]} />
            {ghostMat ? (
              <primitive object={ghostMat} attach="material" />
            ) : (
              <meshStandardMaterial color="#6e564a" roughness={0.5} />
            )}
          </mesh>
          {/* Handle */}
          <mesh position={[0, 0.1, 3.0]} castShadow={!ghost}>
            <boxGeometry args={[1.25, 0.85, 5.2]} />
            {ghostMat ? (
              <primitive object={ghostMat} attach="material" />
            ) : (
              <meshStandardMaterial color="#453229" roughness={0.62} />
            )}
          </mesh>
        </group>
      );
    }

    // Fallback clean stylized box/cylinder for Level 2–5 archetypes
    const h = Math.max(...footprint.cells.map((c) => c.yMaxCm));
    return (
      <mesh position={[bounds.centerX, h / 2, bounds.centerZ]} castShadow={!ghost}>
        <boxGeometry args={[Math.max(2, bounds.widthCm - 0.8), h, Math.max(2, bounds.depthCm - 0.8)]} />
        {ghostMat ? (
          <primitive object={ghostMat} attach="material" />
        ) : (
          <meshStandardMaterial color={rimColor} roughness={0.38} />
        )}
      </mesh>
    );
  }, [item.archetype, item.variantId, footprint, bounds, ghost, ghostMat, translucentHost]);

  return (
    <group
      ref={groupRef}
      position={position}
      onPointerDown={(e) => {
        if (onPointerDown && !ghost) {
          e.stopPropagation();
          onPointerDown(e);
        }
      }}
      onClick={(e) => {
        if (onClick && !ghost) {
          e.stopPropagation();
          onClick();
        }
      }}
    >
      {body}
    </group>
  );
}

/** LEGO-style glowing cell pad on the rack floor. */
const noRaycast = () => null;

export function CellPad({
  x,
  z,
  y,
  color,
  opacity = 0.55,
  stud = true,
}: {
  x: number;
  z: number;
  y: number;
  color: string;
  opacity?: number;
  stud?: boolean;
}) {
  return (
    <group position={[x, y, z]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} raycast={noRaycast}>
        <planeGeometry args={[UNIT_CM - 0.45, UNIT_CM - 0.45]} />
        <meshBasicMaterial color={color} transparent opacity={opacity} depthWrite={false} />
      </mesh>
      {stud && (
        <mesh position={[0, 0.08, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={noRaycast}>
          <circleGeometry args={[0.55, 16]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={Math.min(0.85, opacity + 0.2)} depthWrite={false} />
        </mesh>
      )}
    </group>
  );
}

/**
 * High-contrast footprint pad for the active placement ghost:
 * bright cream-white fill, thick saturated mustard (or tomato-coral) outer border,
 * subtle pulsing animation, and a dark ink drop shadow so it stands out sharply over the green grid.
 */
export function GhostCellPad({
  x,
  z,
  y,
  kind,
}: {
  x: number;
  z: number;
  y: number;
  kind: GhostKind;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const st = GHOST_STYLE[kind];
  const size = UNIT_CM - 0.28;
  const border = 0.46;
  const inner = size - border * 2;
  const edgeOffset = size / 2 - border / 2;

  useFrame((state) => {
    const g = groupRef.current;
    if (!g) return;
    const pulse = 1 + Math.sin(state.clock.elapsedTime * 5.2) * 0.032;
    g.scale.set(pulse, 1, pulse);
  });

  return (
    <group position={[x, y, z]}>
      {/* Dark ink drop shadow underneath for crisp separation from the green grid */}
      <mesh position={[0.26, -0.06, 0.32]} rotation={[-Math.PI / 2, 0, 0]} raycast={noRaycast}>
        <planeGeometry args={[size + 0.16, size + 0.16]} />
        <meshBasicMaterial color="#10292d" transparent opacity={0.42} depthWrite={false} />
      </mesh>

      {/* Pulsing cream fill + thick saturated outline */}
      <group ref={groupRef}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} raycast={noRaycast}>
          <planeGeometry args={[inner, inner]} />
          <meshBasicMaterial color={st.padFill} transparent opacity={0.94} depthWrite={false} />
        </mesh>
        {/* Top border */}
        <mesh position={[0, 0.04, -edgeOffset]} rotation={[-Math.PI / 2, 0, 0]} raycast={noRaycast}>
          <planeGeometry args={[size, border]} />
          <meshBasicMaterial color={st.padOutline} transparent opacity={0.98} depthWrite={false} />
        </mesh>
        {/* Bottom border */}
        <mesh position={[0, 0.04, edgeOffset]} rotation={[-Math.PI / 2, 0, 0]} raycast={noRaycast}>
          <planeGeometry args={[size, border]} />
          <meshBasicMaterial color={st.padOutline} transparent opacity={0.98} depthWrite={false} />
        </mesh>
        {/* Left border */}
        <mesh position={[-edgeOffset, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={noRaycast}>
          <planeGeometry args={[border, inner]} />
          <meshBasicMaterial color={st.padOutline} transparent opacity={0.98} depthWrite={false} />
        </mesh>
        {/* Right border */}
        <mesh position={[edgeOffset, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={noRaycast}>
          <planeGeometry args={[border, inner]} />
          <meshBasicMaterial color={st.padOutline} transparent opacity={0.98} depthWrite={false} />
        </mesh>
      </group>
    </group>
  );
}
