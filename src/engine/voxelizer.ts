import type { ArchetypeDims, GridCoord, ItemArchetype, LeanAxis, OrientationPreset, Vec3, VoxelMask } from "./types";
import { VOXEL_CM } from "./dishwasher";
import {
  IDENTITY_M3,
  applyM3,
  matrixToOrientationId,
  mulM3,
  orientationIdToMatrix,
  rotateMatrix,
  transposeM3,
  type Axis,
  type M3,
  type TurnDir,
} from "./rotation";

// ---------------------------------------------------------------------------
// Parametric dimensions (cm). The renderer (M2) must build meshes from these
// same numbers so visuals and collision voxels never drift apart.
//
// Canonical local frame per archetype: origin at the centre of the body on the
// surface it rests on in its default orientation, +y up.
//  - vessels (saucepan, skillet, bowl): default is UPSIDE DOWN: rim at y=0, base at y=height.
//  - mug, tallGlass, ramekin: default is UPRIGHT: base at y=0, mouth at y=height.
//  - plates: disc lying flat, centred at origin.
//  - bakingSheet: flat sheet, x = width, z = depth.
//  - silverware: bundle lying along z.
// Handles extend along +z from the body unless noted.
// ---------------------------------------------------------------------------

export const SAUCEPAN = {
  archetype: "saucepan",
  label: "Saucepan",
  radius: 11,
  height: 9.5,
  wall: 1.25,
  baseThickness: 1.25,
  handleLength: 13,
  handleWidth: 3.2,
  handleThickness: 1.8,
} as const;

export const SKILLET = {
  archetype: "skillet",
  label: "Skillet",
  radius: 12.5,
  height: 4.5,
  wall: 1.25,
  baseThickness: 1.25,
  handleLength: 16,
  handleWidth: 3,
  handleThickness: 1.6,
} as const;

export const BOWL = {
  archetype: "bowl",
  label: "Bowl",
  radius: 7.6,
  height: 5.2,
  wall: 1.0,
  footRadius: 2.6,
} as const;

export const SMALL_PLATE = { archetype: "smallPlate", label: "Small plate", radius: 7.6, thickness: 1.25 } as const;
export const DINNER_PLATE = { archetype: "dinnerPlate", label: "Dinner plate", radius: 10.6, thickness: 1.25 } as const;

export const MUG = {
  archetype: "mug",
  label: "Mug",
  radius: 4.1,
  height: 9,
  wall: 0.9,
  baseThickness: 0.9,
  handleReach: 3.2,
  handleWidth: 1.6,
} as const;

export const TALL_GLASS = {
  archetype: "tallGlass",
  label: "Tall glass",
  radiusTop: 3.6,
  radiusBottom: 3.1,
  height: 14,
  wall: 0.7,
  baseThickness: 1.0,
} as const;

export const BAKING_SHEET = {
  archetype: "bakingSheet",
  label: "Baking sheet",
  // Sized so the sheet can stand on its long edge against the back wall without
  // reaching the spray-wand clearance (22 cm + rack floor 3.75 cm < 29.3 cm).
  width: 36,
  depth: 22,
  thickness: 1.25,
  rimHeight: 1.25,
} as const;

export const RAMEKIN = {
  archetype: "ramekin",
  label: "Ramekin",
  radius: 3.8,
  height: 4.5,
  wall: 0.8,
  baseThickness: 0.8,
} as const;

export const SILVERWARE = {
  archetype: "silverware",
  label: "Silverware",
  width: 2.5,
  thickness: 1.25,
  length: 16,
} as const;

export const ARCHETYPE_DIMS: Record<ItemArchetype, ArchetypeDims> = {
  saucepan: SAUCEPAN,
  skillet: SKILLET,
  bowl: BOWL,
  smallPlate: SMALL_PLATE,
  dinnerPlate: DINNER_PLATE,
  mug: MUG,
  tallGlass: TALL_GLASS,
  bakingSheet: BAKING_SHEET,
  ramekin: RAMEKIN,
  silverware: SILVERWARE,
};

export const ARCHETYPES = Object.keys(ARCHETYPE_DIMS) as ItemArchetype[];

const P = (id: string, label: string): OrientationPreset => ({ id, label });

const VESSEL_ORIENTS = [
  P("upsideDown", "Upside down, handle forward"),
  P("upsideDownBack", "Upside down, handle back"),
  P("upsideDownLeft", "Upside down, handle left"),
  P("upsideDownRight", "Upside down, handle right"),
  P("mouthUp", "Mouth up"),
  P("sideLeft", "On its side against the left wall, handle forward"),
  P("sideRight", "On its side against the right wall, handle forward"),
  P("sideBack", "On its side against the back wall, handle sideways"),
];

