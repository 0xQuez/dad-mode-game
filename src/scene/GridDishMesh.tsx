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
      if (decay > 0) {
        state.invalidate();
      } else {
        g.rotation.z = 0;
        g.position.x = position[0];
      }
    } else if (ghost) {
      wobbleStartRef.current = null;
      g.rotation.z = 0;
      g.position.x = position[0];
      const pulse = 1 + Math.sin(state.clock.elapsedTime * 5.2) * 0.022;
      g.scale.set(pulse, 1, pulse);
      // Continuous pulse: keep the demand frameloop rendering while the ghost is shown.
      state.invalidate();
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
      const radius = isDinner ? 9.6 : 9.0;
      const thickness = 0.85;
      const isNS = orient.endsWith("NS");
      const leanRad = THREE.MathUtils.degToRad(7);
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

    // 5. Mug (upsideDown_E / W / S / N) — 2x2 body at (2, 0, 2) + curved C-handle extending into handle cell
    if (arch === "mug") {
      const dir = orient.split("_")[1] ?? "E";
      const rotY =
        dir === "E" ? 0 :
        dir === "S" ? -Math.PI / 2 :
        dir === "W" ? Math.PI :
        Math.PI / 2;
      const bodyColor = item.variantId === "mustard" ? "#f6b93b" : rimColor;
      const mugOpacity = ghost ? 0.5 : translucentHost ? 0.4 : 1;
      const isTrans = mugOpacity < 1;

      return (
        <group position={[2.0, 0, 2.0]} rotation={[0, rotY, 0]}>
          {/* Inverted ceramic mug body (height 8.8cm, radius 3.6cm) */}
          <mesh position={[0, 4.4, 0]} castShadow={!ghost} receiveShadow>
            <cylinderGeometry args={[3.5, 3.68, 8.8, 28]} />
            {ghostMat ? (
              <primitive object={ghostMat} attach="material" />
            ) : (
              <meshStandardMaterial
                color={bodyColor}
                roughness={0.28}
                metalness={0.04}
                transparent={isTrans}
                opacity={mugOpacity}
                depthWrite={!isTrans}
              />
            )}
          </mesh>
          {/* Cream ceramic foot ring on upside-down base */}
          {!ghostMat && (
            <>
              <mesh position={[0, 8.83, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                <ringGeometry args={[2.45, 3.25, 28]} />
                <meshStandardMaterial color="#fff5dc" roughness={0.35} transparent={isTrans} opacity={mugOpacity} />
              </mesh>
              <mesh position={[0, 8.82, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                <circleGeometry args={[2.45, 28]} />
                <meshStandardMaterial color="#df9c1f" roughness={0.38} transparent={isTrans} opacity={mugOpacity} />
              </mesh>
              {/* Subtle lip rim at bottom edge */}
              <mesh position={[0, 0.25, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[3.62, 0.16, 10, 28]} />
                <meshStandardMaterial color="#ffe29c" roughness={0.25} transparent={isTrans} opacity={mugOpacity} />
              </mesh>
            </>
          )}
          {/* Curved C-shaped torus handle (y = 2.5..6.7cm, extending into +X handle cell) */}
          <mesh position={[3.35, 4.6, 0]} rotation={[0, 0, -Math.PI / 2]} castShadow={!ghost}>
            <torusGeometry args={[2.1, 0.56, 12, 24, Math.PI]} />
            {ghostMat ? (
              <primitive object={ghostMat} attach="material" />
            ) : (
              <meshStandardMaterial
                color={bodyColor}
                roughness={0.28}
                metalness={0.04}
                transparent={isTrans}
                opacity={mugOpacity}
              />
            )}
          </mesh>
        </group>
      );
    }

    // 6. Tall Glass (upsideDown) — tapered translucent sky-blue tumbler at (2, 0, 2), height 13.8cm
    if (arch === "tallGlass") {
      const glassOpacity = ghost ? 0.5 : translucentHost ? 0.34 : 0.62;
      return (
        <group position={[2.0, 0, 2.0]}>
          {/* Tapered translucent glass body (wider at open bottom, narrower at inverted base) */}
          <mesh position={[0, 6.8, 0]} castShadow={!ghost}>
            <cylinderGeometry args={[2.85, 3.55, 13.6, 28, 1, true]} />
            {ghostMat ? (
              <primitive object={ghostMat} attach="material" />
            ) : (
              <meshStandardMaterial
                color="#9ce0ee"
                roughness={0.08}
                metalness={0.14}
                transparent
                opacity={glassOpacity}
                side={THREE.DoubleSide}
                depthWrite={false}
              />
            )}
          </mesh>
          {/* Thickened heavy glass base (at top when upside down) */}
          <mesh position={[0, 13.25, 0]}>
            <cylinderGeometry args={[2.84, 2.92, 0.95, 28]} />
            {ghostMat ? (
              <primitive object={ghostMat} attach="material" />
            ) : (
              <meshStandardMaterial
                color="#d2f3fa"
                roughness={0.08}
                metalness={0.16}
                transparent
                opacity={Math.min(0.86, glassOpacity + 0.18)}
                depthWrite={false}
              />
            )}
          </mesh>
          {/* Crisp top & bottom glass rim rings so the tumbler reads sharply on the white rack */}
          {!ghostMat && (
            <>
              <mesh position={[0, 13.73, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[2.82, 0.16, 10, 28]} />
                <meshStandardMaterial color="#e8fbff" roughness={0.1} metalness={0.12} />
              </mesh>
              <mesh position={[0, 0.18, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[3.52, 0.18, 10, 28]} />
                <meshStandardMaterial color="#72bed0" roughness={0.15} metalness={0.1} />
              </mesh>
            </>
          )}
        </group>
      );
    }

    // 7. Ramekin (upsideDown) — fluted cream ceramic cup at (2, 0, 2), height 4.4cm
    if (arch === "ramekin") {
      const flutes = 16;
      return (
        <group position={[2.0, 0, 2.0]}>
          {/* Inverted ceramic ramekin body */}
          <mesh position={[0, 2.15, 0]} castShadow={!ghost} receiveShadow>
            <cylinderGeometry args={[3.1, 3.48, 4.3, 28]} />
            {ghostMat ? (
              <primitive object={ghostMat} attach="material" />
            ) : (
              <meshStandardMaterial color="#faf0dc" roughness={0.28} metalness={0.03} />
            )}
          </mesh>
          {/* Classic vertical fluted ribs around the outside */}
          {!ghostMat &&
            Array.from({ length: flutes }).map((_, idx) => {
              const a = (idx / flutes) * Math.PI * 2;
              const r = 3.26;
              return (
                <mesh key={idx} position={[Math.cos(a) * r, 2.1, Math.sin(a) * r]}>
                  <cylinderGeometry args={[0.17, 0.2, 3.55, 8]} />
                  <meshStandardMaterial color="#ebdac0" roughness={0.35} />
                </mesh>
              );
            })}
          {/* Inverted base foot ring & rim */}
          {!ghostMat && (
            <>
              <mesh position={[0, 4.32, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                <ringGeometry args={[2.2, 2.85, 28]} />
                <meshStandardMaterial color="#dfcaa4" roughness={0.42} />
              </mesh>
              <mesh position={[0, 0.2, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[3.46, 0.16, 10, 28]} />
                <meshStandardMaterial color="#fff9ee" roughness={0.25} />
              </mesh>
            </>
          )}
        </group>
      );
    }

    // 8. Skillet (upsideDown_S/N/E/W + sideLeft/sideRight) — dark cast-iron pan with raised rim & long keyhole handle
    if (arch === "skillet") {
      const isSide = orient === "sideLeft" || orient === "sideRight";
      if (isSide) {
        const isRight = orient === "sideRight";
        const handleX = isRight ? 3.5 : 0.5;
        return (
          <group>
            {/* Cast-iron skillet standing on edge inside x=[0..4], z=[0..20], y=[0..24] */}
            <group position={[2.0, 11.4, 10.0]} rotation={[0, 0, isRight ? -Math.PI / 2 : Math.PI / 2]}>
              <mesh castShadow={!ghost} receiveShadow>
                <cylinderGeometry args={[10.4, 11.1, 4.0, 32]} />
                {ghostMat ? (
                  <primitive object={ghostMat} attach="material" />
                ) : (
                  <meshStandardMaterial color="#383e46" roughness={0.58} metalness={0.35} />
                )}
              </mesh>
              {!ghostMat && (
                <>
                  {/* Inner cooking floor recess & rim lip */}
                  <mesh position={[0, -2.02, 0]} rotation={[Math.PI / 2, 0, 0]}>
                    <circleGeometry args={[9.9, 32]} />
                    <meshStandardMaterial color="#2a2f36" roughness={0.65} metalness={0.3} />
                  </mesh>
                  <mesh position={[0, 2.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                    <ringGeometry args={[8.2, 9.6, 32]} />
                    <meshStandardMaterial color="#4e5660" roughness={0.48} metalness={0.4} />
                  </mesh>
                  <mesh position={[0, -1.9, 0]} rotation={[Math.PI / 2, 0, 0]}>
                    <torusGeometry args={[10.95, 0.34, 10, 32]} />
                    <meshStandardMaterial color="#4a525c" roughness={0.5} metalness={0.38} />
                  </mesh>
                </>
              )}
            </group>
            {/* Long cast-iron handle extending forward along +Z (z = 21..35, y = 11.8) */}
            <mesh position={[handleX, 11.8, 27.2]} castShadow={!ghost}>
              <boxGeometry args={[1.25, 2.3, 13.0]} />
              {ghostMat ? (
                <primitive object={ghostMat} attach="material" />
              ) : (
                <meshStandardMaterial color="#2e333a" roughness={0.56} metalness={0.35} />
              )}
            </mesh>
            {!ghostMat && (
              <mesh position={[handleX, 11.8, 34.1]} rotation={[0, Math.PI / 2, 0]}>
                <torusGeometry args={[0.9, 0.28, 8, 16]} />
                <meshStandardMaterial color="#2e333a" roughness={0.56} metalness={0.35} />
              </mesh>
            )}
          </group>
        );
      }

      // Flat upside-down skillet (upsideDown_S / E / N / W)
      const dir = orient.split("_")[1] ?? "S";
      const rotY =
        dir === "S" ? 0 :
        dir === "E" ? Math.PI / 2 :
        dir === "N" ? Math.PI :
        -Math.PI / 2;

      return (
        <group rotation={[0, rotY, 0]}>
          <mesh position={[0, 2.1, 0]} castShadow={!ghost} receiveShadow>
            <cylinderGeometry args={[10.3, 11.1, 4.2, 32]} />
            {ghostMat ? (
              <primitive object={ghostMat} attach="material" />
            ) : (
              <meshStandardMaterial color="#383e46" roughness={0.58} metalness={0.35} />
            )}
          </mesh>
          {!ghostMat && (
            <>
              <mesh position={[0, 4.22, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                <ringGeometry args={[8.1, 9.5, 32]} />
                <meshStandardMaterial color="#4e5660" roughness={0.48} metalness={0.4} />
              </mesh>
              <mesh position={[0, 0.3, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[11.0, 0.34, 10, 32]} />
                <meshStandardMaterial color="#4a525c" roughness={0.5} metalness={0.38} />
              </mesh>
            </>
          )}
          {/* Long handle + keyhole hanging loop */}
          <mesh position={[0, 3.4, 16.8]} castShadow={!ghost}>
            <boxGeometry args={[2.3, 1.15, 13.0]} />
            {ghostMat ? (
              <primitive object={ghostMat} attach="material" />
            ) : (
              <meshStandardMaterial color="#2e333a" roughness={0.56} metalness={0.35} />
            )}
          </mesh>
          {!ghostMat && (
            <mesh position={[0, 3.4, 23.8]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.9, 0.28, 8, 16]} />
              <meshStandardMaterial color="#2e333a" roughness={0.56} metalness={0.35} />
            </mesh>
          )}
        </group>
      );
    }

    // 9. Baking Sheet (upright_EW / upright_NS / flat_EW) — brushed steel rimmed half-sheet pan
    if (arch === "bakingSheet") {
      if (orient === "flat_EW") {
        const w = 34.8;
        const d = 18.8;
        const rimH = 2.0;
        const wallT = 0.75;
        return (
          <group position={[bounds.centerX, 0, bounds.centerZ]}>
            {/* Flat recessed baking surface */}
            <mesh position={[0, 0.35, 0]} castShadow={!ghost} receiveShadow>
              <boxGeometry args={[w, 0.6, d]} />
              {ghostMat ? (
                <primitive object={ghostMat} attach="material" />
              ) : (
                <meshStandardMaterial color="#b4c4d0" metalness={0.52} roughness={0.34} />
              )}
            </mesh>
            {/* 4 rolled steel rim walls */}
            <mesh position={[0, rimH / 2 + 0.15, -d / 2 + wallT / 2]} castShadow={!ghost}>
              <boxGeometry args={[w, rimH, wallT]} />
              {ghostMat ? <primitive object={ghostMat} attach="material" /> : <meshStandardMaterial color="#d8e3ec" metalness={0.55} roughness={0.28} />}
            </mesh>
            <mesh position={[0, rimH / 2 + 0.15, d / 2 - wallT / 2]} castShadow={!ghost}>
              <boxGeometry args={[w, rimH, wallT]} />
              {ghostMat ? <primitive object={ghostMat} attach="material" /> : <meshStandardMaterial color="#d8e3ec" metalness={0.55} roughness={0.28} />}
            </mesh>
            <mesh position={[-w / 2 + wallT / 2, rimH / 2 + 0.15, 0]} castShadow={!ghost}>
              <boxGeometry args={[wallT, rimH, d - wallT * 2]} />
              {ghostMat ? <primitive object={ghostMat} attach="material" /> : <meshStandardMaterial color="#d8e3ec" metalness={0.55} roughness={0.28} />}
            </mesh>
            <mesh position={[w / 2 - wallT / 2, rimH / 2 + 0.15, 0]} castShadow={!ghost}>
              <boxGeometry args={[wallT, rimH, d - wallT * 2]} />
              {ghostMat ? <primitive object={ghostMat} attach="material" /> : <meshStandardMaterial color="#d8e3ec" metalness={0.55} roughness={0.28} />}
            </mesh>
          </group>
        );
      }

      // Upright on edge (upright_EW or upright_NS)
      const isNS = orient.endsWith("NS");
      const w = 34.8;
      const h = 20.6;
      const depth = 2.0;
      const wallT = 0.75;
      return (
        <group
          position={[bounds.centerX, h / 2 + 0.3, bounds.centerZ]}
          rotation={[0, isNS ? Math.PI / 2 : 0, 0]}
        >
          {/* Main upright sheet panel */}
          <mesh position={[0, 0, -depth / 2 + 0.35]} castShadow={!ghost} receiveShadow>
            <boxGeometry args={[w, h, 0.65]} />
            {ghostMat ? (
              <primitive object={ghostMat} attach="material" />
            ) : (
              <meshStandardMaterial color="#b4c4d0" metalness={0.52} roughness={0.34} />
            )}
          </mesh>
          {/* Rolled top, bottom, left, right rim edges */}
          <mesh position={[0, h / 2 - wallT / 2, 0]} castShadow={!ghost}>
            <boxGeometry args={[w, wallT, depth]} />
            {ghostMat ? <primitive object={ghostMat} attach="material" /> : <meshStandardMaterial color="#dce6ee" metalness={0.55} roughness={0.26} />}
          </mesh>
          <mesh position={[0, -h / 2 + wallT / 2, 0]} castShadow={!ghost}>
            <boxGeometry args={[w, wallT, depth]} />
            {ghostMat ? <primitive object={ghostMat} attach="material" /> : <meshStandardMaterial color="#dce6ee" metalness={0.55} roughness={0.26} />}
          </mesh>
          <mesh position={[-w / 2 + wallT / 2, 0, 0]} castShadow={!ghost}>
            <boxGeometry args={[wallT, h - wallT * 2, depth]} />
            {ghostMat ? <primitive object={ghostMat} attach="material" /> : <meshStandardMaterial color="#dce6ee" metalness={0.55} roughness={0.26} />}
          </mesh>
          <mesh position={[w / 2 - wallT / 2, 0, 0]} castShadow={!ghost}>
            <boxGeometry args={[wallT, h - wallT * 2, depth]} />
            {ghostMat ? <primitive object={ghostMat} attach="material" /> : <meshStandardMaterial color="#dce6ee" metalness={0.55} roughness={0.26} />}
          </mesh>
        </group>
      );
    }

    // 10. Silverware (uprightBasket) — gleaming stainless fork, knife & spoon bundle standing in the cutlery basket
    if (arch === "silverware") {
      return (
        <group position={[bounds.centerX, 0, bounds.centerZ]}>
          {/* Fork (left) */}
          <group position={[-0.85, 0, -0.3]} rotation={[0.04, 0.15, 0.06]}>
            <mesh position={[0, 6.2, 0]} castShadow={!ghost}>
              <boxGeometry args={[0.45, 11.0, 0.22]} />
              {ghostMat ? <primitive object={ghostMat} attach="material" /> : <meshStandardMaterial color="#c9d6e0" metalness={0.68} roughness={0.22} />}
            </mesh>
            {/* Fork head + 3 visible tines */}
            <mesh position={[0, 12.1, 0]}>
              <boxGeometry args={[1.25, 1.1, 0.22]} />
              {ghostMat ? <primitive object={ghostMat} attach="material" /> : <meshStandardMaterial color="#dbe5ed" metalness={0.7} roughness={0.2} />}
            </mesh>
            {[-0.45, 0, 0.45].map((tx, i) => (
              <mesh key={i} position={[tx, 13.8, 0]}>
                <boxGeometry args={[0.2, 2.5, 0.18]} />
                {ghostMat ? <primitive object={ghostMat} attach="material" /> : <meshStandardMaterial color="#e4edf4" metalness={0.72} roughness={0.18} />}
              </mesh>
            ))}
          </group>

          {/* Butter Knife (right) */}
          <group position={[0.85, 0, -0.2]} rotation={[-0.03, -0.2, -0.05]}>
            <mesh position={[0, 5.2, 0]} castShadow={!ghost}>
              <boxGeometry args={[0.55, 9.2, 0.35]} />
              {ghostMat ? <primitive object={ghostMat} attach="material" /> : <meshStandardMaterial color="#b5c4d0" metalness={0.65} roughness={0.26} />}
            </mesh>
            <mesh position={[0.08, 12.5, 0]} castShadow={!ghost}>
              <boxGeometry args={[0.85, 5.8, 0.16]} />
              {ghostMat ? <primitive object={ghostMat} attach="material" /> : <meshStandardMaterial color="#e8f0f6" metalness={0.75} roughness={0.16} />}
            </mesh>
          </group>

          {/* Spoon (front-center) */}
          <group position={[0.0, 0, 0.75]} rotation={[-0.06, 0.1, 0.02]}>
            <mesh position={[0, 6.2, 0]} castShadow={!ghost}>
              <boxGeometry args={[0.42, 11.2, 0.22]} />
              {ghostMat ? <primitive object={ghostMat} attach="material" /> : <meshStandardMaterial color="#c9d6e0" metalness={0.68} roughness={0.22} />}
            </mesh>
            <mesh position={[0, 13.2, 0]} scale={[0.85, 1.45, 0.45]} castShadow={!ghost}>
              <sphereGeometry args={[0.9, 14, 12]} />
              {ghostMat ? <primitive object={ghostMat} attach="material" /> : <meshStandardMaterial color="#e2ebf2" metalness={0.72} roughness={0.18} />}
            </mesh>
          </group>
        </group>
      );
    }

    // Defensive fallback (all 11 archetypes are explicitly modeled above)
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
    // Continuous pulse: keep the demand frameloop rendering while the pad is shown.
    state.invalidate();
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
