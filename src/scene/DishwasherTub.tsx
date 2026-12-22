import { useMemo, useRef, type ReactNode } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { DISHWASHER, type RackId } from "../engine";
import type { WashPhase } from "../state/useGameState";

export const RACK_SLIDE_CM = 26;

interface WireRackProps {
  rackId: RackId;
  active: boolean;
  prongWarn?: boolean;
  basketWarn?: boolean;
}

function WireRack({ rackId, active, prongWarn }: WireRackProps) {
  const r = DISHWASHER.racks[rackId];
  const w = r.maxX - r.minX;
  const d = r.maxZ - r.minZ;
  const cx = (r.minX + r.maxX) / 2;
  const cz = (r.minZ + r.maxZ) / 2;
  const y = r.floorY;
  const rimH = rackId === "bottom" ? 6.5 : 5.5;
  const color = active ? "#d8e0e8" : "#9aa5b1";

  const { xBars, zBars, prongs } = useMemo(() => {
    const xb: number[] = [];
    for (let x = r.minX + 3; x <= r.maxX - 2; x += 4.5) xb.push(x);
    const zb: number[] = [];
    for (let z = r.minZ + 3; z <= r.maxZ - 2; z += 4.5) zb.push(z);
    const pr = DISHWASHER.prongs.filter((p) => p.rack === rackId);
    return { xBars: xb, zBars: zb, prongs: pr };
  }, [r.maxX, r.maxZ, r.minX, r.minZ, rackId]);

  const tineRef = useRef<THREE.InstancedMesh>(null);

  useFrame(() => {
    if (tineRef.current && tineRef.current.userData.built !== prongs.length) {
      const dummy = new THREE.Object3D();
      prongs.forEach((p, i) => {
        // Strictly vertical at the exact voxel column centre so visuals match collision voxels 1-to-1
        dummy.position.set(p.x, y + p.height / 2, p.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, p.height / 5.0, 1);
        dummy.updateMatrix();
        tineRef.current!.setMatrixAt(i, dummy.matrix);
      });
      tineRef.current.instanceMatrix.needsUpdate = true;
      tineRef.current.userData.built = prongs.length;
    }
  });

  return (
    <group>
      {/* Perimeter bottom & top rim */}
      {[y, y + rimH].map((ry, idx) => (
        <group key={idx}>
          <mesh position={[cx, ry, r.minZ]}>
            <boxGeometry args={[w, 0.45, 0.45]} />
            <meshStandardMaterial color={color} metalness={0.5} roughness={0.35} />
          </mesh>
          <mesh position={[cx, ry, r.maxZ]}>
            <boxGeometry args={[w, 0.45, 0.45]} />
            <meshStandardMaterial color={color} metalness={0.5} roughness={0.35} />
          </mesh>
          <mesh position={[r.minX, ry, cz]}>
            <boxGeometry args={[0.45, 0.45, d]} />
            <meshStandardMaterial color={color} metalness={0.5} roughness={0.35} />
          </mesh>
          <mesh position={[r.maxX, ry, cz]}>
            <boxGeometry args={[0.45, 0.45, d]} />
            <meshStandardMaterial color={color} metalness={0.5} roughness={0.35} />
          </mesh>
        </group>
      ))}
      {/* Corner posts */}
      {[
        [r.minX, r.minZ],
        [r.maxX, r.minZ],
        [r.minX, r.maxZ],
        [r.maxX, r.maxZ],
      ].map(([px, pz], i) => (
        <mesh key={i} position={[px, y + rimH / 2, pz]}>
          <boxGeometry args={[0.45, rimH, 0.45]} />
          <meshStandardMaterial color={color} metalness={0.5} roughness={0.35} />
        </mesh>
      ))}
      {/* Floor wire grid */}
      {xBars.map((x, i) => (
        <mesh key={"x" + i} position={[x, y, cz]}>
          <boxGeometry args={[0.28, 0.28, d]} />
          <meshStandardMaterial color={color} metalness={0.45} roughness={0.4} />
        </mesh>
      ))}
      {zBars.map((z, i) => (
        <mesh key={"z" + i} position={[cx, y, z]}>
          <boxGeometry args={[w, 0.28, 0.28]} />
          <meshStandardMaterial color={color} metalness={0.45} roughness={0.4} />
        </mesh>
      ))}
      {/* Physical rack prongs (single source of truth from DISHWASHER.prongs) */}
      <instancedMesh ref={tineRef} args={[undefined, undefined, prongs.length]} raycast={() => null}>
        <cylinderGeometry args={[0.2, 0.24, 5.0, 8]} />
        <meshStandardMaterial
          color={prongWarn ? "#fb7185" : color}
          emissive={prongWarn ? "#e11d48" : "#000000"}
          emissiveIntensity={prongWarn ? 0.55 : 0}
          metalness={0.45}
          roughness={0.35}
        />
      </instancedMesh>
    </group>
  );
}

