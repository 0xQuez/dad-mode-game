import { useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { PALETTE } from "./palette.ts";
import { getToonGradient } from "./materials.ts";
import { RBox, Steel, Toon } from "./ToonBits.tsx";
import { DadCharacter } from "./DadCharacter.tsx";

const TILE_W = 0.085;
const TILE_H = 0.24;
const TILE_D = 0.03;

function jitterTileColor(index: number): THREE.Color {
  const base = new THREE.Color(index % 3 === 0 ? PALETTE.tileDark : PALETTE.tile);
  const hsl = { h: 0, s: 0, l: 0 };
  base.getHSL(hsl);
  const wobble = ((index * 17) % 9) / 100 - 0.04;
  base.setHSL(hsl.h, hsl.s, THREE.MathUtils.clamp(hsl.l + wobble, 0.28, 0.62));
  return base;
}

function InstancedTiles({
  origin,
  cols,
  rows,
  axis,
}: {
  origin: [number, number, number];
  cols: number;
  rows: number;
  axis: "x" | "z";
}) {
  const count = cols * rows;
  const ref = useRef<THREE.InstancedMesh>(null);
  const geom = useMemo(() => new THREE.BoxGeometry(TILE_W, TILE_H, TILE_D), []);
  const mat = useMemo(
    () => new THREE.MeshToonMaterial({ color: "#ffffff", gradientMap: getToonGradient() }),
    [],
  );

  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    let i = 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const along = (c - (cols - 1) / 2) * (TILE_W + 0.012);
        const y = origin[1] + r * (TILE_H + 0.012);
        if (axis === "x") dummy.position.set(origin[0] + along, y, origin[2]);
        else dummy.position.set(origin[0], y, origin[2] + along);
        dummy.rotation.set(0, axis === "z" ? Math.PI / 2 : 0, 0);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        mesh.setColorAt(i, jitterTileColor(i + r * 3));
        i += 1;
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [axis, cols, origin, rows]);

  return <instancedMesh ref={ref} args={[geom, mat, count]} frustumCulled={false} />;
}

function Pendant({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.42, 0]}>
        <cylinderGeometry args={[0.012, 0.012, 0.7, 6]} />
        <Toon color={PALETTE.pendant} />
      </mesh>
      <mesh>
        <sphereGeometry args={[0.16, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62]} />
        <Toon color={PALETTE.pendant} />
      </mesh>
      <mesh position={[0, -0.08, 0]}>
        <sphereGeometry args={[0.07, 10, 8]} />
        <meshStandardMaterial color={PALETTE.bulb} emissive={PALETTE.bulb} emissiveIntensity={1.4} roughness={0.4} />
      </mesh>
      <pointLight position={[0, -0.1, 0]} color={PALETTE.bulb} intensity={0.55} distance={3.2} decay={2} />
    </group>
  );
}

function DishPile({ position }: { position: [number, number, number] }) {
  const plates = [
    { y: 0.03, r: 0.16, rot: 0.08, color: PALETTE.dish },
    { y: 0.07, r: 0.155, rot: -0.12, color: "#efe8dc" },
    { y: 0.11, r: 0.15, rot: 0.18, color: PALETTE.dish },
    { y: 0.15, r: 0.14, rot: -0.05, color: "#e7e0d4" },
    { y: 0.19, r: 0.13, rot: 0.22, color: PALETTE.dish },
    { y: 0.23, r: 0.12, rot: -0.16, color: "#f3eee6" },
  ];
  return (
    <group position={position} scale={1.15}>
      {plates.map((p, i) => (
        <mesh key={i} position={[Math.sin(i * 0.7) * 0.022, p.y, Math.cos(i * 0.5) * 0.018]} rotation={[0.08, p.rot, 0.05]}>
          <cylinderGeometry args={[p.r, p.r * 0.92, 0.034, 14]} />
          <Toon color={p.color} />
        </mesh>
      ))}
      <mesh position={[0.02, 0.28, -0.01]} rotation={[0.1, 0.3, 0]}>
        <cylinderGeometry args={[0.11, 0.085, 0.07, 12]} />
        <Toon color="#f0c9a0" />
      </mesh>
      <mesh position={[-0.015, 0.33, 0.01]}>
        <cylinderGeometry args={[0.1, 0.078, 0.065, 12]} />
        <Toon color="#d9e4ef" />
      </mesh>
      <mesh position={[0.01, 0.43, 0]}>
        <cylinderGeometry args={[0.12, 0.11, 0.14, 12]} />
        <Steel color={PALETTE.pot} />
      </mesh>
      <mesh position={[0.01, 0.51, 0]}>
        <cylinderGeometry args={[0.125, 0.125, 0.024, 12]} />
        <Steel color="#9aa3a8" />
      </mesh>
      <mesh position={[0.14, 0.44, 0]} rotation={[0, 0, Math.PI / 2]}>
        <torusGeometry args={[0.04, 0.012, 6, 10, Math.PI]} />
        <Steel color={PALETTE.steel} />
      </mesh>
    </group>
  );
}