export const ORIENTATIONS: Record<ItemArchetype, OrientationPreset[]> = {
  saucepan: VESSEL_ORIENTS,
  skillet: VESSEL_ORIENTS.filter((o) => o.id !== "mouthUp"),
  bowl: [
    P("upsideDown", "Upside down"),
    P("mouthUp", "Mouth up"),
    P("side", "On its side"),
  ],
  smallPlate: [P("flat", "Flat"), P("upright", "Upright, facing front"), P("uprightSide", "Upright, facing side")],
  dinnerPlate: [P("flat", "Flat"), P("upright", "Upright, facing front"), P("uprightSide", "Upright, facing side")],
  mug: [P("upright", "Upright"), P("upsideDown", "Upside down"), P("side", "On its side")],
  tallGlass: [P("upright", "Upright"), P("upsideDown", "Upside down"), P("side", "On its side")],
  ramekin: [P("upright", "Upright"), P("upsideDown", "Upside down")],
  bakingSheet: [P("flat", "Flat"), P("flatTurned", "Flat, turned 90°"), P("upright", "Standing on edge")],
  silverware: [P("flat", "Lying flat, along depth"), P("flatTurned", "Lying flat, along width")],
};

export function defaultOrientation(a: ItemArchetype): string {
  return ORIENTATIONS[a][0].id;
}

// ---------------------------------------------------------------------------
// Shape description: a pose maps a point in the canonical local frame to the
// oriented mask frame (fwd = canonical -> mask, toCanonical = transpose(fwd)).
// Both legacy preset names and all 24 canonical 3-axis rotation IDs are valid.
// ---------------------------------------------------------------------------

const ROT_Y_180: M3 = [-1, 0, 0, 0, 1, 0, 0, 0, -1];
const ROT_Y_90: M3 = [0, 0, 1, 0, 1, 0, -1, 0, 0];
const ROT_Y_270: M3 = [0, 0, -1, 0, 1, 0, 1, 0, 0];
const FLIP_X: M3 = [1, 0, 0, 0, -1, 0, 0, 0, -1];

function legacyToCanonical(a: ItemArchetype, o: string): M3 | null {
  const vessel = a === "saucepan" || a === "skillet" || a === "bowl";
  if (vessel) {
    switch (o) {
      case "upsideDown":
        return IDENTITY_M3;
      case "upsideDownBack":
        return ROT_Y_180;
      case "upsideDownLeft":
        return ROT_Y_90;
      case "upsideDownRight":
        return ROT_Y_270;
      case "mouthUp":
        return FLIP_X;
      case "sideLeft":
        return [0, -1, 0, 1, 0, 0, 0, 0, 1];
      case "sideRight":
        return [0, 1, 0, -1, 0, 0, 0, 0, 1];
      case "sideBack":
        return mulM3([0, -1, 0, 1, 0, 0, 0, 0, 1], ROT_Y_90);
      case "side":
        return [0, -1, 0, 1, 0, 0, 0, 0, 1];
      default:
        return null;
    }
  }
  if (a === "smallPlate" || a === "dinnerPlate") {
    if (o === "flat") return IDENTITY_M3;
    if (o === "upright") return [1, 0, 0, 0, 0, 1, 0, -1, 0];
    if (o === "uprightSide") return [0, 0, 1, 1, 0, 0, 0, 1, 0];
    return null;
  }
  if (a === "mug" || a === "tallGlass" || a === "ramekin") {
    if (o === "upright") return IDENTITY_M3;
    if (o === "upsideDown") return FLIP_X;
    if (o === "side") return [0, -1, 0, 1, 0, 0, 0, 0, 1];
    return null;
  }
  if (a === "bakingSheet") {
    if (o === "flat") return IDENTITY_M3;
    if (o === "flatTurned") return ROT_Y_90;
    if (o === "upright") return [1, 0, 0, 0, 0, 1, 0, -1, 0];
    return null;
  }
  if (a === "silverware") {
    if (o === "flat") return IDENTITY_M3;
    if (o === "flatTurned") return ROT_Y_90;
    return null;
  }
  return null;
}

/**
 * Resolve either a legacy preset name or a canonical 3-axis rotation ID (e.g. "+x,+y,+z")
 * to its forward 3x3 rotation matrix (canonical item frame -> oriented mask frame).
 */
export function resolveOrientationMatrix(a: ItemArchetype, o: string): M3 | null {
  const legacy = legacyToCanonical(a, o);
  if (legacy) return transposeM3(legacy);
  return orientationIdToMatrix(o);
}

