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
    // Front-right plate-tine slots (cols 6..10, rows 7..10)
    for (let z = 7; z <= 10; z++) {
      for (let x = 6; x <= 10; x++) grid[z][x] = "tineSlot";
    }
  } else {
    // Top rack left plate-tine slots (cols 1..4, rows 2..6)
    for (let z = 2; z <= 6; z++) {
      for (let x = 1; x <= 4; x++) grid[z][x] = "tineSlot";
    }
  }
  return grid;
}

function makeAllProngEdges(rack: RackId): ProngEdge[] {
  const edges: ProngEdge[] = [];
  if (rack === "bottom") {
    // Back-right plate-tine bank (foldable per level, e.g. folded in Level 1)
    for (const z of [1, 2, 3, 4]) {
      for (const x of [6, 7, 8, 9, 10]) {
        edges.push({ rack, x, z, axis: "z", heightCm: PRONG_HEIGHT_CM, bankId: "bottom-back-right" });
      }
    }
    // Front-right plate-tine bank (5-unit wide slots for upright dinner plates)
    for (const z of [6, 7, 8, 9, 10]) {
      for (const x of [6, 7, 8, 9, 10]) {
        edges.push({ rack, x, z, axis: "z", heightCm: PRONG_HEIGHT_CM, bankId: "bottom-front-right" });
      }
    }
  } else {
    // Top rack left plate-tine bank (4-unit wide EW slots at rows 2..6)
    for (const z of [1, 2, 3, 4, 5, 6]) {
      for (const x of [1, 2, 3, 4]) {
        edges.push({ rack, x, z, axis: "z", heightCm: PRONG_HEIGHT_CM, bankId: "top-left-plates" });
      }
    }
    // Top rack center-right vertical rail separating plate/crevice zone (cols 1..5) from cup bay (cols 6..12)
    for (let z = 1; z <= 6; z++) {
      edges.push({ rack, x: 5, z, axis: "x", heightCm: PRONG_HEIGHT_CM, bankId: "top-center-rail" });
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
