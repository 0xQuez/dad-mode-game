import { useMemo } from "react";
import { Canvas } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { DISHWASHER, LEVELS, Load, VOXEL_CM, getMask } from "./engine";
import "./App.css";

// M1 placeholder screen: proves the engine runs in the browser and shows the
// reference solutions. The playable 3D interaction arrives in M2.

function RackWires({ y, rack }: { y: number; rack: "bottom" | "top" }) {
  const r = DISHWASHER.racks[rack];
  const w = r.maxX - r.minX;
  const d = r.maxZ - r.minZ;
  return (
    <mesh position={[(r.minX + r.maxX) / 2, y, (r.minZ + r.maxZ) / 2]}>
      <boxGeometry args={[w, 0.4, d]} />
      <meshStandardMaterial color="#9aa3ab" wireframe />
    </mesh>
  );
}

function DishwasherPreview() {
  const sw = DISHWASHER.sprayWand;
  const b = DISHWASHER.basket;
  return (
    <Canvas camera={{ position: [70, 70, 90], fov: 40 }}>
      <ambientLight intensity={0.7} />
      <directionalLight position={[40, 80, 60]} intensity={1.2} />
      <RackWires y={DISHWASHER.racks.bottom.floorY} rack="bottom" />
      <RackWires y={DISHWASHER.racks.top.floorY} rack="top" />
      <mesh position={[sw.centerX, (sw.clearanceY + sw.topY) / 2, sw.centerZ]}>
        <cylinderGeometry args={[sw.radius, sw.radius, sw.topY - sw.clearanceY, 40]} />
        <meshStandardMaterial color="#f2a33a" transparent opacity={0.18} />
      </mesh>
      <mesh position={[(b.minX + b.maxX) / 2, (b.floorY + b.topY) / 2, (b.minZ + b.maxZ) / 2]}>
        <boxGeometry args={[b.maxX - b.minX, b.topY - b.floorY, b.maxZ - b.minZ]} />
        <meshStandardMaterial color="#34568f" transparent opacity={0.7} />
      </mesh>
      <OrbitControls target={[0, 24, 0]} />
    </Canvas>
  );
}

function levelRows() {
  return LEVELS.map((level) => {
    const pass = Load.forLevel(level);
    pass.applyAll(level.solutions.passable.placements);
    const dad = Load.forLevel(level);
    dad.applyAll(level.solutions.dadApproved.placements);
    return { level, pass: pass.startWash(), dad: dad.startWash() };
  });
}

export default function App() {
  const rows = useMemo(levelRows, []);
  const pot = getMask("saucepan", "upsideDown");
  return (
    <main style={{ fontFamily: "system-ui, sans-serif", padding: 16, maxWidth: 960, margin: "0 auto" }}>
      <h1>Dad Mode</h1>
      <p>
        3D dishwasher packing puzzle. Engine milestone (M1): {VOXEL_CM} cm voxel grid, {LEVELS.length} levels. The
        upside-down saucepan is {pot.shellCount} shell voxels around {pot.cavityCount} cavity voxels.
      </p>
      <div style={{ height: 360, border: "1px solid #ccc", borderRadius: 12 }}>
        <DishwasherPreview />
      </div>
      <table style={{ marginTop: 16, borderCollapse: "collapse", width: "100%" }}>
        <thead>
          <tr>
            <th align="left">Level</th>
            <th align="left">Items</th>
            <th align="left">Passable</th>
            <th align="left">Elegant</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ level, pass, dad }) => (
            <tr key={level.id}>
              <td>{level.name}</td>
              <td>{level.items.length}</td>
              <td>
                {pass.rank} · {pass.dadScore} · {pass.multiplier}x
              </td>
              <td>
                {dad.rank} · {dad.dadScore} · {dad.multiplier}x
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}
