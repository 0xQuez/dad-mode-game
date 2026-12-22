import type { ItemArchetype, PlacementResult, RackId } from "./types";
import type { Load } from "./game";

/**
 * Natural pose candidates per dish type and rack, best first. The game tries them
 * in order at the hovered spot and uses the first that fits, so the player rarely
 * needs the X/Y/Z controls.
 *
 *  - Plates: standing in a slot, facing front (the gravity settle then leans them
 *    forward into the cascade). If no standing slot fits there, lie flat.
 *  - Bowls: face-down (upside down) so water drains; then on edge; then mouth-up.
 *  - Saucepans / skillets: mouth-down, trying each handle direction so the handle
 *    stays clear of the spray wand; then tipped on a side.
 *  - Cups, glasses, ramekins: upside down so water drains.
 *  - Baking sheet: on edge against the back; otherwise flat.
 *  - Silverware: lying flat.
 */
export function naturalOrientations(archetype: ItemArchetype, rack: RackId): string[] {
  switch (archetype) {
    case "smallPlate":
    case "dinnerPlate":
      return ["upright", "uprightSide", "flat"];
    case "bowl":
      return ["upsideDown", "side"];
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
}

/**
 * Pick the natural pose for itemId at (x, z) on rack. Returns the first candidate
 * that fits without blocking the spray wand; otherwise the first that fits at all
 * (spray warning shown); otherwise the first candidate with its failing preview so
 * the red ghost explains why.
 */
export function chooseAutoPose(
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
    const pose = { orientation, result };
    first ??= pose;
    if (!result.ok) continue;
    if (!result.sprayWandBlocked) return pose;
    firstOk ??= pose;
  }
  return firstOk ?? first!;
}