export function isOrientation(a: ItemArchetype, o: string): boolean {
  return resolveOrientationMatrix(a, o) !== null;
}

/** Compose a ±90° world-axis rotation around the item's dead centre onto the current orientation. */
export function rotateOrientationAxis(a: ItemArchetype, current: string, axis: Axis, dir: TurnDir = 1): string {
  const cur = resolveOrientationMatrix(a, current);
  if (!cur) throw new Error(`Unknown orientation ${current} for ${a}`);
  return matrixToOrientationId(rotateMatrix(cur, axis, dir));
}

/**
 * Standing plates cannot balance vertically in a dishwasher: they lean forward
 * (+z, around world +X) when facing front/back, or sideways (+x, around world -Z)
 * when spun 90°. Returns null for flat plates and other archetypes.
 */
export function standingPlateLeanAxis(a: ItemArchetype, orientation: string): LeanAxis | null {
  if (a !== "smallPlate" && a !== "dinnerPlate") return null;
  const fwd = resolveOrientationMatrix(a, orientation);
  if (!fwd) return null;
  const normal = applyM3(fwd, [0, 1, 0]);
  if (Math.abs(normal[2]) > 0.5) return "x";
  if (Math.abs(normal[0]) > 0.5) return "z";
  return null;
}

// Inside tests in the canonical frame. Each returns true if point p is in material.
type Pred = (p: Vec3) => boolean;

interface Shape {
  solid: Pred;
  cavity: Pred;
  /** Bounding radius around origin in canonical frame, for raster range. */
  extent: number;
}

const inBox = (p: Vec3, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) =>
  p[0] >= x0 && p[0] <= x1 && p[1] >= y0 && p[1] <= y1 && p[2] >= z0 && p[2] <= z1;

function vesselShape(
  radius: number,
  height: number,
  wall: number,
  base: number,
  handle: { handleLength: number; handleWidth: number; handleThickness: number } | null,
): Shape {
  const ri = radius - wall;
  const solid: Pred = (p) => {
    const r = Math.hypot(p[0], p[2]);
    if (p[1] >= 0 && p[1] <= height && r <= radius && r >= ri) return true;
    if (p[1] >= height - base && p[1] <= height && r <= radius) return true;
    if (handle) {
      const y0 = 0.3;
      if (
        inBox(
          p,
          -handle.handleWidth / 2,
          handle.handleWidth / 2,
          y0,
          y0 + handle.handleThickness,
          radius - 0.5,
          radius + handle.handleLength,
        )
      )
        return true;
    }
    return false;
  };
  const cavity: Pred = (p) => {
    const r = Math.hypot(p[0], p[2]);
    return p[1] >= 0 && p[1] < height - base && r < ri;
  };
  return { solid, cavity, extent: Math.max(height, radius + (handle ? handle.handleLength : 0)) + 1 };
}

function bowlShape(): Shape {
  const { radius: R, height: H, wall, footRadius } = BOWL;
  const outer = (y: number) => {
    const t = Math.max(0, Math.min(1, y / H));
    return R + (footRadius - R) * t;
  };
  const solid: Pred = (p) => {
    if (p[1] < 0 || p[1] > H) return false;
    const r = Math.hypot(p[0], p[2]);
    const ro = outer(p[1]);
    if (r > ro) return false;
    if (r >= ro - wall) return true;
    return p[1] >= H - wall;
  };
  const cavity: Pred = (p) => {
    if (p[1] < 0 || p[1] >= H - wall) return false;
    const r = Math.hypot(p[0], p[2]);
    return r < outer(p[1]) - wall;
  };
  return { solid, cavity, extent: Math.max(R, H) + 1 };
}

function plateShape(radius: number, thickness: number): Shape {
  const solid: Pred = (p) => Math.hypot(p[0], p[2]) <= radius && p[1] >= 0 && p[1] <= thickness;
  return { solid, cavity: () => false, extent: radius + 1 };
}

function cupShape(
  rTop: number,
  rBot: number,
  height: number,
  wall: number,
  base: number,
  handle: { reach: number; width: number } | null,
): Shape {
  const outer = (y: number) => rBot + (rTop - rBot) * Math.max(0, Math.min(1, y / height));
  const solid: Pred = (p) => {
    const r = Math.hypot(p[0], p[2]);
    if (p[1] >= 0 && p[1] <= height && r <= outer(p[1]) && r >= outer(p[1]) - wall) return true;
    if (p[1] >= 0 && p[1] <= base && r <= outer(p[1])) return true;
    if (handle) {
      if (inBox(p, rBot, rTop + handle.reach, height * 0.25, height * 0.8, -handle.width / 2, handle.width / 2)) {
        const innerGap = inBox(
          p,
          rTop + 0.6,
          rTop + handle.reach - 0.8,
          height * 0.25 + 0.8,
          height * 0.8 - 0.8,
          -handle.width,
          handle.width,
        );
        if (!innerGap) return true;
      }
    }
    return false;
  };
  const cavity: Pred = (p) => {
    const r = Math.hypot(p[0], p[2]);
    return p[1] > base && p[1] <= height && r < outer(p[1]) - wall;
  };
  return { solid, cavity, extent: Math.max(height, rTop, rBot) + (handle ? handle.reach : 0) + 1 };
}

