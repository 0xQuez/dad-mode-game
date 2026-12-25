import type { CellKind, ProngEdge, RackGridSpec, RackId } from "./types.ts";

export const UNIT_CM = 4.0;
export const GRID_COLS = 13; // 13 * 4 cm = 52 cm (matches Virgil's 52 cm rack)
export const GRID_ROWS = 12; // 12 * 4 cm = 48 cm (matches Virgil's 49 cm rack with 0.5 cm margin)
export const PRONG_HEIGHT_CM = 5.2;

export const BOTTOM_FLOOR_Y = 3.2;
export const TOP_FLOOR_Y = 36.0;
export const BOTTOM_CEILING_CM = 32.8; // underside of top rack
export const BOTTOM_SPRAY_MAX_CM = 26.0; // spray-wand disk clearance (29.2 cm world Y)
export const TOP_CEILING_CM = 24.0; // tub top (60.0 cm world Y)

export const RACK_HALF_W_CM = (GRID_COLS * UNIT_CM) / 2; // 26 cm
export const RACK_HALF_D_CM = (GRID_ROWS * UNIT_CM) / 2; // 24 cm

/** Convert grid cell (x, z) to world cm center. */
export function cellCenterX(x: number): number {
  return -RACK_HALF_W_CM + (x + 0.5) * UNIT_CM;
}

export function cellCenterZ(z: number): number {
  return -RACK_HALF_D_CM + (z + 0.5) * UNIT_CM;
}

/** Convert world cm (wx, wz) to nearest grid cell (clamped to rack bounds). */
export function worldToCell(wx: number, wz: number): { x: number; z: number } {
  const x = Math.max(0, Math.min(GRID_COLS - 1, Math.floor((wx + RACK_HALF_W_CM) / UNIT_CM)));
  const z = Math.max(0, Math.min(GRID_ROWS - 1, Math.floor((wz + RACK_HALF_D_CM) / UNIT_CM)));
  return { x, z };
}

function makeCellKinds(rack: RackId): CellKind[][] {
  const grid: CellKind[][] = Array.from({ length: GRID_ROWS }, () =>
    Array.from({ length: GRID_COLS }, () => "open" as CellKind),
  );
  if (rack === "bottom") {
    // Silverware basket locked to bottom-rack columns 11..12, rows 1..10
    for (let z = 1; z <= 10; z++) {
      grid[z][11] = "basket";
      grid[z][12] = "basket";
    }
    // Proper grid of plate-tine slots across all non-basket columns (cols 0..10, rows 1..10)
    for (let z = 1; z <= 10; z++) {
      for (let x = 0; x <= 10; x++) grid[z][x] = "tineSlot";
    }
  } else {
    // Top rack center lane between the two parallel center prong lines (col 6, rows 1..10)
    for (let z = 1; z <= 10; z++) {
      grid[z][6] = "tineSlot";
    }
  }
  return grid;
}

/**
 * Traditional dishwasher prong layout (data model remains open to per-level folded/adjustable banks):
 * - Top rack (13 cols × 4 cm = 52 cm): 4 single front-to-back lines (axis: "x", rows 1..10):
 *   • x = 1  ("top-left-line"):         border col 1|2, 8 cm (~3.15 in) from left edge
 *   • x = 5  ("top-center-left-line"):  border col 5|6, 2 cm left of rack center
 *   • x = 6  ("top-center-right-line"): border col 6|7, 2 cm right of rack center
 *   • x = 10 ("top-right-line"):        border col 10|11, 8 cm (~3.15 in) from right edge
 * - Bottom rack: full grid of z-border prongs across every non-basket column (cols 0..10, rows 1..10),
 *   organized into 4 foldable quadrant banks (leaving cols 11..12, rows 1..10 for the silverware basket).
 */
