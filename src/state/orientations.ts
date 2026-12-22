import {
  applyM3,
  getPoseMatrix,
  isSmallDish,
  rotateOrientationAxis,
  type Axis,
  type ItemArchetype,
  type RackId,
  type TurnDir,
  type Vec3,
} from "../engine";

export const ARCHETYPE_SHORT_LABEL: Record<ItemArchetype, string> = {
  saucepan: "Saucepan",
  skillet: "Skillet",
  bowl: "Bowl",
  smallPlate: "Small Plate",
  dinnerPlate: "Dinner Plate",
  mug: "Mug",
  tallGlass: "Tall Glass",
  bakingSheet: "Baking Sheet",
  ramekin: "Ramekin",
  silverware: "Silverware",
};

export const ARCHETYPE_ICON: Record<ItemArchetype, string> = {
  saucepan: "🍲",
  skillet: "🍳",
  bowl: "🥣",
  smallPlate: "🍽️",
  dinnerPlate: "⚪",
  mug: "☕",
  tallGlass: "🥛",
  bakingSheet: "▭",
  ramekin: "🧁",
  silverware: "🍴",
};

export function isMetalArchetype(a: ItemArchetype): boolean {
  return a === "saucepan" || a === "skillet" || a === "bakingSheet" || a === "silverware";
}

export function suggestedRack(a: ItemArchetype): RackId {
  if (
    a === "smallPlate" ||
    a === "dinnerPlate" ||
    a === "mug" ||
    a === "tallGlass" ||
    a === "ramekin" ||
    (a === "bowl" && isSmallDish(a))
  ) {
    return "top";
  }
  return "bottom";
}

function horizontalWallName(v: Vec3): string {
  if (v[2] > 0.5) return "Front";
  if (v[2] < -0.5) return "Back";
  if (v[0] > 0.5) return "Right";
  if (v[0] < -0.5) return "Left";
  return v[1] > 0 ? "Up" : "Down";
}

/** Human-readable orientation readout derived from the true 3x3 pose matrix. */
export function shortOrientationLabel(archetype: ItemArchetype, orientation: string): string {
  const m = getPoseMatrix(archetype, orientation);
  const up = applyM3(m, [0, 1, 0]); // canonical +y in world frame
  const fwd = applyM3(m, [0, 0, 1]); // canonical +z in world frame

  if (archetype === "saucepan" || archetype === "skillet" || archetype === "bowl") {
    const hasHandle = archetype !== "bowl";
    // Canonical +y points from rim -> base, so mouth opens toward -up.
    if (up[1] > 0.5) {
      return hasHandle ? `Upside-Down · Handle ${horizontalWallName(fwd)}` : "Upside-Down";
    }
    if (up[1] < -0.5) {
      return hasHandle ? `Mouth-Up · Handle ${horizontalWallName(fwd)}` : "Mouth-Up";
    }
    const mouthDir: Vec3 = [-up[0], -up[1], -up[2]];
    const face = horizontalWallName(mouthDir);
    return hasHandle ? `On Edge · Facing ${face}` : `On Edge · Facing ${face}`;
  }

  if (archetype === "mug" || archetype === "tallGlass" || archetype === "ramekin") {
    // Canonical +y points from base -> mouth.
    if (up[1] > 0.5) return "Upright";
    if (up[1] < -0.5) return "Upside-Down";
    return `On Side · Facing ${horizontalWallName(up)}`;
  }

  if (archetype === "smallPlate" || archetype === "dinnerPlate") {
    if (Math.abs(up[1]) > 0.5) return up[1] > 0 ? "Flat" : "Flat (Flipped)";
    return `Standing · Facing ${horizontalWallName(up)}`;
  }

  if (archetype === "bakingSheet") {
    if (Math.abs(up[1]) > 0.5) {
      const xDir = applyM3(m, [1, 0, 0]);
      return Math.abs(xDir[0]) > 0.5 ? "Flat (Wide)" : "Flat (Deep)";
    }
    return `On Edge · Facing ${horizontalWallName(up)}`;
  }

  // silverware: length along canonical +z
  if (Math.abs(fwd[1]) > 0.5) return "Standing Vertical";
  return Math.abs(fwd[2]) > 0.5 ? "Flat (Along Depth)" : "Flat (Along Width)";
}

/** Compose a ±90° world-axis rotation around the item's dead centre. */
export function rotateOnAxis(
  archetype: ItemArchetype,
  current: string,
  axis: Axis,
  dir: TurnDir = 1,
): string {
  return rotateOrientationAxis(archetype, current, axis, dir);
}
