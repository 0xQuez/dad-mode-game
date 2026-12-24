import type { DishItem, LevelGridConfig } from "./types.ts";

const dish = (
  id: string,
  archetype: DishItem["archetype"],
  variantId: string,
  label: string,
): DishItem => ({ id, archetype, variantId, label });

/**
 * Grid-engine levels.
 * Level 1 (Sunday Basics) is active and verified with an exact optimality proof (A* = 39 units).
 * Levels 2–5 are marked comingSoon per the phased rollout plan.
 */
export const GRID_LEVELS: readonly LevelGridConfig[] = [
  {
    id: "sunday-basics",
    index: 1,
    name: "Sunday Basics",
    blurb: "A saucepan, a bowl, three cobalt small plates, and a spatula. Pack them tight!",
    teaches: "Nest the bowl under the saucepan, group the 3 cobalt plates together, and tuck the spatula into a 1-unit crevice.",
    foldedProngBanks: ["bottom-back-right"],
    items: [
      dish("pot", "saucepan", "steel", "Saucepan"),
      dish("bowl", "bowl", "cream", "Bowl"),
      dish("s1", "smallPlate", "cobalt", "Cobalt Small Plate"),
      dish("s2", "smallPlate", "cobalt", "Cobalt Small Plate"),
      dish("s3", "smallPlate", "cobalt", "Cobalt Small Plate"),
      dish("spat", "utensil", "mustard", "Mustard Spatula"),
    ],
  },
  {
    id: "clearance-check",
    index: 2,
    name: "Clearance Check",
    blurb: "A saucepan, skillet, bowl, two tall glasses and a mug.",
    teaches: "Stand the skillet on edge to save units and mind spray-arm clearance.",
    comingSoon: true,
    foldedProngBanks: ["bottom-back-right"],
    items: [
      dish("pot", "saucepan", "steel", "Saucepan"),
      dish("pan", "skillet", "cast-iron", "Skillet"),
      dish("bowl", "bowl", "cream", "Bowl"),
      dish("g1", "tallGlass", "clear", "Tall Glass"),
      dish("g2", "tallGlass", "clear", "Tall Glass"),
      dish("mug", "mug", "mustard", "Mug"),
    ],
  },
  {
    id: "dinner-party",
    index: 3,
    name: "Dinner Party",
    blurb: "Dinner plates on the bottom rack, small plates and mugs up top.",
    teaches: "Dinner plates belong on the bottom rack; keep matching sets grouped.",
    comingSoon: true,
    foldedProngBanks: [],
    items: [
      dish("pot", "saucepan", "steel", "Saucepan"),
      dish("bowl", "bowl", "cream", "Bowl"),
      dish("d1", "dinnerPlate", "cobalt", "Dinner Plate"),
      dish("d2", "dinnerPlate", "cobalt", "Dinner Plate"),
      dish("s1", "smallPlate", "cobalt", "Small Plate"),
      dish("s2", "smallPlate", "cobalt", "Small Plate"),
      dish("m1", "mug", "mustard", "Mug"),
      dish("m2", "mug", "mustard", "Mug"),
    ],
  },
  {
    id: "baking-sheet-trap",
    index: 4,
    name: "Baking Sheet Trap",
    blurb: "Stand the sheet on edge so it doesn't swallow the bottom rack.",
    teaches: "On-edge baking sheet + hollow nesting beats flat stacking.",
    comingSoon: true,
    foldedProngBanks: ["bottom-back-right"],
    items: [
      dish("sheet", "bakingSheet", "steel", "Baking Sheet"),
      dish("r1", "ramekin", "cream", "Ramekin"),
      dish("r2", "ramekin", "cream", "Ramekin"),
      dish("bowl", "bowl", "cream", "Bowl"),
      dish("pot", "saucepan", "steel", "Saucepan"),
    ],
  },
  {
    id: "thanksgiving-boss",
    index: 5,
    name: "Thanksgiving Boss Load",
    blurb: "The whole holiday load: pots, pans, baking sheet, plates, glasses and silverware.",
    teaches: "Combine every technique: edges, nesting, sets, crevices and upright silverware.",
    comingSoon: true,
    foldedProngBanks: ["bottom-back-right"],
    items: [
      dish("pot", "saucepan", "steel", "Saucepan"),
      dish("pan", "skillet", "cast-iron", "Skillet"),
      dish("sheet", "bakingSheet", "steel", "Baking Sheet"),
      dish("bowl", "bowl", "cream", "Bowl"),
      dish("d1", "dinnerPlate", "cobalt", "Dinner Plate"),
      dish("d2", "dinnerPlate", "cobalt", "Dinner Plate"),
      dish("s1", "smallPlate", "cobalt", "Small Plate"),
      dish("m1", "mug", "mustard", "Mug"),
      dish("g1", "tallGlass", "clear", "Tall Glass"),
      dish("r1", "ramekin", "cream", "Ramekin"),
      dish("f1", "silverware", "steel", "Silverware"),
      dish("f2", "silverware", "steel", "Silverware"),
    ],
  },
];

export function getGridLevel(id: string): LevelGridConfig | undefined {
  return GRID_LEVELS.find((l) => l.id === id);
}