function SilverwareBasket({ warn = false }: { warn?: boolean }) {
  const b = DISHWASHER.basket;
  const w = b.maxX - b.minX;
  const h = b.topY - b.floorY;
  const d = b.maxZ - b.minZ;
  const cx = (b.minX + b.maxX) / 2;
  const cy = (b.floorY + b.topY) / 2;
  const cz = (b.minZ + b.maxZ) / 2;
  const wallT = 0.4;
  const wallColor = warn ? "#ef4444" : "#2b528c";
  const baseColor = warn ? "#b91c1c" : "#1e3a5f";
  const emissive = warn ? "#dc2626" : "#000000";
  const emissiveIntensity = warn ? 0.45 : 0;

  return (
    <group>
      {/* Bottom */}
      <mesh position={[cx, b.floorY + 0.2, cz]} receiveShadow>
        <boxGeometry args={[w, 0.4, d]} />
        <meshStandardMaterial color={baseColor} emissive={emissive} emissiveIntensity={emissiveIntensity * 0.7} roughness={0.65} />
      </mesh>
      {/* Left & right walls */}
      <mesh position={[b.minX + wallT / 2, cy, cz]} castShadow receiveShadow>
        <boxGeometry args={[wallT, h, d]} />
        <meshStandardMaterial color={wallColor} emissive={emissive} emissiveIntensity={emissiveIntensity} roughness={0.55} transparent opacity={0.88} />
      </mesh>
      <mesh position={[b.maxX - wallT / 2, cy, cz]} castShadow receiveShadow>
        <boxGeometry args={[wallT, h, d]} />
        <meshStandardMaterial color={wallColor} emissive={emissive} emissiveIntensity={emissiveIntensity} roughness={0.55} transparent opacity={0.88} />
      </mesh>
      {/* Front & back walls */}
      <mesh position={[cx, cy, b.minZ + wallT / 2]} castShadow>
        <boxGeometry args={[w, h, wallT]} />
        <meshStandardMaterial color={wallColor} emissive={emissive} emissiveIntensity={emissiveIntensity} roughness={0.55} transparent opacity={0.88} />
      </mesh>
      <mesh position={[cx, cy, b.maxZ - wallT / 2]} castShadow>
        <boxGeometry args={[w, h, wallT]} />
        <meshStandardMaterial color={wallColor} emissive={emissive} emissiveIntensity={emissiveIntensity} roughness={0.55} transparent opacity={0.88} />
      </mesh>
      {/* Dividers */}
      {[-10, 0, 10].map((dz) => (
        <mesh key={dz} position={[cx, cy, cz + dz]}>
          <boxGeometry args={[w - 0.8, h * 0.8, 0.3]} />
          <meshStandardMaterial color={baseColor} emissive={emissive} emissiveIntensity={emissiveIntensity * 0.7} roughness={0.6} />
        </mesh>
      ))}
    </group>
  );
}

interface DishwasherTubProps {
  activeRack: RackId;
  washPhase: WashPhase;
  anySprayBlocked: boolean;
  showSubtleClearance: boolean;
  prongWarn?: boolean;
  basketWarn?: boolean;
  bottomChildren: ReactNode;
  topChildren: ReactNode;
}

