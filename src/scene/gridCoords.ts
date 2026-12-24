import {
  BOTTOM_FLOOR_Y,
  GRID_COLS,
  GRID_ROWS,
  RACK_HALF_D_CM,
  RACK_HALF_W_CM,
  TOP_FLOOR_Y,
  UNIT_CM,
  cellCenterX,
  cellCenterZ,
  worldToCell,
} from "../engine/grid/rackGrid.ts";
import type { FootprintDef, RackId } from "../engine/grid/types.ts";

export {
  BOTTOM_FLOOR_Y,
  GRID_COLS,
  GRID_ROWS,
  RACK_HALF_D_CM,
  RACK_HALF_W_CM,
  TOP_FLOOR_Y,
  UNIT_CM,
  cellCenterX,
  cellCenterZ,
  worldToCell,
};

export function rackFloorY(rack: RackId): number {
  return rack === "bottom" ? BOTTOM_FLOOR_Y : TOP_FLOOR_Y;
}

/** Bounding center of a footprint relative to its anchor cell (0,0), in cm. */
export function footprintBoundsCm(fp: FootprintDef): {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  centerX: number;
  centerZ: number;
  widthCm: number;
  depthCm: number;
} {
  let minDx = Infinity;
  let maxDx = -Infinity;
  let minDz = Infinity;
  let maxDz = -Infinity;
  for (const c of fp.cells) {
    if (c.dx < minDx) minDx = c.dx;
    if (c.dx > maxDx) maxDx = c.dx;
    if (c.dz < minDz) minDz = c.dz;
    if (c.dz > maxDz) maxDz = c.dz;
  }
  const minX = (minDx - 0.5) * UNIT_CM;
  const maxX = (maxDx + 0.5) * UNIT_CM;
  const minZ = (minDz - 0.5) * UNIT_CM;
  const maxZ = (maxDz + 0.5) * UNIT_CM;
  return {
    minX,
    maxX,
    minZ,
    maxZ,
    centerX: (minX + maxX) / 2,
    centerZ: (minZ + maxZ) / 2,
    widthCm: maxX - minX,
    depthCm: maxZ - minZ,
  };
}

/** Convert a pointer ray hit on the rack floor (world cm) into the best anchor cell for a footprint. */
export function worldToAnchorCell(
  wx: number,
  wz: number,
  fp: FootprintDef,
): { x: number; z: number } {
  const b = footprintBoundsCm(fp);
  // Shift hit point so dragging centers the dish body under the finger
  const adjX = wx - b.centerX;
  const adjZ = wz - b.centerZ;
  const x = Math.round((adjX + RACK_HALF_W_CM) / UNIT_CM - 0.5);
  const z = Math.round((adjZ + RACK_HALF_D_CM) / UNIT_CM - 0.5);
  return {
    x: Math.max(0, Math.min(GRID_COLS - 1, x)),
    z: Math.max(0, Math.min(GRID_ROWS - 1, z)),
  };
}
