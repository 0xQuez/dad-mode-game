import type { BasketSpec, ContainerSpec, RackSpec } from "./types";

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