function sheetShape(): Shape {
  const { width: W, depth: D, thickness: T } = BAKING_SHEET;
  const solid: Pred = (p) => inBox(p, -W / 2, W / 2, 0, T, -D / 2, D / 2);
  return { solid, cavity: () => false, extent: Math.max(W, D) / 2 + 1 };
}

function silverwareShape(): Shape {
  const { width: W, thickness: T, length: L } = SILVERWARE;
  const solid: Pred = (p) => inBox(p, -W / 2, W / 2, 0, T, -L / 2, L / 2);
  return { solid, cavity: () => false, extent: L / 2 + 1 };
}

function shapeFor(a: ItemArchetype): Shape {
  switch (a) {
    case "saucepan":
      return vesselShape(SAUCEPAN.radius, SAUCEPAN.height, SAUCEPAN.wall, SAUCEPAN.baseThickness, SAUCEPAN);
    case "skillet":
      return vesselShape(SKILLET.radius, SKILLET.height, SKILLET.wall, SKILLET.baseThickness, SKILLET);
    case "bowl":
      return bowlShape();
    case "smallPlate":
      return plateShape(SMALL_PLATE.radius, SMALL_PLATE.thickness);
    case "dinnerPlate":
      return plateShape(DINNER_PLATE.radius, DINNER_PLATE.thickness);
    case "mug":
      return cupShape(MUG.radius, MUG.radius, MUG.height, MUG.wall, MUG.baseThickness, { reach: MUG.handleReach, width: MUG.handleWidth });
    case "tallGlass":
      return cupShape(TALL_GLASS.radiusTop, TALL_GLASS.radiusBottom, TALL_GLASS.height, TALL_GLASS.wall, TALL_GLASS.baseThickness, null);
    case "ramekin":
      return cupShape(RAMEKIN.radius, RAMEKIN.radius, RAMEKIN.height, RAMEKIN.wall, RAMEKIN.baseThickness, null);
    case "bakingSheet":
      return sheetShape();
    case "silverware":
      return silverwareShape();
  }
}

// ---------------------------------------------------------------------------
// Rasterization
// ---------------------------------------------------------------------------

const SUB = [-1 / 3, 0, 1 / 3]; // 3x3x3 sub-samples per voxel, offsets in voxel units

function cellPoint(i: number, j: number, k: number, sx: number, sy: number, sz: number): Vec3 {
  const s = VOXEL_CM;
  return [(i + sx) * s, (j + 0.5 + sy) * s, (k + sz) * s];
}

