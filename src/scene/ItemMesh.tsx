import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import {
  BAKING_SHEET,
  BOWL,
  DINNER_PLATE,
  DISHWASHER,
  MUG,
  RAMEKIN,
  SAUCEPAN,
  SILVERWARE,
  SKILLET,
  SMALL_PLATE,
  TALL_GLASS,
  VOXEL_CM,
  applyM3,
  getMask,
  getPoseMatrix,
  isSaucepanMouthUp,
  type GridCoord,
  type ItemArchetype,
  type Vec3,
} from "../engine";

export type ItemVisualMode = "placed" | "ghostValid" | "ghostWarn" | "ghostInvalid";

export interface ItemMeshProps {
  itemId: string;
  archetype: ItemArchetype;
  orientation: string;
  pivot: Vec3;
  anchor?: GridCoord | null;
  mode: ItemVisualMode;
  sprayBlocked?: boolean;
  selected?: boolean;
  voxelXRay?: boolean;
  onSelect?: (itemId: string) => void;
}

const geoCache = new Map<string, THREE.BufferGeometry>();
function cachedGeo(key: string, build: () => THREE.BufferGeometry): THREE.BufferGeometry {
  let g = geoCache.get(key);
  if (!g) {
    g = build();
    geoCache.set(key, g);
  }
  return g;
}

function buildLatheVessel(
  rOuterBot: number,
  rOuterTop: number,
  height: number,
  wall: number,
  base: number,
  upsideDown: boolean,
): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [];
  if (upsideDown) {
    const riBot = Math.max(0.2, rOuterBot - wall);
    const riTop = Math.max(0.2, rOuterTop - wall);
    const yInner = Math.max(0.2, height - base);
    pts.push(new THREE.Vector2(0, yInner));
    pts.push(new THREE.Vector2(riTop, yInner));
    pts.push(new THREE.Vector2(riBot, 0));
    pts.push(new THREE.Vector2(rOuterBot, 0));
    pts.push(new THREE.Vector2(rOuterTop, height));
    pts.push(new THREE.Vector2(0, height));
  } else {
    const riBot = Math.max(0.2, rOuterBot - wall);
    const riTop = Math.max(0.2, rOuterTop - wall);
    pts.push(new THREE.Vector2(0, 0));
    pts.push(new THREE.Vector2(rOuterBot, 0));
    pts.push(new THREE.Vector2(rOuterTop, height));
    pts.push(new THREE.Vector2(riTop, height));
    pts.push(new THREE.Vector2(riBot, base));
    pts.push(new THREE.Vector2(0, base));
  }
  const g = new THREE.LatheGeometry(pts, 36);
  g.computeVertexNormals();
  return g;
}

function buildBowlGeo(): THREE.BufferGeometry {
  const { radius: R, height: H, wall, footRadius } = BOWL;
  const pts: THREE.Vector2[] = [];
  const steps = 10;
  pts.push(new THREE.Vector2(0, H - wall));
  for (let i = steps; i >= 0; i--) {
    const t = i / steps;
    const y = t * (H - wall);
    const r = Math.max(0.2, R + (footRadius - R) * Math.pow(t, 1.15) - wall);
    pts.push(new THREE.Vector2(r, y));
  }
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const y = t * H;
    const r = R + (footRadius - R) * Math.pow(t, 1.15);
    pts.push(new THREE.Vector2(r, y));
  }
  pts.push(new THREE.Vector2(0, H));
  const g = new THREE.LatheGeometry(pts, 36);
  g.computeVertexNormals();
  return g;
}

function buildPlateGeo(radius: number, thickness: number): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(radius * 0.65, 0),
    new THREE.Vector2(radius, thickness * 0.65),
    new THREE.Vector2(radius, thickness),
    new THREE.Vector2(radius * 0.72, thickness * 0.72),
    new THREE.Vector2(0, thickness * 0.55),
  ];
  const g = new THREE.LatheGeometry(pts, 40);
  g.computeVertexNormals();
  return g;
}