function makeAllProngEdges(rack: RackId): ProngEdge[] {
  const edges: ProngEdge[] = [];
  if (rack === "bottom") {
    // Back-left tine bank (cols 0..5, rows 1..4)
    for (const z of [1, 2, 3, 4]) {
      for (const x of [0, 1, 2, 3, 4, 5]) {
        edges.push({ rack, x, z, axis: "z", heightCm: PRONG_HEIGHT_CM, bankId: "bottom-back-left" });
      }
    }
    // Front-left tine bank (cols 0..5, rows 6..10)
    for (const z of [6, 7, 8, 9, 10]) {
      for (const x of [0, 1, 2, 3, 4, 5]) {
        edges.push({ rack, x, z, axis: "z", heightCm: PRONG_HEIGHT_CM, bankId: "bottom-front-left" });
      }
    }
    // Back-right tine bank (cols 6..10, rows 1..4 — foldable per level, folded in Level 1 for saucepan bay)
    for (const z of [1, 2, 3, 4]) {
      for (const x of [6, 7, 8, 9, 10]) {
        edges.push({ rack, x, z, axis: "z", heightCm: PRONG_HEIGHT_CM, bankId: "bottom-back-right" });
      }
    }
    // Front-right tine bank (cols 6..10, rows 6..10)
    for (const z of [6, 7, 8, 9, 10]) {
      for (const x of [6, 7, 8, 9, 10]) {
        edges.push({ rack, x, z, axis: "z", heightCm: PRONG_HEIGHT_CM, bankId: "bottom-front-right" });
      }
    }
  } else {
    const topLines: ReadonlyArray<{ x: number; bankId: string }> = [
      { x: 1, bankId: "top-left-line" },
      { x: 5, bankId: "top-center-left-line" },
      { x: 6, bankId: "top-center-right-line" },
      { x: 10, bankId: "top-right-line" },
    ];
    for (const line of topLines) {
      for (let z = 1; z <= 10; z++) {
        edges.push({ rack, x: line.x, z, axis: "x", heightCm: PRONG_HEIGHT_CM, bankId: line.bankId });
      }
    }
  }
  return edges;
}

/** Build the two RackGridSpecs for a level, omitting any folded prong banks fixed in the level data. */
export function buildRacksForLevel(foldedProngBanks: readonly string[] = []): Record<RackId, RackGridSpec> {
  const folded = new Set(foldedProngBanks);
  const filterProngs = (rack: RackId) =>
    makeAllProngEdges(rack).filter((e) => !e.bankId || !folded.has(e.bankId));

  return {
    bottom: {
      id: "bottom",
      label: "Bottom rack",
      cols: GRID_COLS,
      rows: GRID_ROWS,
      unitCm: UNIT_CM,
      floorYCm: BOTTOM_FLOOR_Y,
      ceilingCm: BOTTOM_CEILING_CM,
      sprayWand: {
        centerX: GRID_COLS / 2,
        centerZ: GRID_ROWS / 2,
        radiusCells: 22.5 / UNIT_CM, // 5.625 cells
        maxHeightCm: BOTTOM_SPRAY_MAX_CM,
      },
      cellKinds: makeCellKinds("bottom"),
      prongEdges: filterProngs("bottom"),
    },
    top: {
      id: "top",
      label: "Top rack",
      cols: GRID_COLS,
      rows: GRID_ROWS,
      unitCm: UNIT_CM,
      floorYCm: TOP_FLOOR_Y,
      ceilingCm: TOP_CEILING_CM,
      cellKinds: makeCellKinds("top"),
      prongEdges: filterProngs("top"),
    },
  };
}

/** Fast lookup key for a ProngEdge. */
export function prongEdgeKey(axis: "x" | "z", x: number, z: number): string {
  return `${axis}:${x},${z}`;
}

/** Build a Set of active prong-edge keys for O(1) clipping checks. */
export function activeProngMap(rack: RackGridSpec): Map<string, number> {
  const m = new Map<string, number>();
  for (const e of rack.prongEdges) {
    m.set(prongEdgeKey(e.axis, e.x, e.z), e.heightCm);
  }
  return m;
}