export function DishwasherTub({
  activeRack,
  washPhase,
  anySprayBlocked,
  showSubtleClearance,
  prongWarn,
  basketWarn,
  bottomChildren,
  topChildren,
}: DishwasherTubProps) {
  const { min, max } = DISHWASHER.interior;
  const w = max[0] - min[0];
  const h = max[1] - min[1];
  const d = max[2] - min[2];
  const wallT = 1.2;

  const bottomRef = useRef<THREE.Group>(null);
  const topRef = useRef<THREE.Group>(null);
  const wandRef = useRef<THREE.Group>(null);
  const haloMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const mistRef = useRef<THREE.Mesh>(null);

  const isClosedForWash = washPhase !== "idle";

  useFrame((state, dt) => {
    const k = 1 - Math.exp(-Math.min(dt, 0.05) * 8);
    const wantBottom = !isClosedForWash && activeRack === "bottom" ? RACK_SLIDE_CM : 0;
    const wantTop = !isClosedForWash && activeRack === "top" ? RACK_SLIDE_CM : 0;

    if (bottomRef.current) {
      bottomRef.current.position.z = THREE.MathUtils.lerp(bottomRef.current.position.z, wantBottom, k);
    }
    if (topRef.current) {
      topRef.current.position.z = THREE.MathUtils.lerp(topRef.current.position.z, wantTop, k);
    }

    if (wandRef.current) {
      if (washPhase === "jammed") {
        // Visibly stutter/jam back and forth against the obstruction
        wandRef.current.rotation.y = 0.45 + Math.sin(state.clock.elapsedTime * 32) * 0.09;
      } else if (washPhase === "washing" || washPhase === "done") {
        wandRef.current.rotation.y += dt * 11.5;
      } else {
        wandRef.current.rotation.y += dt * 0.45;
      }
    }

    if (haloMatRef.current) {
      const warn = anySprayBlocked || washPhase === "jammed";
      const pulse = 0.5 + 0.5 * Math.sin(state.clock.elapsedTime * 7);
      haloMatRef.current.opacity = warn ? 0.22 + pulse * 0.24 : 0.1;
    }

    if (mistRef.current) {
      mistRef.current.rotation.y -= dt * 3.5;
    }
  });

  const sw = DISHWASHER.sprayWand;
  const warnSpray = anySprayBlocked || washPhase === "jammed";
  const showClearance = warnSpray || showSubtleClearance;

  return (
    <group>
      {/* Brushed stainless tub interior */}
      {/* Floor */}
      <mesh position={[0, -wallT / 2, 0]} receiveShadow>
        <boxGeometry args={[w + wallT * 2, wallT, d + wallT * 2]} />
        <meshStandardMaterial color="#7b8694" metalness={0.65} roughness={0.42} />
      </mesh>
      {/* Back wall */}
      <mesh position={[0, h / 2, min[2] - wallT / 2]} receiveShadow>
        <boxGeometry args={[w + wallT * 2, h, wallT]} />
        <meshStandardMaterial color="#8d98a5" metalness={0.68} roughness={0.36} />
      </mesh>
      {/* Left wall */}
      <mesh position={[min[0] - wallT / 2, h / 2, 0]} receiveShadow>
        <boxGeometry args={[wallT, h, d + wallT]} />
        <meshStandardMaterial color="#84909d" metalness={0.65} roughness={0.38} transparent opacity={0.32} depthWrite={false} />
      </mesh>
      {/* Right wall */}
      <mesh position={[max[0] + wallT / 2, h / 2, 0]} receiveShadow>
        <boxGeometry args={[wallT, h, d + wallT]} />
        <meshStandardMaterial color="#84909d" metalness={0.65} roughness={0.38} transparent opacity={0.32} depthWrite={false} />
      </mesh>
      {/* Top rim */}
      <mesh position={[0, h + wallT / 2, 0]}>
        <boxGeometry args={[w + wallT * 2, wallT, d + wallT]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.6} roughness={0.4} transparent opacity={0.35} />
      </mesh>

      {/* Open front door resting horizontally */}
      <mesh position={[0, -1.6, max[2] + 24]} receiveShadow>
        <boxGeometry args={[w + 2, 2.2, 46]} />
        <meshStandardMaterial color="#b4bec8" metalness={0.55} roughness={0.4} />
      </mesh>

      {/* Spinning spray wand between racks */}
      <group position={[sw.centerX, sw.wandY, sw.centerZ]}>
        {/* Hub stem up to top rack */}
        <mesh position={[0, (DISHWASHER.racks.top.floorY - sw.wandY) / 2, 0]}>
          <cylinderGeometry args={[1.5, 1.5, DISHWASHER.racks.top.floorY - sw.wandY, 16]} />
          <meshStandardMaterial color="#94a3b8" metalness={0.6} roughness={0.35} />
        </mesh>
        <group ref={wandRef}>
          <mesh>
            <cylinderGeometry args={[2.8, 2.8, 1.8, 18]} />
            <meshStandardMaterial color="#64748b" metalness={0.65} roughness={0.3} />
          </mesh>
          <mesh castShadow>
            <boxGeometry args={[sw.radius * 1.85, 1.1, 3.0]} />
            <meshStandardMaterial
              color={warnSpray ? "#ef4444" : "#94a3b8"}
              emissive={warnSpray ? "#b91c1c" : "#000000"}
              emissiveIntensity={warnSpray ? 0.5 : 0}
              metalness={0.6}
              roughness={0.3}
            />
          </mesh>
        </group>

        {/* Celebratory wash shimmer ring while washing / done */}
        {(washPhase === "washing" || washPhase === "done") && !warnSpray && (
          <mesh ref={mistRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.5, 0]}>
            <ringGeometry args={[4, sw.radius, 48]} />
            <meshStandardMaterial
              color="#38bdf8"
              emissive="#0ea5e9"
              emissiveIntensity={0.6}
              transparent
              opacity={0.28}
              side={THREE.DoubleSide}
              depthWrite={false}
            />
          </mesh>
        )}
      </group>

      {/* Spray-wand clearance ceiling visual */}
      {showClearance && (
        <group position={[sw.centerX, (sw.clearanceY + sw.topY) / 2, sw.centerZ]}>
          <mesh raycast={() => null}>
            <cylinderGeometry args={[sw.radius, sw.radius, sw.topY - sw.clearanceY, 48, 1, true]} />
            <meshStandardMaterial
              ref={haloMatRef}
              color={warnSpray ? "#ef4444" : "#f59e0b"}
              emissive={warnSpray ? "#dc2626" : "#d97706"}
              emissiveIntensity={warnSpray ? 0.65 : 0.25}
              transparent
              opacity={warnSpray ? 0.34 : 0.1}
              side={THREE.DoubleSide}
              depthWrite={false}
            />
          </mesh>
          {/* Crisp lower ceiling ring */}
          <mesh
            position={[0, -(sw.topY - sw.clearanceY) / 2, 0]}
            rotation={[Math.PI / 2, 0, 0]}
            raycast={() => null}
          >
            <torusGeometry args={[sw.radius, warnSpray ? 0.42 : 0.22, 10, 64]} />
            <meshStandardMaterial
              color={warnSpray ? "#ef4444" : "#f59e0b"}
              emissive={warnSpray ? "#dc2626" : "#d97706"}
              emissiveIntensity={warnSpray ? 0.8 : 0.35}
              transparent
              opacity={warnSpray ? 0.92 : 0.55}
            />
          </mesh>
        </group>
      )}

      {/* Animated Bottom Rack Group */}
      <group ref={bottomRef} name="rack-bottom">
        <WireRack rackId="bottom" active={!isClosedForWash && activeRack === "bottom"} prongWarn={Boolean(prongWarn && activeRack === "bottom")} />
        <SilverwareBasket warn={basketWarn} />
        {bottomChildren}
      </group>

      {/* Animated Top Rack Group */}
      <group ref={topRef} name="rack-top">
        <WireRack rackId="top" active={!isClosedForWash && activeRack === "top"} prongWarn={Boolean(prongWarn && activeRack === "top")} />
        {topChildren}
      </group>
    </group>
  );
}