function materialProps(mode: ItemVisualMode, baseColor: string, metalness: number, roughness: number, sprayBlocked?: boolean) {
  if (mode === "ghostValid") {
    return {
      color: "#22c55e",
      emissive: "#15803d",
      emissiveIntensity: 0.35,
      metalness: 0.1,
      roughness: 0.4,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    };
  }
  if (mode === "ghostWarn") {
    return {
      color: "#ef4444",
      emissive: "#dc2626",
      emissiveIntensity: 0.55,
      metalness: 0.1,
      roughness: 0.35,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
    };
  }
  if (mode === "ghostInvalid") {
    return {
      color: "#f43f5e",
      emissive: "#9f1239",
      emissiveIntensity: 0.45,
      metalness: 0.05,
      roughness: 0.5,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    };
  }
  return {
    color: sprayBlocked ? "#fca5a5" : baseColor,
    emissive: sprayBlocked ? "#dc2626" : "#000000",
    emissiveIntensity: sprayBlocked ? 0.32 : 0,
    metalness,
    roughness,
    transparent: false,
    opacity: 1,
    depthWrite: true,
  };
}

function CanonicalDish({
  archetype,
  mode,
  sprayBlocked,
}: {
  archetype: ItemArchetype;
  mode: ItemVisualMode;
  sprayBlocked?: boolean;
}) {
  const mat = (color: string, metalness: number, roughness: number) =>
    materialProps(mode, color, metalness, roughness, sprayBlocked);

  switch (archetype) {
    case "saucepan": {
      const bodyGeo = cachedGeo("saucepan", () =>
        buildLatheVessel(SAUCEPAN.radius, SAUCEPAN.radius * 0.97, SAUCEPAN.height, SAUCEPAN.wall, SAUCEPAN.baseThickness, true),
      );
      return (
        <group>
          <mesh geometry={bodyGeo} castShadow receiveShadow>
            <meshStandardMaterial {...mat("#cbd5e1", 0.78, 0.28)} />
          </mesh>
          <mesh
            position={[0, 0.3 + SAUCEPAN.handleThickness / 2, SAUCEPAN.radius - 0.5 + SAUCEPAN.handleLength / 2]}
            castShadow
          >
            <boxGeometry args={[SAUCEPAN.handleWidth, SAUCEPAN.handleThickness, SAUCEPAN.handleLength]} />
            <meshStandardMaterial {...mat("#1e293b", 0.15, 0.65)} />
          </mesh>
        </group>
      );
    }
    case "skillet": {
      const bodyGeo = cachedGeo("skillet", () =>
        buildLatheVessel(SKILLET.radius, SKILLET.radius * 0.92, SKILLET.height, SKILLET.wall, SKILLET.baseThickness, true),
      );
      return (
        <group>
          <mesh geometry={bodyGeo} castShadow receiveShadow>
            <meshStandardMaterial {...mat("#334155", 0.55, 0.45)} />
          </mesh>
          <mesh
            position={[0, 0.3 + SKILLET.handleThickness / 2, SKILLET.radius - 0.5 + SKILLET.handleLength / 2]}
            castShadow
          >
            <boxGeometry args={[SKILLET.handleWidth, SKILLET.handleThickness, SKILLET.handleLength]} />
            <meshStandardMaterial {...mat("#0f172a", 0.2, 0.6)} />
          </mesh>
        </group>
      );
    }
    case "bowl": {
      const geo = cachedGeo("bowl", buildBowlGeo);
      return (
        <mesh geometry={geo} castShadow receiveShadow>
          <meshStandardMaterial {...mat("#f8fafc", 0.06, 0.24)} />
        </mesh>
      );
    }
    case "smallPlate": {
      const geo = cachedGeo("smallPlate", () => buildPlateGeo(SMALL_PLATE.radius, SMALL_PLATE.thickness));
      return (
        <mesh geometry={geo} castShadow receiveShadow>
          <meshStandardMaterial {...mat("#fefce8", 0.05, 0.22)} />
        </mesh>
      );
    }
    case "dinnerPlate": {
      const geo = cachedGeo("dinnerPlate", () => buildPlateGeo(DINNER_PLATE.radius, DINNER_PLATE.thickness));
      return (
        <mesh geometry={geo} castShadow receiveShadow>
          <meshStandardMaterial {...mat("#f8fafc", 0.05, 0.2)} />
        </mesh>
      );
    }
    case "mug": {
      const bodyGeo = cachedGeo("mug", () =>
        buildLatheVessel(MUG.radius, MUG.radius, MUG.height, MUG.wall, MUG.baseThickness, false),
      );
      return (
        <group>
          <mesh geometry={bodyGeo} castShadow receiveShadow>
            <meshStandardMaterial {...mat("#38bdf8", 0.08, 0.25)} />
          </mesh>
          <mesh position={[MUG.radius + MUG.handleReach * 0.42, MUG.height * 0.52, 0]} castShadow>
            <torusGeometry args={[MUG.height * 0.24, MUG.handleWidth * 0.36, 12, 24, Math.PI]} />
            <meshStandardMaterial {...mat("#38bdf8", 0.08, 0.25)} />
          </mesh>
        </group>
      );
    }
    case "tallGlass": {
      const bodyGeo = cachedGeo("tallGlass", () =>
        buildLatheVessel(TALL_GLASS.radiusBottom, TALL_GLASS.radiusTop, TALL_GLASS.height, TALL_GLASS.wall, TALL_GLASS.baseThickness, false),
      );
      const base = mat("#bae6fd", 0.1, 0.1);
      return (
        <mesh geometry={bodyGeo} castShadow>
          <meshStandardMaterial
            {...base}
            transparent
            opacity={mode === "placed" ? 0.58 : base.opacity}
          />
        </mesh>
      );
    }
    case "bakingSheet": {
      const { width: W, depth: D, thickness: T } = BAKING_SHEET;
      return (
        <group>
          <mesh position={[0, T / 2, 0]} castShadow receiveShadow>
            <boxGeometry args={[W, T * 0.65, D]} />
            <meshStandardMaterial {...mat("#94a3b8", 0.72, 0.35)} />
          </mesh>
          <mesh position={[0, T * 0.7, D / 2 - 0.4]}>
            <boxGeometry args={[W, T * 0.6, 0.8]} />
            <meshStandardMaterial {...mat("#cbd5e1", 0.75, 0.3)} />
          </mesh>
          <mesh position={[0, T * 0.7, -D / 2 + 0.4]}>
            <boxGeometry args={[W, T * 0.6, 0.8]} />
            <meshStandardMaterial {...mat("#cbd5e1", 0.75, 0.3)} />
          </mesh>
        </group>
      );
    }
    case "ramekin": {
      const bodyGeo = cachedGeo("ramekin", () =>
        buildLatheVessel(RAMEKIN.radius, RAMEKIN.radius, RAMEKIN.height, RAMEKIN.wall, RAMEKIN.baseThickness, false),
      );
      return (
        <mesh geometry={bodyGeo} castShadow receiveShadow>
          <meshStandardMaterial {...mat("#fb923c", 0.08, 0.28)} />
        </mesh>
      );
    }
    case "silverware": {
      const { width: W, thickness: T, length: L } = SILVERWARE;
      return (
        <group>
          {[-0.65, 0, 0.65].map((ox, idx) => (
            <group key={idx} position={[ox * (W / 2.2), T / 2, 0]}>
              <mesh castShadow>
                <boxGeometry args={[0.5, 0.45, L * 0.72]} />
                <meshStandardMaterial {...mat("#e2e8f0", 0.85, 0.2)} />
              </mesh>
              <mesh position={[0, 0, L * 0.42]} castShadow>
                <cylinderGeometry args={[0.6, 0.35, 0.35, 12]} />
                <meshStandardMaterial {...mat("#e2e8f0", 0.85, 0.2)} />
              </mesh>
            </group>
          ))}
        </group>
      );
    }
  }
}

