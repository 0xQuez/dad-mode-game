import type { ArchetypeDims, GridCoord, ItemArchetype, OrientationPreset, Vec3, VoxelMask } from "./types";
import { VOXEL_CM } from "./dishwasher";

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
  /** Mouth-up: the handle rises from the rim by this much (and jams the spray wand). */
  mouthUpHandleRise: 18,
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

export function isOrientation(a: ItemArchetype, o: string): boolean {
  return ORIENTATIONS[a].some((p) => p.id === o);
}

// ---------------------------------------------------------------------------
// Shape description: a pose maps a point in the oriented mask frame (cm) back to
// the canonical local frame, where the inside tests are written.
// ---------------------------------------------------------------------------

type M3 = readonly [number, number, number, number, number, number, number, number, number];
const I: M3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
// Row-major 3x3.
function mul(a: M3, b: M3): M3 {
  const r: number[] = [];
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 3; j++) r.push(a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]);
  return r as unknown as M3;
}
function transpose(a: M3): M3 {
  return [a[0], a[3], a[6], a[1], a[4], a[7], a[2], a[5], a[8]];
}
const ROT_Y_180: M3 = [-1, 0, 0, 0, 1, 0, 0, 0, -1];
const ROT_Y_90: M3 = [0, 0, 1, 0, 1, 0, -1, 0, 0];
const ROT_Y_270: M3 = [0, 0, -1, 0, 1, 0, 1, 0, 0];
// Flip upside down about x (y -> -y, z -> -z).
const FLIP_X: M3 = [1, 0, 0, 0, -1, 0, 0, 0, -1];
// Tip onto side: canonical +y goes to world -x (base toward left wall). (x,y,z) -> (-y, x, z)?
// We define rotations as "mask -> canonical" below, so we build forward maps and invert by transpose.

interface Pose {
  /** Rotation mapping mask-frame direction to canonical-frame direction. */
  toCanonical: M3;
  /** Canonical-frame point that sits at the mask-frame origin before lifting to rest on y=0. */
  mouthUpHandle?: boolean;
}

function poseFor(a: ItemArchetype, o: string): Pose {
  const vessel = a === "saucepan" || a === "skillet" || a === "bowl";
  if (vessel) {
    switch (o) {
      case "upsideDown":
        return { toCanonical: I };
      case "upsideDownBack":
        return { toCanonical: ROT_Y_180 };
      case "upsideDownLeft":
        return { toCanonical: ROT_Y_90 };
      case "upsideDownRight":
        return { toCanonical: ROT_Y_270 };
      case "mouthUp":
        return { toCanonical: FLIP_X, mouthUpHandle: a === "saucepan" };
      case "sideLeft":
        // mask -> canonical: canonical y axis points to mask -x. Rotation: mask (x,y,z) -> canonical (-y, x, z)? check later
        return { toCanonical: [0, -1, 0, 1, 0, 0, 0, 0, 1] };
      case "sideRight":
        return { toCanonical: [0, 1, 0, -1, 0, 0, 0, 0, 1] };
      case "sideBack":
        return { toCanonical: mul([0, -1, 0, 1, 0, 0, 0, 0, 1], ROT_Y_90) };
      case "side":
        return { toCanonical: [0, -1, 0, 1, 0, 0, 0, 0, 1] };
    }
  }
  if (a === "smallPlate" || a === "dinnerPlate") {
    if (o === "flat") return { toCanonical: I };
    // canonical plate normal is +y. Upright: normal -> +z (facing front) or +x.
    if (o === "upright") return { toCanonical: [1, 0, 0, 0, 0, 1, 0, -1, 0] };
    if (o === "uprightSide") return { toCanonical: [0, 0, 1, 1, 0, 0, 0, 1, 0] };
  }
  if (a === "mug" || a === "tallGlass" || a === "ramekin") {
    if (o === "upright") return { toCanonical: I };
    if (o === "upsideDown") return { toCanonical: FLIP_X };
    if (o === "side") return { toCanonical: [0, -1, 0, 1, 0, 0, 0, 0, 1] };
  }
  if (a === "bakingSheet") {
    if (o === "flat") return { toCanonical: I };
    if (o === "flatTurned") return { toCanonical: ROT_Y_90 };
    if (o === "upright") return { toCanonical: [1, 0, 0, 0, 0, 1, 0, -1, 0] };
  }
  if (a === "silverware") {
    if (o === "flat") return { toCanonical: I };
    if (o === "flatTurned") return { toCanonical: ROT_Y_90 };
  }
  throw new Error(`Unknown orientation ${o} for ${a}`);
}

function apply(m: M3, p: Vec3): Vec3 {
  return [
    m[0] * p[0] + m[1] * p[1] + m[2] * p[2],
    m[3] * p[0] + m[4] * p[1] + m[5] * p[2],
    m[6] * p[0] + m[7] * p[1] + m[8] * p[2],
  ];
}

// Inside tests in the canonical frame. Each returns true if point p is in material.
type Pred = (p: Vec3) => boolean;

