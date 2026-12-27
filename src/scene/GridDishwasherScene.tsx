import type { TransitionSample } from "./transitionTimeline.ts";
import { useCallback, useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import type { ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import { getFootprint, resolveTapAnchor } from "./sceneBridge.ts";
import { computeDishSeatYCm } from "../engine/grid/index.ts";
import type {
  DishItem,
  GridPlacement,
  RackGridSpec,
  RackId,
  ValidAnchor,
} from "../engine/grid/index.ts";
import type { BlockedFeedback, GamePhase, OverheadAngle } from "../state/useGridGame.ts";
import type { IdleGhostPreview } from "../state/orientationOptions.ts";
import { DRAG_THRESHOLD_PX, exceededDragThreshold } from "../state/useGridGame.ts";
import {
  BOTTOM_FLOOR_Y,
  GRID_COLS,
  GRID_ROWS,
  RACK_HALF_D_CM,
  RACK_HALF_W_CM,
  TOP_FLOOR_Y,
  UNIT_CM,
  cellCenterX,
  cellCenterZ,
  rackFloorY,
  worldToAnchorCell,
  worldToCell,
} from "./gridCoords.ts";
import { CellPad, GhostCellPad, GridDishMesh } from "./GridDishMesh.tsx";
import {
  computeFrontCameraFit,
  computeOverheadCameraFit,
  projectRackOutline,
  projectedRacksChanged,
} from "./rackProjection.ts";
import type { ProjectedRacks } from "./rackProjection.ts";

export interface GridDishwasherSceneProps {
  phase: GamePhase;
  racks: Record<RackId, RackGridSpec>;
  activeRack: RackId;
  swappingRack: boolean;
  swapTargetRack?: RackId | null;
  overheadAngle: OverheadAngle;
  placements: readonly GridPlacement[];
  itemMap: ReadonlyMap<string, DishItem>;
  selectedItem: DishItem | null;
  selectedOrientationId: string | null;
  validAnchors: readonly ValidAnchor[];
  hoverCell: { x: number; z: number } | null;
  /** Always-on ghost spot used while a dish is selected and the pointer is not over the rack. */
  idlePreview?: IdleGhostPreview | null;
  draggingItemId: string | null;
  blockedFeedback: BlockedFeedback | null;
  onHoverCell: (cell: { x: number; z: number } | null) => void;
  onTapCell: (x: number, z: number, overrideItemId?: string) => boolean;
  onPickupItem: (itemId: string) => void;
  onBeginDragPlaced: (itemId: string) => void;
  onFinishDragAtCell: (x: number, z: number) => void;
  onFinishDragToTray: () => void;
  onFinishDragOffRack: () => void;
  onDragOverTrayChange?: (over: boolean) => void;
  /** Move the edited dish's anchor while the orientation wheel is open (drag to relocate, no placement). */
  onMoveEditAnchor?: (cell: { x: number; z: number }) => void;
  transitionSample?: TransitionSample | null;
  onProjectedRacks?: (racks: ProjectedRacks | null) => void;
}

const RACK_PULL_OUT_Z = 52;

/**
 * Demand frameloop only renders when something asks it to. React commits inside the canvas
 * invalidate only when a three.js object changes, so a state change that merely alters what
 * useFrame computes (for example the transition ending and the camera easing to the inventory
 * framing) could otherwise leave a stale frame on screen. Render once after every commit.
 */
function InvalidateOnCommit() {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    invalidate();
  });
  return null;
}

/** Snap distances for settle-snapping lerps (cm for positions, radians for the door). */
const SETTLE_EPS_CM = 0.01;
const SETTLE_EPS_RAD = 0.0005;

/** Lerp a scalar toward a target, snapping exactly onto it once within eps. */
function lerpSnap(current: number, target: number, alpha: number, eps: number): number {
  const next = THREE.MathUtils.lerp(current, target, alpha);
  return Math.abs(target - next) <= eps ? target : next;
}

/** Lerp a vector toward a target, snapping exactly onto it once within eps. Returns true once settled. */
function lerpSnapVec(v: THREE.Vector3, target: THREE.Vector3, alpha: number, eps: number): boolean {
  if (v.distanceToSquared(target) <= eps * eps) {
    v.copy(target);
    return true;
  }
  v.lerp(target, alpha);
  if (v.distanceToSquared(target) <= eps * eps) v.copy(target);
  return v.equals(target);
}

/**
 * Redraws the shadow map only when something that casts a shadow moved, appeared, or disappeared.
 * With shadowMap.autoUpdate off, three.js reuses the previous shadow map until needsUpdate is set.
 */
function ShadowMapUpdater() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const lastSignature = useRef<number | null>(null);

  useEffect(() => {
    gl.shadowMap.autoUpdate = false;
    gl.shadowMap.needsUpdate = true;
    lastSignature.current = null;
    return () => {
      gl.shadowMap.autoUpdate = true;
    };
  }, [gl]);

  useFrame(() => {
    let h = 0x811c9dc5;
    const mix = (n: number) => {
      h = Math.imul(h ^ (Math.round(n * 1000) | 0), 0x01000193);
    };
    scene.traverse((o) => {
      if (!(o as THREE.Mesh).isMesh || !o.castShadow) return;
      let visible = true;
      for (let q: THREE.Object3D | null = o; q; q = q.parent) {
        if (!q.visible) {
          visible = false;
          break;
        }
      }
      mix(o.id);
      mix(visible ? 1 : 0);
      const e = o.matrixWorld.elements;
      for (let i = 0; i < 16; i++) mix(e[i]);
    });
    if (h !== lastSignature.current) {
      lastSignature.current = h;
      gl.shadowMap.needsUpdate = true;
    }
  });

  return null;
}

// Scratch vectors reused by the per-frame camera rig so useFrame allocates nothing.
const SCRATCH_START_POS = new THREE.Vector3();
const SCRATCH_START_TARGET = new THREE.Vector3();
const SCRATCH_END_POS = new THREE.Vector3();
const SCRATCH_END_TARGET = new THREE.Vector3();
const SCRATCH_MID_POS = new THREE.Vector3();
const SCRATCH_MID_TARGET = new THREE.Vector3();
const SCRATCH_DESIRED_POS = new THREE.Vector3();
const SCRATCH_DESIRED_TARGET = new THREE.Vector3();