function VoxelOverlay({
  archetype,
  orientation,
  anchor,
}: {
  archetype: ItemArchetype;
  orientation: string;
  anchor: GridCoord;
}) {
  const mask = useMemo(() => getMask(archetype, orientation), [archetype, orientation]);
  const shellRef = useRef<THREE.InstancedMesh>(null);
  const cavityRef = useRef<THREE.InstancedMesh>(null);
  const origin = DISHWASHER.interior.min;

  useEffect(() => {
    const dummy = new THREE.Object3D();
    if (shellRef.current) {
      for (let i = 0; i < mask.shellCount; i++) {
        const gx = anchor[0] + mask.shell[i * 3];
        const gy = anchor[1] + mask.shell[i * 3 + 1];
        const gz = anchor[2] + mask.shell[i * 3 + 2];
        dummy.position.set(
          origin[0] + (gx + 0.5) * VOXEL_CM,
          origin[1] + (gy + 0.5) * VOXEL_CM,
          origin[2] + (gz + 0.5) * VOXEL_CM,
        );
        dummy.updateMatrix();
        shellRef.current.setMatrixAt(i, dummy.matrix);
      }
      shellRef.current.instanceMatrix.needsUpdate = true;
    }
    if (cavityRef.current) {
      for (let i = 0; i < mask.cavityCount; i++) {
        const gx = anchor[0] + mask.cavity[i * 3];
        const gy = anchor[1] + mask.cavity[i * 3 + 1];
        const gz = anchor[2] + mask.cavity[i * 3 + 2];
        dummy.position.set(
          origin[0] + (gx + 0.5) * VOXEL_CM,
          origin[1] + (gy + 0.5) * VOXEL_CM,
          origin[2] + (gz + 0.5) * VOXEL_CM,
        );
        dummy.updateMatrix();
        cavityRef.current.setMatrixAt(i, dummy.matrix);
      }
      cavityRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [anchor, mask, origin]);

  const boxSize = VOXEL_CM * 0.88;
  return (
    <group>
      {mask.shellCount > 0 && (
        <instancedMesh ref={shellRef} args={[undefined, undefined, mask.shellCount]} raycast={() => null}>
          <boxGeometry args={[boxSize, boxSize, boxSize]} />
          <meshStandardMaterial color="#3b82f6" transparent opacity={0.32} depthWrite={false} />
        </instancedMesh>
      )}
      {mask.cavityCount > 0 && (
        <instancedMesh ref={cavityRef} args={[undefined, undefined, mask.cavityCount]} raycast={() => null}>
          <boxGeometry args={[boxSize * 0.82, boxSize * 0.82, boxSize * 0.82]} />
          <meshStandardMaterial color="#f59e0b" transparent opacity={0.28} depthWrite={false} />
        </instancedMesh>
      )}
    </group>
  );
}

export function ItemMesh({
  itemId,
  archetype,
  orientation,
  pivot,
  anchor,
  mode,
  sprayBlocked,
  selected,
  voxelXRay,
  onSelect,
}: ItemMeshProps) {
  const outerRef = useRef<THREE.Group>(null);
  const rotRef = useRef<THREE.Group>(null);
  const targetPos = useRef(new THREE.Vector3(pivot[0], pivot[1], pivot[2]));
  const initialized = useRef(false);

  useEffect(() => {
    targetPos.current.set(pivot[0], pivot[1], pivot[2]);
    if (!initialized.current && outerRef.current) {
      outerRef.current.position.set(pivot[0], pivot[1] + (mode === "placed" ? 4 : 0), pivot[2]);
      initialized.current = true;
    }
  }, [pivot, mode]);

  const poseQuat = useMemo(() => {
    const m = getPoseMatrix(archetype, orientation);
    const mat4 = new THREE.Matrix4().set(
      m[0], m[1], m[2], 0,
      m[3], m[4], m[5], 0,
      m[6], m[7], m[8], 0,
      0, 0, 0, 1,
    );
    return new THREE.Quaternion().setFromRotationMatrix(mat4);
  }, [archetype, orientation]);

  useFrame((_, dt) => {
    const k = 1 - Math.exp(-Math.min(dt, 0.05) * 16);
    if (outerRef.current) {
      outerRef.current.position.lerp(targetPos.current, k);
    }
    if (rotRef.current) {
      rotRef.current.quaternion.slerp(poseQuat, k);
    }
  });

  const isMouthUpSaucepan = isSaucepanMouthUp(archetype, orientation);
  const mask = useMemo(() => getMask(archetype, orientation), [archetype, orientation]);
  const raisedHandlePos = useMemo<Vec3>(() => {
    const m = getPoseMatrix(archetype, orientation);
    const dir = applyM3(m, [0, 0, 1]);
    const attach = SAUCEPAN.radius - 0.5;
    return [
      dir[0] * attach,
      -mask.pivot[1] + SAUCEPAN.height + SAUCEPAN.mouthUpHandleRise / 2 - 0.5,
      dir[2] * attach,
    ];
  }, [archetype, orientation, mask.pivot]);
  const raisedHandleRotY = useMemo(() => {
    const m = getPoseMatrix(archetype, orientation);
    const dir = applyM3(m, [0, 0, 1]);
    return Math.abs(dir[0]) > 0.5 ? Math.PI / 2 : 0;
  }, [archetype, orientation]);
  const gizmoCenter = useMemo<Vec3>(
    () => [
      mask.centerCm[0] - mask.pivot[0],
      mask.centerCm[1] - mask.pivot[1],
      mask.centerCm[2] - mask.pivot[2],
    ],
    [mask.centerCm, mask.pivot],
  );
  const gizmoLen = useMemo(
    () => Math.max(7, Math.min(13, Math.max(mask.sizeCm[0], mask.sizeCm[1], mask.sizeCm[2]) * 0.55 + 3)),
    [mask.sizeCm],
  );

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    if (mode !== "placed" || !onSelect) return;
    e.stopPropagation();
    onSelect(itemId);
  };

  return (
    <group>
      <group
        ref={outerRef}
        onClick={handleClick}
        scale={selected ? 1.015 : 1}
      >
        <group ref={rotRef}>
          <CanonicalDish archetype={archetype} mode={mode} sprayBlocked={sprayBlocked} />
        </group>

        {isMouthUpSaucepan && (
          <mesh position={raisedHandlePos} rotation={[0, raisedHandleRotY, 0]} castShadow>
            <boxGeometry
              args={[SAUCEPAN.handleWidth, SAUCEPAN.mouthUpHandleRise + 1, SAUCEPAN.handleThickness]}
            />
            <meshStandardMaterial
              {...materialProps(mode, "#1e293b", 0.15, 0.65, sprayBlocked || mode === "ghostWarn")}
            />
          </mesh>
        )}

        {/* 3-axis center gizmo shown on the active ghost so X/Y/Z turns are immediately clear */}
        {mode !== "placed" && selected && (
          <group position={gizmoCenter}>
            <mesh raycast={() => null}>
              <sphereGeometry args={[0.55, 12, 12]} />
              <meshBasicMaterial color="#f8fafc" depthTest={false} />
            </mesh>
            {/* X axis (Red) */}
            <mesh rotation={[0, 0, -Math.PI / 2]} raycast={() => null}>
              <cylinderGeometry args={[0.14, 0.14, gizmoLen * 2, 8]} />
              <meshBasicMaterial color="#f87171" transparent opacity={0.9} depthTest={false} />
            </mesh>
            <mesh position={[gizmoLen, 0, 0]} rotation={[0, 0, -Math.PI / 2]} raycast={() => null}>
              <coneGeometry args={[0.5, 1.3, 10]} />
              <meshBasicMaterial color="#ef4444" depthTest={false} />
            </mesh>
            {/* Y axis (Green) */}
            <mesh raycast={() => null}>
              <cylinderGeometry args={[0.14, 0.14, gizmoLen * 2, 8]} />
              <meshBasicMaterial color="#4ade80" transparent opacity={0.9} depthTest={false} />
            </mesh>
            <mesh position={[0, gizmoLen, 0]} raycast={() => null}>
              <coneGeometry args={[0.5, 1.3, 10]} />
              <meshBasicMaterial color="#22c55e" depthTest={false} />
            </mesh>
            {/* Z axis (Blue) */}
            <mesh rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
              <cylinderGeometry args={[0.14, 0.14, gizmoLen * 2, 8]} />
              <meshBasicMaterial color="#60a5fa" transparent opacity={0.9} depthTest={false} />
            </mesh>
            <mesh position={[0, 0, gizmoLen]} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
              <coneGeometry args={[0.5, 1.3, 10]} />
              <meshBasicMaterial color="#3b82f6" depthTest={false} />
            </mesh>
          </group>
        )}
      </group>

      {voxelXRay && anchor && (
        <VoxelOverlay archetype={archetype} orientation={orientation} anchor={anchor} />
      )}
    </group>
  );
}