function Steam({ origin }: { origin: [number, number, number] }) {
  const group = useRef<THREE.Group>(null);
  useFrame((state) => {
    if (!group.current) return;
    const t = state.clock.elapsedTime;
    group.current.children.forEach((child, i) => {
      const u = (t * 0.35 + i * 0.28) % 1;
      child.position.y = u * 0.28;
      child.position.x = Math.sin(t * 1.4 + i) * 0.03;
      const s = 0.04 + u * 0.05;
      child.scale.setScalar(s / 0.05);
      const mat = (child as THREE.Mesh).material as THREE.MeshBasicMaterial;
      mat.opacity = 0.28 * (1 - u);
    });
  });
  return (
    <group ref={group} position={origin}>
      {[0, 1, 2].map((i) => (
        <mesh key={i}>
          <sphereGeometry args={[0.05, 8, 6]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={0.22} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
}

function CabinetBank({
  position,
  size,
}: {
  position: [number, number, number];
  size: [number, number, number];
}) {
  const [w, h, d] = size;
  return (
    <group position={position}>
      <RBox size={size} color={PALETTE.cabinet} />
      <RBox size={[w * 0.92, 0.03, d * 0.08]} color={PALETTE.cabinetEdge} position={[0, h / 2 - 0.02, d / 2]} radius={0.01} />
      {/* Bar pulls */}
      <mesh position={[-w * 0.18, 0.04, d / 2 + 0.02]} rotation={[0, 0, Math.PI / 2]}>
        <capsuleGeometry args={[0.012, 0.12, 3, 6]} />
        <Steel color={PALETTE.steel} />
      </mesh>
      <mesh position={[w * 0.18, 0.04, d / 2 + 0.02]} rotation={[0, 0, Math.PI / 2]}>
        <capsuleGeometry args={[0.012, 0.12, 3, 6]} />
        <Steel color={PALETTE.steel} />
      </mesh>
    </group>
  );
}

function Shelf({
  position,
  width = 0.7,
}: {
  position: [number, number, number];
  width?: number;
}) {
  return (
    <group position={position}>
      <RBox size={[width, 0.05, 0.18]} color={PALETTE.shelf} />
      <mesh position={[-width * 0.22, 0.1, 0]}>
        <sphereGeometry args={[0.07, 10, 8]} />
        <Toon color={PALETTE.mustard} />
      </mesh>
      <mesh position={[-width * 0.22, 0.16, 0.02]} rotation={[0.4, 0, 0]}>
        <torusGeometry args={[0.035, 0.01, 6, 10, Math.PI]} />
        <Toon color={PALETTE.mustard} />
      </mesh>
      <mesh position={[0.02, 0.08, 0]}>
        <cylinderGeometry args={[0.04, 0.035, 0.08, 10]} />
        <Toon color="#f4f0e8" />
      </mesh>
      <mesh position={[width * 0.22, 0.08, 0]}>
        <cylinderGeometry args={[0.04, 0.035, 0.08, 10]} />
        <Toon color="#f4f0e8" />
      </mesh>
    </group>
  );
}

export function KitchenSet() {
  return (
    <group>
      {/* Floor + walls */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow={false}>
        <planeGeometry args={[8, 8]} />
        <meshToonMaterial color={PALETTE.floor} gradientMap={getToonGradient()} />
      </mesh>
      <mesh position={[0, 1.7, -2.62]}>
        <planeGeometry args={[6.4, 3.4]} />
        <meshToonMaterial color={PALETTE.wall} gradientMap={getToonGradient()} />
      </mesh>
      <mesh position={[-2.78, 1.7, -0.4]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[4.6, 3.4]} />
        <meshToonMaterial color={PALETTE.wall} gradientMap={getToonGradient()} />
      </mesh>
      <mesh position={[0, 3.15, -0.4]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[6.4, 4.6]} />
        <meshToonMaterial color={PALETTE.wall} gradientMap={getToonGradient()} />
      </mesh>

      {/* Grout slabs behind instanced tiles */}
      <mesh position={[0.05, 1.28, -2.58]}>
        <planeGeometry args={[4.6, 0.72]} />
        <meshToonMaterial color={PALETTE.grout} gradientMap={getToonGradient()} />
      </mesh>
      <mesh position={[-2.74, 1.28, -0.55]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[3.4, 0.72]} />
        <meshToonMaterial color={PALETTE.grout} gradientMap={getToonGradient()} />
      </mesh>
      <InstancedTiles origin={[0.05, 1.04, -2.55]} cols={36} rows={3} axis="x" />
      <InstancedTiles origin={[-2.71, 1.04, -0.55]} cols={22} rows={3} axis="z" />

      {/* Upper cabinets */}
      <RBox size={[1.15, 0.62, 0.36]} color={PALETTE.cabinet} position={[-1.55, 2.05, -2.4]} />
      <RBox size={[1.15, 0.62, 0.36]} color={PALETTE.cabinet} position={[1.85, 2.05, -2.4]} />
      <RBox size={[0.36, 0.62, 1.1]} color={PALETTE.cabinet} position={[-2.52, 2.05, -1.15]} />

      {/* Lower L cabinets */}
      <CabinetBank position={[-1.7, 0.42, -2.22]} size={[1.15, 0.84, 0.62]} />
      <CabinetBank position={[1.15, 0.42, -2.22]} size={[1.35, 0.84, 0.62]} />
      <CabinetBank position={[-2.42, 0.42, -0.7]} size={[0.62, 0.84, 1.5]} />

      {/* Quartz counters */}
      <RBox size={[4.55, 0.07, 0.7]} color={PALETTE.quartz} position={[0.05, 0.875, -2.22]} radius={0.02} />
      <RBox size={[0.7, 0.07, 2.15]} color={PALETTE.quartz} position={[-2.42, 0.875, -0.7]} radius={0.02} />

      {/* Sink basin, open toward the camera so the dish pile reads */}
      <RBox size={[0.78, 0.05, 0.5]} color="#cfd6da" position={[-0.58, 0.9, -2.18]} radius={0.03} />
      <mesh position={[-0.58, 0.8, -2.18]}>
        <boxGeometry args={[0.62, 0.18, 0.36]} />
        <meshStandardMaterial color="#6f7b82" roughness={0.45} metalness={0.28} />
      </mesh>
      <RBox size={[0.82, 0.07, 0.06]} color="#eef2f4" position={[-0.58, 0.94, -1.93]} radius={0.015} />
      <RBox size={[0.06, 0.07, 0.5]} color="#eef2f4" position={[-0.96, 0.94, -2.18]} radius={0.015} />
      <RBox size={[0.06, 0.07, 0.5]} color="#eef2f4" position={[-0.2, 0.94, -2.18]} radius={0.015} />
      {/* Faucet */}
      <mesh position={[-0.58, 1.04, -2.42]}>
        <cylinderGeometry args={[0.018, 0.018, 0.22, 8]} />
        <Steel color={PALETTE.steel} />
      </mesh>
      <mesh position={[-0.58, 1.14, -2.32]} rotation={[Math.PI / 2.4, 0, 0]}>
        <cylinderGeometry args={[0.016, 0.016, 0.16, 8]} />
        <Steel color={PALETTE.steel} />
      </mesh>

      {/* Dirty dishes spilling out of the sink */}
      <DishPile position={[-0.58, 0.82, -2.08]} />

      {/* Dishwasher immediately right of the sink */}
      <RBox size={[0.62, 0.82, 0.6]} color={PALETTE.dishwasher} position={[0.72, 0.42, -2.2]} />
      <RBox size={[0.5, 0.04, 0.04]} color={PALETTE.steel} position={[0.72, 0.74, -1.88]} radius={0.012} />
      <mesh position={[0.92, 0.74, -1.88]}>
        <sphereGeometry args={[0.025, 8, 8]} />
        <Toon color={PALETTE.mustard} />
      </mesh>

      {/* Window with greenery */}
      <RBox size={[0.95, 0.85, 0.08]} color="#f7f1e4" position={[1.55, 1.72, -2.56]} radius={0.03} />
      <mesh position={[1.55, 1.72, -2.52]}>
        <planeGeometry args={[0.78, 0.68]} />
        <meshStandardMaterial color={PALETTE.windowLight} emissive={PALETTE.windowLight} emissiveIntensity={0.35} />
      </mesh>
      <mesh position={[1.38, 1.62, -2.58]}>
        <sphereGeometry args={[0.16, 8, 6]} />
        <Toon color={PALETTE.foliage} />
      </mesh>
      <mesh position={[1.68, 1.7, -2.58]}>
        <sphereGeometry args={[0.18, 8, 6]} />
        <Toon color="#5d8f4c" />
      </mesh>
      <mesh position={[1.52, 1.52, -2.58]}>
        <sphereGeometry args={[0.14, 8, 6]} />
        <Toon color="#7aaf62" />
      </mesh>
      {/* Window mullions */}
      <mesh position={[1.55, 1.72, -2.5]}>
        <boxGeometry args={[0.03, 0.68, 0.02]} />
        <Toon color="#f7f1e4" />
      </mesh>
      <mesh position={[1.55, 1.72, -2.5]}>
        <boxGeometry args={[0.78, 0.03, 0.02]} />
        <Toon color="#f7f1e4" />
      </mesh>

      {/* Range + kettle on the left run */}
      <RBox size={[0.58, 0.08, 0.5]} color="#4a4e52" position={[-2.42, 0.93, -1.55]} radius={0.02} />
      <mesh position={[-2.42, 1.02, -1.55]}>
        <cylinderGeometry args={[0.09, 0.08, 0.12, 12]} />
        <Steel color={PALETTE.steel} />
      </mesh>
      <mesh position={[-2.32, 1.04, -1.55]} rotation={[0, 0, Math.PI / 2]}>
        <torusGeometry args={[0.04, 0.01, 6, 10, Math.PI]} />
        <Steel color="#8d959a" />
      </mesh>
      <Steam origin={[-2.42, 1.1, -1.55]} />

      <Shelf position={[-1.55, 1.62, -2.38]} width={0.85} />
      <Shelf position={[1.9, 1.62, -2.38]} width={0.7} />

      <Pendant position={[-0.85, 2.55, -1.55]} />
      <Pendant position={[1.15, 2.55, -1.55]} />

      {/* Waterfall island, bottom-right crop */}
      <RBox size={[1.55, 0.9, 0.95]} color={PALETTE.cabinet} position={[1.35, 0.45, 0.95]} />
      <RBox size={[1.7, 0.08, 1.1]} color={PALETTE.quartz} position={[1.35, 0.94, 0.95]} radius={0.025} />
      <RBox size={[1.7, 0.55, 0.08]} color={PALETTE.quartz} position={[1.35, 0.64, 1.46]} radius={0.02} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[1.35, 0.014, 0.95]}>
        <circleGeometry args={[0.85, 16]} />
        <meshBasicMaterial color="#3a4a36" transparent opacity={0.16} depthWrite={false} />
      </mesh>
      {/* Stools */}
      {[0.95, 1.72].map((x) => (
        <group key={x} position={[x, 0, 1.42]}>
          <mesh position={[0, 0.52, 0]}>
            <cylinderGeometry args={[0.16, 0.16, 0.06, 12]} />
            <Toon color={PALETTE.woodStool} />
          </mesh>
          <mesh position={[0, 0.26, 0]}>
            <cylinderGeometry args={[0.035, 0.04, 0.5, 8]} />
            <Toon color="#b08958" />
          </mesh>
        </group>
      ))}

      {/* Dad slightly right of the sink, turned toward the dish pile */}
      <DadCharacter position={[0.22, 0, -1.16]} rotationY={1.12} />
    </group>
  );
}