interface Shape {
  solid: Pred;
  cavity: Pred;
  /** Extra material only present in some orientations (mouth-up raised handle), in mask frame. */
  extraSolid?: Pred;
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
  // Upside-down bowl: rim radius R at y=0, tapering to footRadius at y=H.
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
    return p[1] >= H - wall; // foot/base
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
  uprightCavityOpenTop: boolean,
): Shape {
  void uprightCavityOpenTop;
  const outer = (y: number) => rBot + (rTop - rBot) * Math.max(0, Math.min(1, y / height));
  const solid: Pred = (p) => {
    const r = Math.hypot(p[0], p[2]);
    if (p[1] >= 0 && p[1] <= height && r <= outer(p[1]) && r >= outer(p[1]) - wall) return true;
    if (p[1] >= 0 && p[1] <= base && r <= outer(p[1])) return true;
    if (handle) {
      // loop handle on +x side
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
  // Flat sheet: no meaningful enclosed cavity. A ramekin on top is pointless stacking.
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
      return cupShape(MUG.radius, MUG.radius, MUG.height, MUG.wall, MUG.baseThickness, { reach: MUG.handleReach, width: MUG.handleWidth }, true);
    case "tallGlass":
      return cupShape(TALL_GLASS.radiusTop, TALL_GLASS.radiusBottom, TALL_GLASS.height, TALL_GLASS.wall, TALL_GLASS.baseThickness, null, true);
    case "ramekin":
      return cupShape(RAMEKIN.radius, RAMEKIN.radius, RAMEKIN.height, RAMEKIN.wall, RAMEKIN.baseThickness, null, true);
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

/**
 * Lattice: cell (i, j, k) spans x in [(i-0.5)s, (i+0.5)s), z in [(k-0.5)s, (k+0.5)s),
 * y in [j*s, (j+1)*s). So the mask-frame origin (body centre in x/z) is the centre of
 * cell (0, *, 0), and cell j=0 rests on y=0.
 */
function cellPoint(i: number, j: number, k: number, sx: number, sy: number, sz: number): Vec3 {
  const s = VOXEL_CM;
  return [(i + sx) * s, (j + 0.5 + sy) * s, (k + sz) * s];
}

function rasterize(a: ItemArchetype, o: string): VoxelMask {
  const s = VOXEL_CM;
  const pose = poseFor(a, o);
  const shape = shapeFor(a);
  const inv = pose.toCanonical; // mask-frame direction -> canonical direction
  const fwd = transpose(inv); // canonical -> mask frame
  const e = shape.extent;

  // Lowest material point in the mask frame, so the item rests on y = 0.
  let matMinY = Infinity;
  const step = s / 4;
  for (let x = -e; x <= e; x += step)
    for (let y = -e; y <= e; y += step)
      for (let z = -e; z <= e; z += step) {
        if (!shape.solid([x, y, z])) continue;
        const m = apply(fwd, [x, y, z]);
        if (m[1] < matMinY) matMinY = m[1];
      }
  const lift = -matMinY;

  // Mouth-up saucepan: its handle rises straight up from the rim and reaches the
  // spray-wand clearance. Tested directly in the mask frame.
  const raised = pose.mouthUpHandle === true;
  const raisedHandle = (m: Vec3): boolean => {
    if (!raised) return false;
    const rimTop = SAUCEPAN.height;
    const zAttach = -(SAUCEPAN.radius - 0.5); // canonical +z maps to mask -z under FLIP_X
    const hw = SAUCEPAN.handleWidth / 2;
    const ht = SAUCEPAN.handleThickness / 2;
    return (
      Math.abs(m[0]) <= hw &&
      m[2] >= zAttach - ht &&
      m[2] <= zAttach + ht &&
      m[1] >= rimTop - 1.0 &&
      m[1] <= rimTop + SAUCEPAN.mouthUpHandleRise
    );
  };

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
              if (raisedHandle(m)) {
                hitSolid = true;
                continue;
              }
              const c = apply(inv, [m[0], m[1] - lift, m[2]]);
              if (shape.solid(c)) hitSolid = true;
              else if (shape.cavity(c)) hitCavity = true;
            }
        if (hitSolid) shell.push([i, j, k]);
        else if (hitCavity) cavity.push([i, j, k]);
      }

  if (shell.length === 0) throw new Error(`Empty voxelization for ${a}/${o}`);
  // Pivot: mask-frame origin is x=0,z=0 (centre of cell i=0,k=0); its height is the
  // canonical origin lifted. Renderers place the canonical mesh at the pivot.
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
    sizeCm: [(sMax[0] - sMin[0] + 1) * VOXEL_CM, (sMax[1] - sMin[1] + 1) * VOXEL_CM, (sMax[2] - sMin[2] + 1) * VOXEL_CM],
  };
}

const cache = new Map<string, VoxelMask>();

export function getMask(archetype: ItemArchetype, orientation: string = defaultOrientation(archetype)): VoxelMask {
  const k = `${archetype}|${orientation}`;
  let m = cache.get(k);
  if (!m) {
    if (!isOrientation(archetype, orientation)) throw new Error(`Unknown orientation ${orientation} for ${archetype}`);
    m = rasterize(archetype, orientation);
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
  if (!isOrientation(archetype, orientation)) throw new Error(`Unknown orientation ${orientation} for ${archetype}`);
  return transpose(poseFor(archetype, orientation).toCanonical);
}

export function clearMaskCache(): void {
  cache.clear();
}

