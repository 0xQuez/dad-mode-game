import type { ItemArchetype, PlacementResult, RackId } from "./types";
import type { Load } from "./game";
import { DISHWASHER, VOXEL_CM } from "./dishwasher";

/**
 * Natural pose candidates per dish type and rack, best first. The game tries them
 * in order at the hovered spot and uses the first that fits, so the player rarely
 * needs the X/Y/Z controls.
 *
 *  - Plates: standing in a slot, facing front (the gravity settle then leans them
 *    forward into the cascade). If no standing slot fits there, lie flat.
 *  - Bowls: face-down (upside down) so water drains; then on edge facing front
 *    (mouth toward the door); then other on-edge facings. Never mouth-up.
 *  - Saucepans / skillets: mouth-down, trying each handle direction so the handle
 *    stays clear of the spray wand; then tipped on a side.
 *  - Cups, glasses, ramekins: upside down so water drains.
 *  - Baking sheet: on edge against the back; otherwise flat.
 *  - Silverware: lying flat.
 *
 * Bowls and plates (round, handle-free dishes) should show their eating side to
 * the door. When the front-facing pose does not fit at the hovered spot, the
 * auto-pose looks for a front-facing spot within FRONT_SNAP_CM before accepting a
 * sideways pose (see chooseAutoPose).
 */

/** Bowl on edge with its mouth (eating side) toward the door (+z). */
export const BOWL_EDGE_FRONT = "+x,-z,+y";
const BOWL_EDGE_RIGHT = "+y,-x,+z";
const BOWL_EDGE_BACK = "+x,+z,-y";
const BOWL_EDGE_LEFT = "side";

/** How far (cm) auto-pose may slide a bowl or plate to keep it facing the door. */
export const FRONT_SNAP_CM = 9;

export function naturalOrientations(archetype: ItemArchetype, rack: RackId): string[] {
  switch (archetype) {
    case "smallPlate":
    case "dinnerPlate":
      return ["upright", "uprightSide", "flat"];
    case "bowl":
      return ["upsideDown", BOWL_EDGE_FRONT, BOWL_EDGE_RIGHT, BOWL_EDGE_BACK, BOWL_EDGE_LEFT];
    case "saucepan":
    case "skillet":
      return rack === "bottom"
        ? ["upsideDown", "upsideDownBack", "upsideDownLeft", "upsideDownRight", "sideLeft", "sideRight", "sideBack"]
        : ["sideLeft", "sideRight", "sideBack", "upsideDown", "upsideDownBack", "upsideDownLeft", "upsideDownRight"];
    case "mug":
    case "tallGlass":
    case "ramekin":
      return ["upsideDown", "upright"];
    case "bakingSheet":
      return ["upright", "flat", "flatTurned"];
    case "silverware":
      return ["flat", "flatTurned"];
  }
}

export interface AutoPose {
  orientation: string;
  result: PlacementResult;
  /** Where the pose goes: the hovered spot, or a nearby spot when snapped to keep facing the door. */
  x: number;
  z: number;
}

function facesFrontPoses(archetype: ItemArchetype): string[] | null {
  if (archetype === "bowl") return ["upsideDown", BOWL_EDGE_FRONT];
  if (archetype === "smallPlate" || archetype === "dinnerPlate") return ["upright"];
  return null;
}

const SNAP_OFFSETS: readonly [number, number][] = (() => {
  const n = Math.ceil(FRONT_SNAP_CM / VOXEL_CM);
  const out: [number, number, number][] = [];
  for (let i = -n; i <= n; i++)
    for (let j = -n; j <= n; j++) {
      if (i === 0 && j === 0) continue;
      const d = Math.hypot(i, j) * VOXEL_CM;
      if (d <= FRONT_SNAP_CM + 1e-9) out.push([i * VOXEL_CM, j * VOXEL_CM, d]);
    }
  out.sort((a, b) => a[2] - b[2]);
  return out.map(([dx, dz]) => [dx, dz]);
})();

/**
 * Pick the natural pose for itemId at (x, z) on rack. Returns the first candidate
 * that fits without blocking the spray wand; otherwise the first that fits at all
 * (spray warning shown); otherwise the first candidate with its failing preview so
 * the red ghost explains why.
 *
 * For bowls and plates: if the spot would otherwise take a sideways pose, first try
 * the nearest spot within FRONT_SNAP_CM where a front-facing pose fits (bowls may
 * also be face-down there). Only if none exists does it fall back to sideways.
 */
export function chooseAutoPose(
  load: Load,
  itemId: string,
  archetype: ItemArchetype,
  rack: RackId,
  x: number,
  z: number,
): AutoPose {
  const here = chooseAt(load, itemId, archetype, rack, x, z);
  const front = facesFrontPoses(archetype);
  if (!front || !here.result.ok || front.includes(here.orientation)) return here;

  const rackSpec = DISHWASHER.racks[rack];
  let blockedSnap: AutoPose | null = null;
  for (const [dx, dz] of SNAP_OFFSETS) {
    const nx = x + dx;
    const nz = z + dz;
    if (nx < rackSpec.minX || nx > rackSpec.maxX || nz < rackSpec.minZ || nz > rackSpec.maxZ) continue;
    for (const orientation of front) {
      const result = load.preview({ itemId, orientation, rack, x: nx, z: nz });
      if (!result.ok) continue;
      if (!result.sprayWandBlocked) return { orientation, result, x: nx, z: nz };
      blockedSnap ??= { orientation, result, x: nx, z: nz };
    }
  }
  // A sideways pose that keeps the spray wand clear beats a front-facing one that jams it.
  if (blockedSnap && here.result.sprayWandBlocked) return blockedSnap;
  return here;
}

function chooseAt(
  load: Load,
  itemId: string,
  archetype: ItemArchetype,
  rack: RackId,
  x: number,
  z: number,
): AutoPose {
  const cands = naturalOrientations(archetype, rack);
  let firstOk: AutoPose | null = null;
  let first: AutoPose | null = null;
  for (const orientation of cands) {
    const result = load.preview({ itemId, orientation, rack, x, z });
    const pose = { orientation, result, x, z };
    first ??= pose;
    if (!result.ok) continue;
    if (!result.sprayWandBlocked) return pose;
    firstOk ??= pose;
  }
  return firstOk ?? first!;
}