function rasterize(a: ItemArchetype, o: string, leanDeg = 0): VoxelMask {
  const s = VOXEL_CM;
  const fwd = resolveOrientationMatrix(a, o);
  if (!fwd) throw new Error(`Unknown orientation ${o} for ${a}`);
  const inv = transposeM3(fwd); // mask-frame direction -> canonical direction
  const shape = shapeFor(a);
  const e = shape.extent;

  // Lowest material point in the mask frame, so the item rests on y = 0.
  let matMinY = Infinity;
  const step = s / 4;
  for (let x = -e; x <= e; x += step)
    for (let y = -e; y <= e; y += step)
      for (let z = -e; z <= e; z += step) {
        if (!shape.solid([x, y, z])) continue;
        const m = applyM3(fwd, [x, y, z]);
        if (m[1] < matMinY) matMinY = m[1];
      }
  const lift = -matMinY;

  // Mouth-up saucepan: its handle rises straight up from the rim and reaches the
  // spray-wand clearance, rotated to whichever side canonical +z points in mask XZ.
  const leanAxis = leanDeg > 0 ? standingPlateLeanAxis(a, o) : null;
  const theta = leanAxis ? (leanDeg * Math.PI) / 180 : 0;
  const cosT = Math.cos(theta);
  const sinT = Math.sin(theta);
  // Small upward offset so the tilted bottom rim rests cleanly at y >= 0
  const leanLift = leanAxis ? (VOXEL_CM * 0.5) * sinT : 0;

  const range = Math.ceil((2 * e + 4) / s) + 2;
  const shell: GridCoord[] = [];
  const cavity: GridCoord[] = [];
  for (let i = -range; i <= range; i++)
    for (let j = 0; j <= range; j++)
      for (let k = -range; k <= range; k++) {
        let hitSolid = false;
        let hitCavity = false;
        for (const sx of SUB)
          for (const sy of SUB)
            for (const sz of SUB) {
              const m = cellPoint(i, j, k, sx, sy, sz);
              let ux = m[0];
              let uy = m[1] - leanLift;
              let uz = m[2];
              if (leanAxis === "x") {
                // Inverse of +theta around +X (which leans top toward +z)
                const ny = uy * cosT + uz * sinT;
                const nz = -uy * sinT + uz * cosT;
                uy = ny;
                uz = nz;
              } else if (leanAxis === "z") {
                // Inverse of -theta around +Z (which leans top toward +x)
                const nx = ux * cosT - uy * sinT;
                const ny = ux * sinT + uy * cosT;
                ux = nx;
                uy = ny;
              }
              const c = applyM3(inv, [ux, uy - lift, uz]);
              if (shape.solid(c)) hitSolid = true;
              else if (shape.cavity(c)) hitCavity = true;
            }
        if (hitSolid) shell.push([i, j, k]);
        else if (hitCavity) cavity.push([i, j, k]);
      }

  if (shell.length === 0) throw new Error(`Empty voxelization for ${a}/${o}`);
  return pack(a, o, shell, cavity, [0, lift, 0]);
}

function pack(a: ItemArchetype, o: string, shell: GridCoord[], cavity: GridCoord[], pivot: Vec3): VoxelMask {
  const all = [...shell, ...cavity];
  const min: [number, number, number] = [Infinity, Infinity, Infinity];
  const max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
  for (const c of all)
    for (let d = 0; d < 3; d++) {
      min[d] = Math.min(min[d], c[d]);
      max[d] = Math.max(max[d], c[d]);
    }
  const flat = (cs: GridCoord[]) => {
    const out = new Int16Array(cs.length * 3);
    cs.forEach((c, n) => {
      out[n * 3] = c[0];
      out[n * 3 + 1] = c[1];
      out[n * 3 + 2] = c[2];
    });
    return out;
  };
  const sMin = [Infinity, Infinity, Infinity];
  const sMax = [-Infinity, -Infinity, -Infinity];
  for (const c of shell)
    for (let d = 0; d < 3; d++) {
      sMin[d] = Math.min(sMin[d], c[d]);
      sMax[d] = Math.max(sMax[d], c[d]);
    }
  return {
    archetype: a,
    orientation: o,
    shell: flat(shell),
    cavity: flat(cavity),
    shellCount: shell.length,
    cavityCount: cavity.length,
    min,
    max,
    pivot,
    centerCm: [
      ((sMin[0] + sMax[0]) / 2) * VOXEL_CM,
      ((sMin[1] + sMax[1] + 1) / 2) * VOXEL_CM,
      ((sMin[2] + sMax[2]) / 2) * VOXEL_CM,
    ],
    sizeCm: [(sMax[0] - sMin[0] + 1) * VOXEL_CM, (sMax[1] - sMin[1] + 1) * VOXEL_CM, (sMax[2] - sMin[2] + 1) * VOXEL_CM],
  };
}

const cache = new Map<string, VoxelMask>();

export function getMask(
  archetype: ItemArchetype,
  orientation: string = defaultOrientation(archetype),
  leanDeg = 0,
): VoxelMask {
  const deg = Math.max(0, Math.round(leanDeg));
  const k = `${archetype}|${orientation}|${deg}`;
  let m = cache.get(k);
  if (!m) {
    if (!isOrientation(archetype, orientation)) throw new Error(`Unknown orientation ${orientation} for ${archetype}`);
    m = rasterize(archetype, orientation, deg);
    cache.set(k, m);
  }
  return m;
}

export function maskCells(arr: Int16Array): GridCoord[] {
  const out: GridCoord[] = [];
  for (let n = 0; n < arr.length; n += 3) out.push([arr[n], arr[n + 1], arr[n + 2]]);
  return out;
}

/** Row-major 3x3 rotation mapping canonical item frame to oriented mask frame. */
export function getPoseMatrix(archetype: ItemArchetype, orientation: string = defaultOrientation(archetype)): M3 {
  const fwd = resolveOrientationMatrix(archetype, orientation);
  if (!fwd) throw new Error(`Unknown orientation ${orientation} for ${archetype}`);
  return fwd;
}

export function clearMaskCache(): void {
  cache.clear();
}
