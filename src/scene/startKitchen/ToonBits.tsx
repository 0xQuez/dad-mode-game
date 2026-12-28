import { RoundedBox } from "@react-three/drei";
import type { ReactNode } from "react";
import { getToonGradient, roundedRadius } from "./materials.ts";

export function Toon({
  color,
  emissive,
  emissiveIntensity,
}: {
  color: string;
  emissive?: string;
  emissiveIntensity?: number;
}) {
  return (
    <meshToonMaterial
      color={color}
      gradientMap={getToonGradient()}
      emissive={emissive ?? "#000000"}
      emissiveIntensity={emissiveIntensity ?? 0}
    />
  );
}

export function Steel({ color }: { color: string }) {
  return <meshStandardMaterial color={color} roughness={0.38} metalness={0.55} />;
}

export function SoftStd({ color, roughness = 0.7 }: { color: string; roughness?: number }) {
  return <meshStandardMaterial color={color} roughness={roughness} metalness={0.04} />;
}

export function RBox({
  size,
  color,
  position,
  rotation,
  radius,
  children,
}: {
  size: [number, number, number];
  color: string;
  position?: [number, number, number];
  rotation?: [number, number, number];
  radius?: number;
  children?: ReactNode;
}) {
  const r = radius ?? roundedRadius(size);
  return (
    <RoundedBox args={size} radius={r} smoothness={2} position={position} rotation={rotation}>
      {children ?? <Toon color={color} />}
    </RoundedBox>
  );
}