/** Wire rack geometry + prongs snapped strictly to 4 cm cell borders + folded prongs + silverware basket. */
function WireRack({
  spec,
  showFoldedBackRight,
  withSprayArmUnder,
  spinningSprayArm,
  coveredPostKeys,
  children,
}: {
  spec: RackGridSpec;
  showFoldedBackRight?: boolean;
  withSprayArmUnder?: boolean;
  spinningSprayArm?: boolean;
  coveredPostKeys?: ReadonlySet<string>;
  children?: React.ReactNode;
}) {
  const armRef = useRef<THREE.Group>(null);

  useFrame((state, delta) => {
    if (armRef.current && spinningSprayArm) {
      armRef.current.rotation.y += delta * 11;
      // Continuous animation: keep the demand frameloop rendering while the arm spins.
      state.invalidate();
    }
  });

  const wirePositions = useMemo(() => {
    const xLines: number[] = [];
    for (let i = 0; i <= GRID_COLS; i++) {
      xLines.push(-RACK_HALF_W_CM + i * UNIT_CM);
    }
    const zLines: number[] = [];
    for (let i = 0; i <= GRID_ROWS; i++) {
      zLines.push(-RACK_HALF_D_CM + i * UNIT_CM);
    }
    return { xLines, zLines };
  }, []);

  // Deduplicate visual prong posts along active prongEdges
  const prongPosts = useMemo(() => {
    const out: { x: number; z: number; h: number }[] = [];
    const seen = new Set<string>();
    for (const e of spec.prongEdges) {
      // Place every tine post on the wire-grid intersection between rows and columns so
      // thin upright plates sit cleanly in the 4 cm gaps between tines (both EW and NS) with zero clipping.
      const px = cellCenterX(e.x) + UNIT_CM / 2;
      const pz = cellCenterZ(e.z) + UNIT_CM / 2;
      const key = `${px.toFixed(1)},${pz.toFixed(1)}`;
      if (!seen.has(key) && !coveredPostKeys?.has(key)) {
        seen.add(key);
        out.push({ x: px, z: pz, h: e.heightCm });
      }
    }
    return out;
  }, [spec.prongEdges, coveredPostKeys]);

  const w = GRID_COLS * UNIT_CM; // 52
  const d = GRID_ROWS * UNIT_CM; // 48
  const wallH = 5.4;

  return (
    <group>
      {/* Subtle translucent floor tint so grid reads crisply */}
      <mesh position={[0, -0.35, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[w, d]} />
        <meshStandardMaterial color="#b9cdd6" roughness={0.85} transparent opacity={0.42} />
      </mesh>

      {/* Longitudinal wires (along Z) */}
      {wirePositions.xLines.map((wx, idx) => (
        <mesh key={`vx-${idx}`} position={[wx, -0.15, 0]} receiveShadow>
          <boxGeometry args={[idx === 0 || idx === GRID_COLS ? 0.55 : 0.3, 0.32, d]} />
          <meshStandardMaterial color="#f5f9fb" roughness={0.35} />
        </mesh>
      ))}

      {/* Transverse wires (along X) */}
      {wirePositions.zLines.map((wz, idx) => (
        <mesh key={`vz-${idx}`} position={[0, -0.15, wz]} receiveShadow>
          <boxGeometry args={[w, 0.32, idx === 0 || idx === GRID_ROWS ? 0.55 : 0.3]} />
          <meshStandardMaterial color="#f5f9fb" roughness={0.35} />
        </mesh>
      ))}

      {/* Perimeter upper rim rails */}
      <mesh position={[0, wallH, -RACK_HALF_D_CM]}>
        <boxGeometry args={[w + 0.6, 0.55, 0.55]} />
        <meshStandardMaterial color="#ffffff" roughness={0.3} />
      </mesh>
      <mesh position={[0, wallH, RACK_HALF_D_CM]}>
        <boxGeometry args={[w + 0.6, 0.55, 0.55]} />
        <meshStandardMaterial color="#ffffff" roughness={0.3} />
      </mesh>
      <mesh position={[-RACK_HALF_W_CM, wallH, 0]}>
        <boxGeometry args={[0.55, 0.55, d + 0.6]} />
        <meshStandardMaterial color="#ffffff" roughness={0.3} />
      </mesh>
      <mesh position={[RACK_HALF_W_CM, wallH, 0]}>
        <boxGeometry args={[0.55, 0.55, d + 0.6]} />
        <meshStandardMaterial color="#ffffff" roughness={0.3} />
      </mesh>

      {/* Corner vertical posts */}
      {[
        [-RACK_HALF_W_CM, -RACK_HALF_D_CM],
        [RACK_HALF_W_CM, -RACK_HALF_D_CM],
        [-RACK_HALF_W_CM, RACK_HALF_D_CM],
        [RACK_HALF_W_CM, RACK_HALF_D_CM],
      ].map(([cx, cz], i) => (
        <mesh key={`post-${i}`} position={[cx, wallH / 2, cz]}>
          <boxGeometry args={[0.55, wallH, 0.55]} />
          <meshStandardMaterial color="#ffffff" roughness={0.3} />
        </mesh>
      ))}

      {/* Active prongs strictly on cell borders */}
      {prongPosts.map((p, i) => (
        <group key={`pr-${i}`} position={[p.x, 0, p.z]}>
          {/* Prongs are thin (~0.6 cm) and numerous (~120 across both racks): they still receive
              shadows but no longer cast them, which cuts most of the shadow-pass draw calls. */}
          <mesh position={[0, p.h / 2, 0]}>
            <cylinderGeometry args={[0.26, 0.3, p.h, 10]} />
            <meshStandardMaterial color="#ffffff" roughness={0.28} />
          </mesh>
          <mesh position={[0, p.h, 0]}>
            <sphereGeometry args={[0.3, 10, 10]} />
            <meshStandardMaterial color="#ffffff" roughness={0.25} />
          </mesh>
        </group>
      ))}

      {/* Folded-down prong bank visual (bottom-back-right in Level 1) — lies flat on floor */}
      {showFoldedBackRight &&
        [1, 2, 3, 4].map((rz) => (
          <mesh
            key={`fold-${rz}`}
            position={[cellCenterX(8) + 0.8, 0.22, cellCenterZ(rz) + UNIT_CM / 2]}
          >
            <boxGeometry args={[15.5, 0.36, 0.5]} />
            <meshStandardMaterial color="#eef4f7" roughness={0.35} />
          </mesh>
        ))}

      {/* Silverware basket on bottom rack cols 11..12, rows 1..10 */}
      {spec.id === "bottom" && (
        <group position={[cellCenterX(11.5), 0, cellCenterZ(5.5)]}>
          {/* Basket base */}
          <mesh position={[0, 0.4, 0]} receiveShadow>
            <boxGeometry args={[7.6, 0.8, 39.2]} />
            <meshStandardMaterial color="#2b74de" roughness={0.42} />
          </mesh>
          {/* Side walls */}
          <mesh position={[-3.6, 5.0, 0]} castShadow>
            <boxGeometry args={[0.45, 9.6, 39.2]} />
            <meshStandardMaterial color="#3c86f0" roughness={0.38} />
          </mesh>
          <mesh position={[3.6, 5.0, 0]} castShadow>
            <boxGeometry args={[0.45, 9.6, 39.2]} />
            <meshStandardMaterial color="#3c86f0" roughness={0.38} />
          </mesh>
          {/* Front & back walls */}
          <mesh position={[0, 5.0, -19.4]} castShadow>
            <boxGeometry args={[7.6, 9.6, 0.45]} />
            <meshStandardMaterial color="#3c86f0" roughness={0.38} />
          </mesh>
          <mesh position={[0, 5.0, 19.4]} castShadow>
            <boxGeometry args={[7.6, 9.6, 0.45]} />
            <meshStandardMaterial color="#3c86f0" roughness={0.38} />
          </mesh>
          {/* Compartment dividers */}
          {[-11.5, -3.8, 3.8, 11.5].map((dz, i) => (
            <mesh key={`div-${i}`} position={[0, 4.8, dz]}>
              <boxGeometry args={[7.2, 8.8, 0.35]} />
              <meshStandardMaterial color="#2769cb" roughness={0.45} />
            </mesh>
          ))}
        </group>
      )}

      {/* Middle spray arm mounted UNDER the top rack (§14) */}
      {withSprayArmUnder && (
        <group ref={armRef} position={[0, -2.4, 0]}>
          {/* Hub */}
          <mesh position={[0, 0.6, 0]}>
            <cylinderGeometry args={[2.2, 2.2, 1.8, 20]} />
            <meshStandardMaterial color="#d8e3ea" roughness={0.32} metalness={0.2} />
          </mesh>
          {/* Rotating arm bar */}
          <mesh rotation={[0, 0.45, 0]} castShadow>
            <boxGeometry args={[41, 1.2, 3.2]} />
            <meshStandardMaterial color="#e8f0f4" roughness={0.28} metalness={0.18} />
          </mesh>
        </group>
      )}

      {children}
    </group>
  );
}

/** Dishwasher cabinet, openable door, and kitchen surroundings. */
function DishwasherCabinet({
  doorClosed,
  doorAngleDegOverride,
}: {
  doorClosed: boolean;
  doorAngleDegOverride?: number | null;
}) {
  const doorRef = useRef<THREE.Group>(null);

  useFrame((state, delta) => {
    if (!doorRef.current) return;
    if (doorAngleDegOverride !== undefined && doorAngleDegOverride !== null) {
      doorRef.current.rotation.x = THREE.MathUtils.degToRad(doorAngleDegOverride);
      return;
    }
    const targetRot = doorClosed ? 0 : Math.PI * 0.5;
    const door = doorRef.current;
    if (door.rotation.x === targetRot) return;
    door.rotation.x = lerpSnap(door.rotation.x, targetRot, Math.min(1, delta * 7), SETTLE_EPS_RAD);
    // Keep rendering until the door has settled exactly on its target.
    if (door.rotation.x !== targetRot) state.invalidate();
  });

  return (
    <group>
      {/* Kitchen backsplash wall */}
      <mesh position={[0, 52, -32]} receiveShadow>
        <planeGeometry args={[260, 160]} />
        <meshStandardMaterial color="#c9f5f2" roughness={0.85} />
      </mesh>

      {/* Left & Right teal kitchen cabinets */}
      <mesh position={[-54, 34, -4]} receiveShadow>
        <boxGeometry args={[44, 76, 56]} />
        <meshStandardMaterial color="#1f9b93" roughness={0.62} />
      </mesh>
      <mesh position={[54, 34, -4]} receiveShadow>
        <boxGeometry args={[44, 76, 56]} />
        <meshStandardMaterial color="#1f9b93" roughness={0.62} />
      </mesh>

      {/* Warm wood countertops */}
      <mesh position={[-54, 73.5, -2]} receiveShadow>
        <boxGeometry args={[46, 3.5, 60]} />
        <meshStandardMaterial color="#f6e0b0" roughness={0.55} />
      </mesh>
      <mesh position={[54, 73.5, -2]} receiveShadow>
        <boxGeometry args={[46, 3.5, 60]} />
        <meshStandardMaterial color="#f6e0b0" roughness={0.55} />
      </mesh>

      {/* Continuous warm butcher-block countertop over the dishwasher so looking down reads as a warm kitchen counter */}
      <mesh position={[0, 73.5, -2]} receiveShadow>
        <boxGeometry args={[64, 3.5, 60]} />
        <meshStandardMaterial color="#f6e0b0" roughness={0.55} />
      </mesh>
      {/* Subtle front countertop bullnose lip */}
      <mesh position={[0, 72.2, 28.2]}>
        <boxGeometry args={[154, 1.4, 1.2]} />
        <meshStandardMaterial color="#e6c88e" roughness={0.5} />
      </mesh>
      {/* Dishwasher outer white frame */}
      {/* Top control header */}
      <mesh position={[0, 67, -2]} castShadow receiveShadow>
        <boxGeometry args={[62, 10, 56]} />
        <meshStandardMaterial color="#f5f8fa" roughness={0.35} />
      </mesh>
      {/* Control panel accents */}
      <mesh position={[-14, 66.5, 26.2]}>
        <boxGeometry args={[16, 1.5, 0.5]} />
        <meshStandardMaterial color="#2ac2b7" roughness={0.3} />
      </mesh>
      <mesh position={[18, 66.5, 26.2]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[2.1, 2.1, 0.6, 20]} />
        <meshStandardMaterial color="#f6b93b" roughness={0.3} />
      </mesh>

      {/* Left & right white frame pillars */}
      <mesh position={[-29.5, 31, -2]}>
        <boxGeometry args={[3.5, 62, 56]} />
        <meshStandardMaterial color="#f3f7f9" roughness={0.35} />
      </mesh>
      <mesh position={[29.5, 31, -2]}>
        <boxGeometry args={[3.5, 62, 56]} />
        <meshStandardMaterial color="#f3f7f9" roughness={0.35} />
      </mesh>

      {/* Stainless steel interior tub back & sides & floor */}
      <mesh position={[0, 31, -28]} receiveShadow>
        <boxGeometry args={[56, 62, 2]} />
        <meshStandardMaterial color="#9eb0bc" metalness={0.35} roughness={0.48} />
      </mesh>
      <mesh position={[-27.5, 31, -2]} receiveShadow>
        <boxGeometry args={[1.2, 62, 52]} />
        <meshStandardMaterial color="#8fa2af" metalness={0.35} roughness={0.5} />
      </mesh>
      <mesh position={[27.5, 31, -2]} receiveShadow>
        <boxGeometry args={[1.2, 62, 52]} />
        <meshStandardMaterial color="#8fa2af" metalness={0.35} roughness={0.5} />
      </mesh>
      <mesh position={[0, 0.5, -2]} receiveShadow>
        <boxGeometry args={[56, 1.5, 52]} />
        <meshStandardMaterial color="#9aaab6" metalness={0.35} roughness={0.5} />
      </mesh>

      {/* Hinged front door (flat 90° open, top inner face at y <= 1.27cm so bottom rack at y=3.2cm glides cleanly above it) */}
      <group ref={doorRef} position={[0, 1.2, 25.5]}>
        <mesh position={[0, 29, 1.35]} receiveShadow castShadow>
          <boxGeometry args={[61, 60, 2.4]} />
          <meshStandardMaterial color="#cfdbe3" metalness={0.3} roughness={0.38} />
        </mesh>
        <mesh position={[0, 29, 0.12]} receiveShadow>
          <boxGeometry args={[54, 53, 0.12]} />
          <meshStandardMaterial color="#b9c8d2" metalness={0.35} roughness={0.42} />
        </mesh>
        {/* Flush recessed inner detergent dispenser detail */}
        <mesh position={[8, 22, 0.06]}>
          <boxGeometry args={[10, 7, 0.24]} />
          <meshStandardMaterial color="#8f9fa9" roughness={0.45} />
        </mesh>
        <mesh position={[-10, 22, 0.06]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[3.2, 3.2, 0.24, 20]} />
          <meshStandardMaterial color="#6e7f89" roughness={0.45} />
        </mesh>
      </group>
    </group>
  );
}

/** Inner R3F scene with smooth camera rig, rack slide animation, and drag raycasting. */
function SceneContent(props: GridDishwasherSceneProps) {
  const {
    phase,
    racks,
    activeRack,
    swappingRack,
    swapTargetRack,
    overheadAngle,
    placements,
    itemMap,
    selectedItem,
    selectedOrientationId,
    validAnchors,
    hoverCell,
    idlePreview,
    draggingItemId,
    blockedFeedback,
    onHoverCell,
    onTapCell,
    onPickupItem,
    onBeginDragPlaced,
    onFinishDragAtCell,
    onFinishDragToTray,
    onFinishDragOffRack,
    onDragOverTrayChange,
    onMoveEditAnchor,
    onProjectedRacks,
    transitionSample,
  } = props;

  const { camera, gl, size } = useThree();
  const topRackRef = useRef<THREE.Group>(null);
  const bottomRackRef = useRef<THREE.Group>(null);
  const lookTargetRef = useRef(new THREE.Vector3(0, 32, 0));
  const lastProjectedRef = useRef<ProjectedRacks | null>(null);
  const cabinetGroupRef = useRef<THREE.Group>(null);
  const pulloutElapsedRef = useRef(0);
  const swapAnimRef = useRef<{ active: boolean; elapsed: number; from: RackId; to: RackId }>({
    active: false,
    elapsed: 0,
    from: "top",
    to: "bottom",
  });

  const isOverhead = phase === "overhead";
  const isPullout = phase === "pullout";
  const isWashing = phase === "washing";
  const doorClosed = isWashing || phase === "score";

  const topTargetZ = isOverhead
    ? activeRack === "top"
      ? RACK_PULL_OUT_Z
      : 4
    : isPullout
      ? RACK_PULL_OUT_Z
      : isWashing || phase === "score"
        ? 0
        : 4;

  const bottomTargetZ = isOverhead
    ? activeRack === "bottom"
      ? RACK_PULL_OUT_Z
      : 4
    : isWashing || phase === "score"
      ? 0
      : 4;

  useEffect(() => {
    if (phase === "pullout") {
      pulloutElapsedRef.current = 0;
    }
  }, [phase]);

  useEffect(() => {
    if (swappingRack && swapTargetRack) {
      swapAnimRef.current = {
        active: true,
        elapsed: 0,
        from: swapTargetRack === "bottom" ? "top" : "bottom",
        to: swapTargetRack,
      };
    } else if (!swappingRack) {
      swapAnimRef.current.active = false;
    }
  }, [swappingRack, swapTargetRack]);

  useFrame((state, delta) => {
    const t = Math.min(1, delta * 9);
    const dt = Math.min(0.05, delta);
    // Demand frameloop: any branch that is still animating asks for one more frame.
    let keepRendering = false;

    // 1. Continuous 1-shot initial pullout (920 ms):
    // Stays in the looking-down-over-the-open-dishwasher perspective as the top rack literally slides out
    // toward the viewer (z: 4 -> RACK_PULL_OUT_Z) and settles seamlessly into overhead play framing.
    if (isPullout) {
      const DURATION = 0.92;
      pulloutElapsedRef.current = Math.min(DURATION, pulloutElapsedRef.current + dt);
      const p = pulloutElapsedRef.current / DURATION;
      const easeOut = 1 - Math.pow(1 - p, 3);
      const smooth = p * p * (3 - 2 * p);

      const overheadFit = computeOverheadCameraFit(
        size.width,
        size.height,
        40,
        overheadAngle,
        TOP_FLOOR_Y,
        RACK_PULL_OUT_Z,
      );
      const startPos = SCRATCH_START_POS.set(0, 122, 84);
      const startTarget = SCRATCH_START_TARGET.set(0, 26, 32);
      const endPos = SCRATCH_END_POS.set(...overheadFit.pos);
      const endTarget = SCRATCH_END_TARGET.set(...overheadFit.target);

      if (topRackRef.current) {
        topRackRef.current.position.z = THREE.MathUtils.lerp(4, RACK_PULL_OUT_Z, easeOut);
      }
      if (bottomRackRef.current) {
        bottomRackRef.current.position.z = 4;
      }

      camera.position.copy(startPos).lerp(endPos, smooth);
      lookTargetRef.current.copy(startTarget).lerp(endTarget, smooth);
      camera.lookAt(lookTargetRef.current);
      if (pulloutElapsedRef.current < DURATION) state.invalidate();
      return;
    }

    // 2. Continuous over-the-dishwasher rack switch (960 ms):
    // First half (0..0.45): current rack (with its dishes) pushes back into the open dishwasher.
    // Second half (0.45..1.0): target rack (with its dishes) pulls out and settles into play framing.
    if (isOverhead && swapAnimRef.current.active) {
      const DURATION = 0.96;
      swapAnimRef.current.elapsed = Math.min(DURATION, swapAnimRef.current.elapsed + dt);
      const p = swapAnimRef.current.elapsed / DURATION;
      const { from, to } = swapAnimRef.current;

      const fromFit = computeOverheadCameraFit(size.width, size.height, 40, overheadAngle, rackFloorY(from), RACK_PULL_OUT_Z);
      const toFit = computeOverheadCameraFit(size.width, size.height, 40, overheadAngle, rackFloorY(to), RACK_PULL_OUT_Z);
      const midPos = SCRATCH_MID_POS.set(0, 124, 88);
      const midTarget = SCRATCH_MID_TARGET.set(0, 22, 34);

      const fromRef = from === "top" ? topRackRef.current : bottomRackRef.current;
      const toRef = to === "top" ? topRackRef.current : bottomRackRef.current;

      if (p < 0.45) {
        const s = p / 0.45;
        const e = s * s * (3 - 2 * s);
        if (fromRef) fromRef.position.z = THREE.MathUtils.lerp(RACK_PULL_OUT_Z, 4, e);
        if (toRef) toRef.position.z = 4;
        camera.position.set(...fromFit.pos).lerp(midPos, e);
        lookTargetRef.current.set(...fromFit.target).lerp(midTarget, e);
        camera.lookAt(lookTargetRef.current);
      } else {
        const s = (p - 0.45) / 0.55;
        const e = 1 - Math.pow(1 - s, 3);
        const camE = s * s * (3 - 2 * s);
        if (fromRef) fromRef.position.z = 4;
        if (toRef) toRef.position.z = THREE.MathUtils.lerp(4, RACK_PULL_OUT_Z, e);
        const endPos = SCRATCH_END_POS.set(...toFit.pos);
        const endTarget = SCRATCH_END_TARGET.set(...toFit.target);
        camera.position.copy(midPos).lerp(endPos, camE);
        lookTargetRef.current.copy(midTarget).lerp(endTarget, camE);
        camera.lookAt(lookTargetRef.current);
      }
      if (swapAnimRef.current.elapsed < DURATION) state.invalidate();
      return;
    }

    if (topRackRef.current) {
      const rack = topRackRef.current;
      rack.position.z = lerpSnap(rack.position.z, topTargetZ, t, SETTLE_EPS_CM);
      if (rack.position.z !== topTargetZ) keepRendering = true;
    }
    if (bottomRackRef.current) {
      const rack = bottomRackRef.current;
      rack.position.z = lerpSnap(rack.position.z, bottomTargetZ, t, SETTLE_EPS_CM);
      if (rack.position.z !== bottomTargetZ) keepRendering = true;
    }

    // Compute responsive camera distance so the 52cm rack fits cleanly on portrait phones (390x844) AND desktop
    const aspect = size.width / Math.max(1, size.height);
    const portraitScale = aspect < 0.72 ? 0.72 / Math.max(0.42, aspect) : 1.0;

    const desiredPos = SCRATCH_DESIRED_POS;
    const desiredTarget = SCRATCH_DESIRED_TARGET;

    if (isOverhead) {
      const fy = rackFloorY(activeRack);
      const fit = computeOverheadCameraFit(
        size.width,
        size.height,
        40,
        overheadAngle,
        fy,
        RACK_PULL_OUT_Z,
      );
      desiredPos.set(...fit.pos);
      desiredTarget.set(...fit.target);
    } else if (phase === "start") {
      desiredTarget.set(0, 34, 4);
      desiredPos.set(0, 42, 134 * portraitScale);
    } else if (phase === "transition" && transitionSample) {
      const topPad = size.height < 600 ? 86 : 108;
      const bottomPad = 124;
      const fit = computeFrontCameraFit(size.width, size.height, 40, topPad, bottomPad);
      const startPos = SCRATCH_START_POS.set(0, 34, 126 * portraitScale);
      const startTarget = SCRATCH_START_TARGET.set(0, 31, 10);
      const endPos = SCRATCH_END_POS.set(...fit.pos);
      const endTarget = SCRATCH_END_TARGET.set(...fit.target);
      desiredPos.copy(startPos).lerp(endPos, transitionSample.diveProgress);
      desiredTarget.copy(startTarget).lerp(endTarget, transitionSample.diveProgress);
      if ("fov" in camera) {
        const pc = camera as THREE.PerspectiveCamera;
        if (Math.abs(pc.fov - transitionSample.cameraFov) > 0.05) {
          pc.fov = transitionSample.cameraFov;
          pc.updateProjectionMatrix();
        }
      }
      camera.position.copy(desiredPos);
      lookTargetRef.current.copy(desiredTarget);
      camera.lookAt(lookTargetRef.current);
      return;
    } else if (phase === "front" || phase === "inventory") {
      if ("fov" in camera) {
        const pc = camera as THREE.PerspectiveCamera;
        if (Math.abs(pc.fov - 40) > 0.05) {
          pc.fov = 40;
          pc.updateProjectionMatrix();
        }
      }
      const topPad = size.height < 600 ? 86 : 108;
      const bottomPad = 124;
      const fit = computeFrontCameraFit(size.width, size.height, 40, topPad, bottomPad);
      desiredPos.set(...fit.pos);
      desiredTarget.set(...fit.target);
    } else {
      desiredTarget.set(0, 31, 4);
      desiredPos.set(0, 38, 128 * portraitScale);
    }

    if (!lerpSnapVec(camera.position, desiredPos, t, SETTLE_EPS_CM)) keepRendering = true;
    if (!lerpSnapVec(lookTargetRef.current, desiredTarget, t, SETTLE_EPS_CM)) keepRendering = true;
    camera.lookAt(lookTargetRef.current);

    if (phase === "front" && onProjectedRacks) {
      camera.updateMatrixWorld();
      const topZ = topRackRef.current ? topRackRef.current.position.z : topTargetZ;
      const bottomZ = bottomRackRef.current ? bottomRackRef.current.position.z : bottomTargetZ;
      const projected: ProjectedRacks = {
        top: projectRackOutline("top", TOP_FLOOR_Y, topZ, camera, size.width, size.height, 5),
        bottom: projectRackOutline("bottom", BOTTOM_FLOOR_Y, bottomZ, camera, size.width, size.height, 5),
      };
      if (projectedRacksChanged(lastProjectedRef.current, projected)) {
        lastProjectedRef.current = projected;
        onProjectedRacks(projected);
      }
    } else if (lastProjectedRef.current !== null && onProjectedRacks) {
      lastProjectedRef.current = null;
      onProjectedRacks(null);
    }
    if (keepRendering) state.invalidate();
  });

  // Global pointer tracking while dragging a dish from the bottom tray onto the 3D rack
  // Hold-and-drag detection (7 px threshold) on already-placed dishes in the active rack
  const pendingRackDragRef = useRef<{
    itemId: string;
    startX: number;
    startY: number;
    triggered: boolean;
  } | null>(null);
  const suppressNextClickRef = useRef(false);

  const findPlacedAtCell = useCallback(
    (rackId: RackId, cx: number, cz: number): GridPlacement | null => {
      // Check guests first (topmost), then hosts
      const onRack = placements
        .filter((p) => p.rack === rackId)
        .sort((a, b) => (a.hostItemId ? 0 : 1) - (b.hostItemId ? 0 : 1));
      for (const p of onRack) {
        const it = itemMap.get(p.itemId);
        if (!it) continue;
        const fp = getFootprint(it.archetype, p.orientationId);
        for (const c of fp.cells) {
          if (p.x + c.dx === cx && p.z + c.dz === cz) return p;
        }
      }
      return null;
    },
    [placements, itemMap],
  );

  // Drag-to-relocate while the orientation wheel is open: the selected dish is a ghost,
  // so grabbing the rack and dragging moves its edit anchor instead of placing it.
  const pendingEditDragRef = useRef<{ startX: number; startY: number; moved: boolean } | null>(null);
  const editDragCellRef = useRef<((clientX: number, clientY: number) => { x: number; z: number } | null) | null>(null);
  const onMoveEditAnchorRef = useRef(onMoveEditAnchor);
  useEffect(() => {
    onMoveEditAnchorRef.current = onMoveEditAnchor;
  }, [onMoveEditAnchor]);

  useEffect(() => {
    if (!isOverhead) return;
    const onMove = (e: PointerEvent) => {
      const pending = pendingEditDragRef.current;
      if (!pending) return;
      if (!pending.moved) {
        if (!exceededDragThreshold(pending.startX, pending.startY, e.clientX, e.clientY, DRAG_THRESHOLD_PX)) return;
        pending.moved = true;
      }
      const cell = editDragCellRef.current?.(e.clientX, e.clientY);
      if (cell) onMoveEditAnchorRef.current?.(cell);
    };
    const onUp = () => {
      const pending = pendingEditDragRef.current;
      pendingEditDragRef.current = null;
      if (pending?.moved) {
        suppressNextClickRef.current = true;
        window.setTimeout(() => {
          suppressNextClickRef.current = false;
        }, 350);
      }
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, [isOverhead]);

  const handlePlacedDishPointerDown = useCallback(
    (itemId: string, e: ThreeEvent<PointerEvent>) => {
      if (!isOverhead) return;
      pendingRackDragRef.current = {
        itemId,
        startX: e.nativeEvent.clientX,
        startY: e.nativeEvent.clientY,
        triggered: false,
      };
    },
    [isOverhead],
  );

  useEffect(() => {
    if (!isOverhead) {
      pendingRackDragRef.current = null;
      return;
    }
    const onMove = (e: PointerEvent) => {
      const pending = pendingRackDragRef.current;
      if (!pending || pending.triggered) return;
      if (exceededDragThreshold(pending.startX, pending.startY, e.clientX, e.clientY, DRAG_THRESHOLD_PX)) {
        pending.triggered = true;
        suppressNextClickRef.current = true;
        onBeginDragPlaced(pending.itemId);
      }
    };
    const onUp = () => {
      const pending = pendingRackDragRef.current;
      pendingRackDragRef.current = null;
      if (pending?.triggered) {
        window.setTimeout(() => {
          suppressNextClickRef.current = false;
        }, 80);
      }
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, [isOverhead, onBeginDragPlaced]);

  useEffect(() => {
    if (!draggingItemId || !isOverhead) return;
    const item = itemMap.get(draggingItemId);
    if (!item || !selectedOrientationId) return;
    const fp = getFootprint(item.archetype, selectedOrientationId);
    const fy = rackFloorY(activeRack);
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -fy);
    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const hitPoint = new THREE.Vector3();

    const projectClient = (clientX: number, clientY: number): { x: number; z: number } | null => {
      const rect = gl.domElement.getBoundingClientRect();
      ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(ndc, camera);
      const hit = raycaster.ray.intersectPlane(plane, hitPoint);
      if (!hit) return null;
      const localX = hitPoint.x;
      const localZ = hitPoint.z - RACK_PULL_OUT_Z;
      if (
        localX < -RACK_HALF_W_CM - 3 ||
        localX > RACK_HALF_W_CM + 3 ||
        localZ < -RACK_HALF_D_CM - 3 ||
        localZ > RACK_HALF_D_CM + 3
      ) {
        return null;
      }
      return worldToAnchorCell(localX, localZ, fp);
    };

    const isPointInTray = (clientX: number, clientY: number): boolean => {
      const trayEl = document.querySelector('[data-sink-tray="true"]');
      if (!trayEl) return false;
      const r = trayEl.getBoundingClientRect();
      return clientX >= r.left && clientX <= r.right && clientY >= r.top - 8 && clientY <= r.bottom;
    };

    const handleMove = (e: PointerEvent) => {
      if (isPointInTray(e.clientX, e.clientY)) {
        onDragOverTrayChange?.(true);
        onHoverCell(null);
        return;
      }
      onDragOverTrayChange?.(false);
      const cell = projectClient(e.clientX, e.clientY);
      onHoverCell(cell);
    };

    const handleUp = (e: PointerEvent) => {
      onDragOverTrayChange?.(false);
      if (isPointInTray(e.clientX, e.clientY)) {
        onFinishDragToTray();
        return;
      }
      const cell = projectClient(e.clientX, e.clientY);
      if (cell) {
        onFinishDragAtCell(cell.x, cell.z);
      } else {
        onFinishDragOffRack();
      }
    };

    window.addEventListener("pointermove", handleMove, { passive: true });
    window.addEventListener("pointerup", handleUp);
    window.addEventListener("pointercancel", handleUp);
    return () => {
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerup", handleUp);
      window.removeEventListener("pointercancel", handleUp);
    };
  }, [
    draggingItemId,
    isOverhead,
    itemMap,
    selectedOrientationId,
    activeRack,
    camera,
    gl.domElement,
    onHoverCell,
    onFinishDragAtCell,
    onFinishDragToTray,
    onFinishDragOffRack,
    onDragOverTrayChange,
  ]);

  useEffect(() => {
    if (!selectedItem || !selectedOrientationId) {
      editDragCellRef.current = null;
      return;
    }
    const fp = getFootprint(selectedItem.archetype, selectedOrientationId);
    const fy = rackFloorY(activeRack);
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -fy);
    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const hitPoint = new THREE.Vector3();
    editDragCellRef.current = (clientX, clientY) => {
      const rect = gl.domElement.getBoundingClientRect();
      ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(ndc, camera);
      const hit = raycaster.ray.intersectPlane(plane, hitPoint);
      if (!hit) return null;
      const localX = hitPoint.x;
      const localZ = hitPoint.z - RACK_PULL_OUT_Z;
      if (
        localX < -RACK_HALF_W_CM - 3 ||
        localX > RACK_HALF_W_CM + 3 ||
        localZ < -RACK_HALF_D_CM - 3 ||
        localZ > RACK_HALF_D_CM + 3
      ) {
        return null;
      }
      return worldToAnchorCell(localX, localZ, fp);
    };
    return () => {
      editDragCellRef.current = null;
    };
  }, [selectedItem, selectedOrientationId, activeRack, camera, gl.domElement]);

  // Compute highlighted cells for the active rack
  const highlightedCells = useMemo(() => {
    if (!isOverhead || !selectedItem || !selectedOrientationId) {
      return { green: [] as string[], purple: [] as string[], gold: [] as string[] };
    }
    const fp = getFootprint(selectedItem.archetype, selectedOrientationId);
    const green = new Set<string>();
    const purple = new Set<string>();
    const gold = new Set<string>();

    for (const a of validAnchors) {
      const targetSet = a.hostItemId || a.nestedGuestIds?.length ? purple : a.isCrevice ? gold : green;
      for (const c of fp.cells) {
        targetSet.add(`${a.x + c.dx},${a.z + c.dz}`);
      }
    }
    // Remove overlaps so purple/gold take visual priority over green
    for (const k of purple) {
      green.delete(k);
      gold.delete(k);
    }
    for (const k of gold) {
      green.delete(k);
    }
    return {
      green: Array.from(green),
      purple: Array.from(purple),
      gold: Array.from(gold),
    };
  }, [isOverhead, selectedItem, selectedOrientationId, validAnchors]);

  // Resolve ghost preview when hovering or dragging
  const ghostPreview = useMemo(() => {
    if (!isOverhead || !selectedItem || !selectedOrientationId) return null;
    if (!hoverCell || !draggingItemId) {
      // Always-on ghost. While a dish is selected but not being dragged, it stays at its
      // edit anchor (idlePreview) instead of following the pointer; only a real drag moves it.
      if (!idlePreview || draggingItemId) return null;
      return {
        x: idlePreview.x,
        z: idlePreview.z,
        fp: getFootprint(selectedItem.archetype, selectedOrientationId),
        kind: idlePreview.kind,
      };
    }
    const fp = getFootprint(selectedItem.archetype, selectedOrientationId);
    const resolved = resolveTapAnchor(
      hoverCell.x,
      hoverCell.z,
      selectedItem,
      selectedOrientationId,
      validAnchors,
    );
    if (resolved) {
      return {
        x: resolved.x,
        z: resolved.z,
        fp,
        kind: resolved.hostItemId || resolved.nestedGuestIds?.length
          ? ("nest" as const)
          : resolved.isCrevice
            ? ("crevice" as const)
            : ("valid" as const),
      };
    }
    return {
      x: hoverCell.x,
      z: hoverCell.z,
      fp,
      kind: "invalid" as const,
    };
  }, [isOverhead, selectedItem, selectedOrientationId, hoverCell, validAnchors, idlePreview, draggingItemId]);

  // Check which hosts currently have a nested guest OR are being hovered by a nestable dish
  const translucentHostIds = useMemo(() => {
    const ids = new Set<string>();
    for (const p of placements) {
      if (p.hostItemId) ids.add(p.hostItemId);
    }
    if (isOverhead && validAnchors.some((a) => a.hostItemId)) {
      for (const a of validAnchors) {
        if (a.hostItemId) ids.add(a.hostItemId);
      }
    }
    return ids;
  }, [placements, isOverhead, validAnchors]);

  const projectEventToFloor = (e: ThreeEvent<PointerEvent | MouseEvent>, fy: number) => {
    const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -fy);
    const hit = new THREE.Vector3();
    if (!e.ray.intersectPlane(floorPlane, hit)) return worldToCell(e.point.x, e.point.z - RACK_PULL_OUT_Z);
    return worldToCell(hit.x, hit.z - RACK_PULL_OUT_Z);
  };

  const handleRackPointerMove = (rackId: RackId, e: ThreeEvent<PointerEvent>) => {
    if (!isOverhead || rackId !== activeRack || draggingItemId) return;
    e.stopPropagation();
    onHoverCell(projectEventToFloor(e, rackFloorY(rackId)));
  };

  const handleRackClick = (rackId: RackId, e: ThreeEvent<MouseEvent>) => {
    if (!isOverhead || rackId !== activeRack) return;
    e.stopPropagation();
    const cell = projectEventToFloor(e, rackFloorY(rackId));
    onTapCell(cell.x, cell.z);
  };

  const renderRackInteractiveLayer = (rackId: RackId) => {
    if (!isOverhead || rackId !== activeRack) return null;
    const padY = 0.22;

    const blockedFp =
      blockedFeedback && blockedFeedback.rack === rackId
        ? (() => {
            const bi = itemMap.get(blockedFeedback.itemId);
            return bi ? { item: bi, fp: getFootprint(bi.archetype, blockedFeedback.orientationId) } : null;
          })()
        : null;

    return (
      <group>
        {/* Invisible raycast capture plane covering the 52x48cm rack for hover, tap-to-place, and generous placed-dish grab */}
        <mesh
          position={[0, 0.02, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          onPointerDown={(e) => {
            if (rackId !== activeRack) return;
            const cell = projectEventToFloor(e, rackFloorY(rackId));
            if (!cell) return;
            const hit = findPlacedAtCell(rackId, cell.x, cell.z);
            if (!hit) {
              if (selectedItem && !draggingItemId && onMoveEditAnchor) {
                pendingEditDragRef.current = {
                  startX: e.nativeEvent.clientX,
                  startY: e.nativeEvent.clientY,
                  moved: false,
                };
              }
              return;
            }
            const canNestHere =
              Boolean(selectedItem) && validAnchors.some((a) => a.hostItemId === hit.itemId || a.nestedGuestIds?.includes(hit.itemId));
            if (!canNestHere) {
              e.stopPropagation();
              handlePlacedDishPointerDown(hit.itemId, e);
            }
          }}
          onPointerMove={(e) => {
            if (selectedItem) handleRackPointerMove(rackId, e);
          }}
          onPointerOut={() => {
            if (!draggingItemId) onHoverCell(null);
          }}
          onClick={(e) => {
            if (suppressNextClickRef.current) return;
            const cell = projectEventToFloor(e, rackFloorY(rackId));
            if (cell && rackId === activeRack) {
              const hit = findPlacedAtCell(rackId, cell.x, cell.z);
              const canNestHere =
                hit && Boolean(selectedItem) && validAnchors.some((a) => a.hostItemId === hit.itemId || a.nestedGuestIds?.includes(hit.itemId));
              if (hit && !canNestHere) {
                e.stopPropagation();
                onPickupItem(hit.itemId);
                return;
              }
            }
            if (selectedItem) handleRackClick(rackId, e);
          }}
        >
          <planeGeometry args={[GRID_COLS * UNIT_CM, GRID_ROWS * UNIT_CM]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>

        {/* Glowing green valid slots */}
        {highlightedCells.green.map((k) => {
          const [cx, cz] = k.split(",").map(Number);
          return (
            <CellPad
              key={`g-${k}`}
              x={cellCenterX(cx)}
              z={cellCenterZ(cz)}
              y={padY}
              color="#52d669"
              opacity={0.42}
            />
          );
        })}

        {/* Gold crevice lane slots */}
        {highlightedCells.gold.map((k) => {
          const [cx, cz] = k.split(",").map(Number);
          return (
            <CellPad
              key={`c-${k}`}
              x={cellCenterX(cx)}
              z={cellCenterZ(cz)}
              y={padY + 0.03}
              color="#f6b93b"
              opacity={0.62}
            />
          );
        })}

        {/* Purple nesting cavity slots */}
        {highlightedCells.purple.map((k) => {
          const [cx, cz] = k.split(",").map(Number);
          return (
            <CellPad
              key={`p-${k}`}
              x={cellCenterX(cx)}
              z={cellCenterZ(cz)}
              y={padY + 0.06}
              color="#9b6bff"
              opacity={0.68}
            />
          );
        })}

        {/* Live hover / drag footprint outline & 3D ghost dish */}
        {ghostPreview && selectedItem && (
          <group>
            {ghostPreview.fp.cells.map((c, idx) => {
              const wx = ghostPreview.x + c.dx;
              const wz = ghostPreview.z + c.dz;
              if (wx < 0 || wx >= GRID_COLS || wz < 0 || wz >= GRID_ROWS) return null;
              return (
                <GhostCellPad
                  key={`gh-${idx}`}
                  x={cellCenterX(wx)}
                  z={cellCenterZ(wz)}
                  y={padY + 0.16}
                  kind={ghostPreview.kind}
                />
              );
            })}
            <GridDishMesh
              item={selectedItem}
              footprint={ghostPreview.fp}
              position={[cellCenterX(ghostPreview.x), 0.2 + computeDishSeatYCm(ghostPreview.fp, ghostPreview.x, ghostPreview.z, racks[rackId], placements, itemMap, selectedItem?.id), cellCenterZ(ghostPreview.z)]}
              ghost={ghostPreview.kind}
            />
          </group>
        )}

        {/* Blocked drop red flash + wobble */}
        {blockedFeedback && blockedFp && (
          <group key={blockedFeedback.ts}>
            {blockedFp.fp.cells.map((c, idx) => {
              const wx = blockedFeedback.x + c.dx;
              const wz = blockedFeedback.z + c.dz;
              if (wx < 0 || wx >= GRID_COLS || wz < 0 || wz >= GRID_ROWS) return null;
              return (
                <CellPad
                  key={`blk-${idx}`}
                  x={cellCenterX(wx)}
                  z={cellCenterZ(wz)}
                  y={padY + 0.16}
                  color="#ef4444"
                  opacity={0.82}
                />
              );
            })}
            <GridDishMesh
              item={blockedFp.item}
              footprint={blockedFp.fp}
              position={[cellCenterX(blockedFeedback.x), 0.2, cellCenterZ(blockedFeedback.z)]}
              ghost="invalid"
              wobble
            />
            {/* Ghosted spray arm above bottom rack when spray arm is blocked (§14) */}
            {blockedFeedback.code === "SPRAY_ARM_BLOCKED" && rackId === "bottom" && (
              <mesh position={[0, 26.5, 0]} rotation={[0, 0.55, 0]}>
                <boxGeometry args={[42, 1.4, 3.6]} />
                <meshStandardMaterial color="#8ba3b3" transparent opacity={0.55} />
              </mesh>
            )}
          </group>
        )}
      </group>
    );
  };

  // Compute tine post keys covered by placed hollow dishes so prongs never visibly poke through a saucepan or bowl
  const coveredPostKeysByRack = useMemo(() => {
    const out: Record<RackId, Set<string>> = { top: new Set(), bottom: new Set() };
    for (const p of placements) {
      if (p.hostItemId) continue;
      const item = itemMap.get(p.itemId);
      if (!item) continue;
      const fp = getFootprint(item.archetype, p.orientationId);
      if (fp.prongMode !== "hollow") continue;
      const cells = fp.cells.filter((c) => c.yMinCm < 5.2).map((c) => ({ x: p.x + c.dx, z: p.z + c.dz }));
      const set = new Set(cells.map((c) => `${c.x},${c.z}`));
      const minX = Math.min(...cells.map((c) => c.x));
      const maxX = Math.max(...cells.map((c) => c.x));
      const minZ = Math.min(...cells.map((c) => c.z));
      const maxZ = Math.max(...cells.map((c) => c.z));
      const cx = (cellCenterX(minX) + cellCenterX(maxX)) / 2;
      const cz = (cellCenterZ(minZ) + cellCenterZ(maxZ)) / 2;
      const rx = ((maxX - minX + 1) * UNIT_CM) / 2;
      const rz = ((maxZ - minZ + 1) * UNIT_CM) / 2;
      for (const c of cells) {
        for (const [ix, iz] of [
          [c.x, c.z],
          [c.x - 1, c.z],
          [c.x, c.z - 1],
          [c.x - 1, c.z - 1],
        ]) {
          let adj = 0;
          if (set.has(`${ix},${iz}`)) adj++;
          if (set.has(`${ix + 1},${iz}`)) adj++;
          if (set.has(`${ix},${iz + 1}`)) adj++;
          if (set.has(`${ix + 1},${iz + 1}`)) adj++;
          const px = cellCenterX(ix) + UNIT_CM / 2;
          const pz = cellCenterZ(iz) + UNIT_CM / 2;
          const normDistSq = ((px - cx) / rx) ** 2 + ((pz - cz) / rz) ** 2;
          if (adj >= 2 || normDistSq <= 1.15) {
            out[p.rack].add(`${px.toFixed(1)},${pz.toFixed(1)}`);
          }
        }
      }
    }
    return out;
  }, [placements, itemMap]);

  const renderPlacedDishes = (rackId: RackId) =>
    placements
      .filter((p) => p.rack === rackId)
      .map((p) => {
        const item = itemMap.get(p.itemId);
        if (!item) return null;
        const fp = getFootprint(item.archetype, p.orientationId);
        const canReceiveSelectedNest =
          isOverhead &&
          rackId === activeRack &&
          Boolean(selectedItem) &&
          validAnchors.some((a) => a.hostItemId === p.itemId || a.nestedGuestIds?.includes(p.itemId));

        return (
          <GridDishMesh
            key={p.itemId}
            item={item}
            footprint={fp}
            position={[cellCenterX(p.x), 0.05 + computeDishSeatYCm(fp, p.x, p.z, racks[rackId], placements, itemMap, p.itemId, p.hostItemId), cellCenterZ(p.z)]}
            translucentHost={translucentHostIds.has(p.itemId)}
            onPointerDown={
              isOverhead && rackId === activeRack && !canReceiveSelectedNest
                ? (e) => handlePlacedDishPointerDown(p.itemId, e)
                : undefined
            }
            onClick={
              isOverhead && rackId === activeRack
                ? () => {
                    if (suppressNextClickRef.current) return;
                    if (canReceiveSelectedNest) {
                      onTapCell(p.x, p.z);
                      return;
                    }
                    onPickupItem(p.itemId);
                  }
                : undefined
            }
          />
        );
      });

  return (
    <>
      <color attach="background" args={[isOverhead ? "#1b8781" : "#22a69e"]} />
      <ShadowMapUpdater />
      <ambientLight intensity={0.78} />
      <directionalLight
        position={[32, 95, 58]}
        intensity={1.15}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-65}
        shadow-camera-right={65}
        shadow-camera-top={65}
        shadow-camera-bottom={-65}
      />
      <directionalLight position={[-40, 50, 30]} intensity={0.35} color="#d9fbff" />

      {/* Cabinet visible in front / start / washing / score views */}
      <group ref={cabinetGroupRef}>
        <DishwasherCabinet doorClosed={doorClosed} doorAngleDegOverride={phase === 'transition' && transitionSample ? transitionSample.doorAngleDeg : null} />
      </group>

      {/* Top Rack (y = 36 cm) — carries the middle spray arm mounted underneath (§14) */}
      <group ref={topRackRef} position={[0, TOP_FLOOR_Y, topTargetZ]}>
        <WireRack
          spec={racks.top}
          coveredPostKeys={coveredPostKeysByRack.top}
          withSprayArmUnder
          spinningSprayArm={isWashing}
        >
          {renderPlacedDishes("top")}
          {renderRackInteractiveLayer("top")}
        </WireRack>
      </group>

      {/* Bottom Rack (y = 3.2 cm) */}
      <group ref={bottomRackRef} position={[0, BOTTOM_FLOOR_Y, bottomTargetZ]}>
        <WireRack spec={racks.bottom} showFoldedBackRight>
          {renderPlacedDishes("bottom")}
          {renderRackInteractiveLayer("bottom")}
        </WireRack>
      </group>
    </>
  );
}

export function GridDishwasherScene(props: GridDishwasherSceneProps) {
  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        touchAction: "none",
        zIndex: 0,
      }}
    >
      <Canvas
        style={{ touchAction: "none" }}
        shadows
        frameloop="demand"
        dpr={[1, 1.5]}
        camera={{ fov: 40, near: 1, far: 450, position: [0, 44, 118] }}
        gl={{ antialias: true, powerPreference: "default" }}
      >
        <InvalidateOnCommit />
        <SceneContent {...props} />
      </Canvas>
    </div>
  );
}
