// Full 24-element 3D right-handed 90-degree rotation group (chiral octahedral group SO(3, Z)).
// All rotations are represented as row-major 3x3 integer matrices mapping canonical item-frame
// directions into the world/mask frame (+x right, +y up, +z toward the dishwasher door).

import type { Vec3 } from "./types";

export type Axis = "x" | "y" | "z";
export type TurnDir = 1 | -1;

/** Row-major 3x3 matrix. */
export type M3 = readonly [number, number, number, number, number, number, number, number, number];

export const IDENTITY_M3: M3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];

// Right-handed +90° and -90° rotations around the world X, Y, Z axes.
export const ROT_X_POS: M3 = [1, 0, 0, 0, 0, -1, 0, 1, 0];
export const ROT_X_NEG: M3 = [1, 0, 0, 0, 0, 1, 0, -1, 0];
export const ROT_Y_POS: M3 = [0, 0, 1, 0, 1, 0, -1, 0, 0];
export const ROT_Y_NEG: M3 = [0, 0, -1, 0, 1, 0, 1, 0, 0];
export const ROT_Z_POS: M3 = [0, -1, 0, 1, 0, 0, 0, 0, 1];
export const ROT_Z_NEG: M3 = [0, 1, 0, -1, 0, 0, 0, 0, 1];

export function mulM3(a: M3, b: M3): M3 {
  const r: number[] = [];
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      r.push(a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]);
    }
  }
  return r as unknown as M3;
}

export function transposeM3(a: M3): M3 {
  return [a[0], a[3], a[6], a[1], a[4], a[7], a[2], a[5], a[8]];
}

export function applyM3(m: M3, p: Vec3): Vec3 {
  return [
    m[0] * p[0] + m[1] * p[1] + m[2] * p[2],
    m[3] * p[0] + m[4] * p[1] + m[5] * p[2],
    m[6] * p[0] + m[7] * p[1] + m[8] * p[2],
  ];
}

export function detM3(m: M3): number {
  return (
    m[0] * (m[4] * m[8] - m[5] * m[7]) -
    m[1] * (m[3] * m[8] - m[5] * m[6]) +
    m[2] * (m[3] * m[7] - m[4] * m[6])
  );
}

export function stepMatrix(axis: Axis, dir: TurnDir = 1): M3 {
  if (axis === "x") return dir === 1 ? ROT_X_POS : ROT_X_NEG;
  if (axis === "y") return dir === 1 ? ROT_Y_POS : ROT_Y_NEG;
  return dir === 1 ? ROT_Z_POS : ROT_Z_NEG;
}

/** Compose a world-axis ±90° turn around the object's center onto the current pose matrix. */
export function rotateMatrix(cur: M3, axis: Axis, dir: TurnDir = 1): M3 {
  return mulM3(stepMatrix(axis, dir), cur);
}

export function matricesEqual(a: M3, b: M3): boolean {
  for (let i = 0; i < 9; i++) if (a[i] !== b[i]) return false;
  return true;
}

type SignedAxis = "+x" | "-x" | "+y" | "-y" | "+z" | "-z";

function colToAxis(x: number, y: number, z: number): SignedAxis {
  if (x === 1 && y === 0 && z === 0) return "+x";
  if (x === -1 && y === 0 && z === 0) return "-x";
  if (x === 0 && y === 1 && z === 0) return "+y";
  if (x === 0 && y === -1 && z === 0) return "-y";
  if (x === 0 && y === 0 && z === 1) return "+z";
  if (x === 0 && y === 0 && z === -1) return "-z";
  throw new Error(`Not a signed basis vector: (${x}, ${y}, ${z})`);
}

function axisToVec(s: string): Vec3 | null {
  switch (s) {
    case "+x": return [1, 0, 0];
    case "-x": return [-1, 0, 0];
    case "+y": return [0, 1, 0];
    case "-y": return [0, -1, 0];
    case "+z": return [0, 0, 1];
    case "-z": return [0, 0, -1];
    default: return null;
  }
}

/**
 * Canonical orientation ID encoding where canonical (+x, +y, +z) map in world space.
 * Example: identity is "+x,+y,+z".
 */
export function matrixToOrientationId(m: M3): string {
  const c0 = colToAxis(m[0], m[3], m[6]);
  const c1 = colToAxis(m[1], m[4], m[7]);
  const c2 = colToAxis(m[2], m[5], m[8]);
  return `${c0},${c1},${c2}`;
}

/** Parse a canonical orientation ID back into a validated right-handed 3x3 rotation matrix. */
export function orientationIdToMatrix(id: string): M3 | null {
  const parts = id.split(",");
  if (parts.length !== 3) return null;
  const c0 = axisToVec(parts[0]);
  const c1 = axisToVec(parts[1]);
  const c2 = axisToVec(parts[2]);
  if (!c0 || !c1 || !c2) return null;
  const m: M3 = [c0[0], c1[0], c2[0], c0[1], c1[1], c2[1], c0[2], c1[2], c2[2]];
  if (detM3(m) !== 1) return null;
  return m;
}

/** All 24 right-handed 90-degree 3D orientations generated from identity. */
export const ALL_24_ROTATIONS: readonly { id: string; matrix: M3 }[] = (() => {
  const map = new Map<string, M3>();
  const queue: M3[] = [IDENTITY_M3];
  map.set(matrixToOrientationId(IDENTITY_M3), IDENTITY_M3);
  while (queue.length > 0) {
    const cur = queue.shift()!;
    for (const axis of ["x", "y", "z"] as const) {
      const next = rotateMatrix(cur, axis, 1);
      const id = matrixToOrientationId(next);
      if (!map.has(id)) {
        map.set(id, next);
        queue.push(next);
      }
    }
  }
  return [...map.entries()].map(([id, matrix]) => ({ id, matrix }));
})();
