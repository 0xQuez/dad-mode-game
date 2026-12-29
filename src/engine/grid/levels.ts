import type { DishItem, LevelGridConfig } from "./types.ts";

const dish = (
  id: string,
  archetype: DishItem["archetype"],
  variantId: string,
  label: string,
): DishItem => ({ id, archetype, variantId, label });

/**
 * Grid-engine levels (Levels 1–5 active and verified with exact A* optimality proofs).
 */
export const GRID_LEVELS: readonly LevelGridConfig[] = [
  {
    id: "sunday-basics",
    index: 1,
    name: "Sunday Basics",
    blurb: "A saucepan, a bowl, three cobalt small plates, and a spatula. Pack them tight!",
    teaches: "Nest the bowl under the saucepan, group the 3 cobalt plates together, and tuck the spatula into a crevice beside the plates.",
    foldedProngBanks: [],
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
    blurb: "A saucepan, cast-iron skillet, bowl, two tall glasses, a mug, and a spatula.",
    teaches: "Stand the skillet on edge to save units, watch spray-arm clearance, and use the folded prong bank on the bottom rack.",
    foldedProngBanks: ["bottom-back-right"],
    items: [
      dish("pot", "saucepan", "steel", "Saucepan"),
      dish("pan", "skillet", "cast-iron", "Skillet"),
      dish("bowl", "bowl", "cream", "Bowl"),
      dish("g1", "tallGlass", "clear", "Tall Glass"),
      dish("g2", "tallGlass", "clear", "Tall Glass"),
      dish("mug", "mug", "mustard", "Mug"),
      dish("spat", "utensil", "mustard", "Mustard Spatula"),
    ],
  },
  {
    id: "dinner-party",
    index: 3,
    name: "Dinner Party",
    blurb: "Three dinner plates on the bottom rack, three small plates, mugs, bowl, and saucepan.",
    teaches: "Dinner plates are bottom-rack only; line up matching sets of 3+ plates on both racks and nest the bowl.",
    foldedProngBanks: [],
    items: [
      dish("pot", "saucepan", "steel", "Saucepan"),
      dish("bowl", "bowl", "cream", "Bowl"),
      dish("d1", "dinnerPlate", "cobalt", "Dinner Plate"),
      dish("d2", "dinnerPlate", "cobalt", "Dinner Plate"),
      dish("d3", "dinnerPlate", "cobalt", "Dinner Plate"),
      dish("s1", "smallPlate", "cobalt", "Small Plate"),
      dish("s2", "smallPlate", "cobalt", "Small Plate"),
      dish("s3", "smallPlate", "cobalt", "Small Plate"),
      dish("m1", "mug", "mustard", "Mug"),
      dish("m2", "mug", "mustard", "Mug"),
    ],
  },
  {
    id: "baking-sheet-trap",
    index: 4,
    name: "Baking Sheet Trap",
    blurb: "Stand the sheet on edge so it doesn't swallow the bottom rack, then nest ramekins and bowls.",
    teaches: "An upright baking sheet uses 9 units instead of 45; nest ramekins inside the tall glass or saucepan and tuck the spatula under the saucepan.",
    foldedProngBanks: ["bottom-back-right"],
    items: [
      dish("sheet", "bakingSheet", "steel", "Baking Sheet"),
      dish("pot", "saucepan", "steel", "Saucepan"),
      dish("bowl", "bowl", "cream", "Bowl"),
      dish("g1", "tallGlass", "clear", "Tall Glass"),
      dish("r1", "ramekin", "cream", "Ramekin"),
      dish("r2", "ramekin", "cream", "Ramekin"),
      dish("spat", "utensil", "mustard", "Mustard Spatula"),
    ],
  },
  {
    id: "thanksgiving-boss",
    index: 5,
    name: "Thanksgiving Boss Load",
    blurb: "The whole holiday load: pots, skillet, baking sheet, dinner & small plates, glassware, ramekin, spatula, and silverware.",
    teaches: "Combine every technique across both racks: on-edge cookware, hollow nesting, matching sets, tucking the spatula under a mug, and basket silverware.",
    foldedProngBanks: ["bottom-back-right"],
    items: [
      dish("pot", "saucepan", "steel", "Saucepan"),
      dish("pan", "skillet", "cast-iron", "Skillet"),
      dish("sheet", "bakingSheet", "steel", "Baking Sheet"),
      dish("bowl", "bowl", "cream", "Bowl"),
      dish("d1", "dinnerPlate", "cobalt", "Dinner Plate"),
      dish("d2", "dinnerPlate", "cobalt", "Dinner Plate"),
      dish("d3", "dinnerPlate", "cobalt", "Dinner Plate"),
      dish("s1", "smallPlate", "cobalt", "Small Plate"),
      dish("m1", "mug", "mustard", "Mug"),
      dish("g1", "tallGlass", "clear", "Tall Glass"),
      dish("r1", "ramekin", "cream", "Ramekin"),
      dish("spat", "utensil", "mustard", "Mustard Spatula"),
      dish("f1", "silverware", "steel", "Silverware"),
      dish("f2", "silverware", "steel", "Silverware"),
    ],
  },
];

export function getGridLevel(id: string): LevelGridConfig | undefined {
  return GRID_LEVELS.find((l) => l.id === id);
}
