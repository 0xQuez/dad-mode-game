import type { BasketSpec, ContainerSpec, RackId, RackProng, RackSpec } from "./types";

export const VOXEL_CM = 1.25;

// Dimensions taken from the approved 3D mockup (/workspace/dad-puzzle-game/shot/src.tsx).
const IN_X = 27; // half interior width  -> 54 cm
const IN_Z = 25; // half interior depth  -> 50 cm
const IN_H = 60; // interior height
const BOTTOM_Y = 3.2; // bottom rack floor
const TOP_Y = 36; // top rack floor
const SPRAY_Y = 31.5; // wand plane
const WALL_T = 1.25; // rack wire / wall inset kept clear on each side

const bottomRack: RackSpec = {
  id: "bottom",
  label: "Bottom rack",
  floorY: BOTTOM_Y,
  ceilingY: TOP_Y, // underside of the top rack
  minX: -IN_X + WALL_T,
  maxX: IN_X - WALL_T,
  minZ: -IN_Z + WALL_T,
  maxZ: IN_Z - WALL_T,
  rollsOut: true,
};

const topRack: RackSpec = {
  id: "top",
  label: "Top rack",
  floorY: TOP_Y,
  ceilingY: IN_H,
  minX: -IN_X + 1.5,
  maxX: IN_X - 1.5,
  minZ: -IN_Z + 1.5,
  maxZ: IN_Z - 1.5,
  rollsOut: true,
};

const basket: BasketSpec = {
  id: "silverwareBasket",
  label: "Silverware basket",
  rack: "bottom",
  minX: 17.5,
  maxX: 25.5,
  minZ: -IN_Z + 2,
  maxZ: IN_Z - 2,
  floorY: BOTTOM_Y,
  topY: BOTTOM_Y + 10,
};

/** Exact world-cm centre of grid column gx / gz so every prong aligns to one voxel column. */
const colX = (gx: number) => -IN_X + (gx + 0.5) * VOXEL_CM;
const colZ = (gz: number) => -IN_Z + (gz + 0.5) * VOXEL_CM;

function tineBank(rack: RackId, gxs: readonly number[], gzs: readonly number[], height: number): RackProng[] {
  const out: RackProng[] = [];
  for (const gx of gxs) {
    for (const gz of gzs) {
      out.push({ rack, x: colX(gx), z: colZ(gz), height });
    }
  }
  return out;
}

/**
 * Physical rack prongs shared by the VoxelGrid collision mask and the 3D WireRack renderer.
 *
 * - Bottom rack: open left/back cookware bay for pots, skillets, nested bowls and baking sheets,
 *   plus a front-right plate-tine bank (4-voxel / 5 cm slots between rows so upright plates sit
 *   between prongs while wide bowls/flat dishes cannot rest on top of them) and a front-left
 *   tine pair.
 * - Top rack: left-side plate-tine bank (6 slots at 5 cm pitch for standing plates) and
 *   right-side cup/glass/mug tine rails (10 cm / 12.5 cm lanes so mugs, glasses and ramekins
 *   sit cleanly between prongs).
 */
export const RACK_PRONGS: readonly RackProng[] = [
  // Bottom rack: front-right plate-tine bank (x = 9.875, 14.875; 6.25 cm pitch -> 5 cm clear plate slots)
  ...tineBank("bottom", [29, 33], [23, 28, 33, 38], 5.0),
  // Bottom rack: back-right plate-tine bank (x = 9.875, 14.875; 6.25 cm pitch, leaving back wall clear for baking sheet)
  ...tineBank("bottom", [29, 33], [5, 10, 15], 5.0),
  // Top rack: left plate-tine bank (x = -18.875, -11.375; 6.25 cm pitch -> 5 cm clear plate slots)
  ...tineBank("top", [6, 12], [8, 13, 18, 23, 28, 33], 5.0),
  // Top rack: right cup/mug/glass tine rails (x = 3.625, 16.125; 10 cm pitch)
  ...tineBank("top", [26, 36], [8, 16, 24, 32], 5.0),
];

export const DISHWASHER: ContainerSpec = {
  id: "dishwasher",
  label: "Dishwasher",
  voxelSize: VOXEL_CM,
  interior: { min: [-IN_X, 0, -IN_Z], max: [IN_X, IN_H, IN_Z] },
  racks: { bottom: bottomRack, top: topRack },
  sprayWand: {
    centerX: 0,
    centerZ: 0,
    radius: 22.5,
    // The wand needs the band it sweeps, plus everything above it up to the top rack:
    // a tall handle reaching past the wand plane jams it just the same.
    clearanceY: SPRAY_Y - 2.2,
    topY: TOP_Y,
    wandY: SPRAY_Y,
  },
  basket,
  prongs: RACK_PRONGS,
  zoneRules: [
    // Dinner plates join the top rack: in the approved mockup (scenario 3, "Top-Rack Plates")
    // the 10.6 cm plates earn the zone bonus when moved up.
    { archetypes: ["smallPlate", "dinnerPlate", "mug", "tallGlass", "ramekin"], preferred: "topRack", label: "Plates, mugs, glasses and ramekins belong on the top rack" },
    { archetypes: ["silverware"], preferred: "silverwareBasket", label: "Silverware belongs in the basket" },
    { archetypes: ["saucepan", "skillet", "bakingSheet", "bowl"], preferred: "bottomRack", label: "Bulky pots, pans, dinner plates, baking sheets and bowls belong on the bottom rack" },
  ],
};

export function preferredZone(c: ContainerSpec, archetype: string) {
  return c.zoneRules.find((r) => (r.archetypes as string[]).includes(archetype))?.preferred ?? null;
}
