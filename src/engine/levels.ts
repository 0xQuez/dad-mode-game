import type { ItemArchetype, LevelSpec, PlacementRequest, RackId } from "./types";

const p = (
  itemId: string,
  orientation: string,
  x: number,
  z: number,
  rack: RackId = "bottom",
): PlacementRequest => ({ itemId, orientation, rack, x, z });

const items = (...list: [string, ItemArchetype][]) => list.map(([id, archetype]) => ({ id, archetype }));

/**
 * Five progressive V1 dishwasher levels. Each carries two verified reference
 * solutions (checked by the test suite): a sloppy but passing load, and a
 * higher-scoring elegant load.
 * Coordinates are world cm of the item anchor: x right, z toward the door.
 */
export const LEVELS: LevelSpec[] = [
  {
    id: "sunday-basics",
    index: 1,
    name: "Sunday Basics",
    blurb: "A saucepan, a bowl and two small plates. Everything fits easily; fitting it well is the puzzle.",
    teaches: "Orientation and hollow nesting: an upside-down saucepan can hold the bowl.",
    items: items(["pot", "saucepan"], ["bowl", "bowl"], ["s1", "smallPlate"], ["s2", "smallPlate"]),
    solutions: {
      passable: {
        label: "Flat pot, everything on the bottom rack",
        placements: [
          p("pot", "upsideDown", -8, -6),
          p("bowl", "upsideDown", 10, -12),
          p("s1", "upright", 6, 12),
          p("s2", "upright", 6, 16),
        ],
      },
      dadApproved: {
        label: "Bowl nested under the pot, plates on the top rack",
        placements: [
          p("pot", "upsideDown", -6, -2),
          p("bowl", "upsideDown", -6, -2),
          p("s1", "upright", -3, -4, "top"),
          p("s2", "upright", -3, 0, "top"),
        ],
      },
    },
  },
  {
    id: "clearance-check",
    index: 2,
    name: "Clearance Check",
    blurb: "A saucepan, a skillet, a bowl, two tall glasses and a mug. Mind which way up the pot goes.",
    teaches: "Spray-wand clearance: a mouth-up saucepan's raised handle jams the wand. Tall glasses belong on top.",
    items: items(["pot", "saucepan"], ["pan", "skillet"], ["bowl", "bowl"], ["g1", "tallGlass"], ["g2", "tallGlass"], ["mug", "mug"]),
    solutions: {
      passable: {
        label: "Pot upside down, but the skillet lies flat and glasses stay on the bottom",
        placements: [
          p("pot", "upsideDown", -6, -4),
          p("pan", "upsideDown", -6, -9),
          p("bowl", "upsideDown", 10, 12),
          p("g1", "upright", -16, 12),
          p("g2", "upright", 10, -16),
          p("mug", "upright", 10, 0),
        ],
      },
      dadApproved: {
        label: "Skillet tipped against the left wall, bowl nested in the pot, glasses and mug on top",
        placements: [
          p("pan", "sideLeft", -20, -8),
          p("bowl", "upsideDown", 2, -4),
          p("pot", "upsideDown", 2, -4),
          p("g1", "upsideDown", -10, -6, "top"),
          p("g2", "upsideDown", -2, -6, "top"),
          p("mug", "upsideDown", 6, -6, "top"),
        ],
      },
    },
  },
  {
    id: "dinner-party",
    index: 3,
    name: "Dinner Party",
    blurb: "Dinner plates, small plates and mugs pile up next to the saucepan and bowl.",
    teaches: "Zone choice: plates and mugs are legal on the bottom rack but belong on the top rack.",
    items: items(
      ["pot", "saucepan"],
      ["bowl", "bowl"],
      ["d1", "dinnerPlate"],
      ["d2", "dinnerPlate"],
      ["s1", "smallPlate"],
      ["s2", "smallPlate"],
      ["m1", "mug"],
      ["m2", "mug"],
    ),
    solutions: {
      passable: {
        label: "Everything spread across the bottom rack",
        placements: [
          p("pot", "upsideDown", -10, -8),
          p("bowl", "upsideDown", 10, -14),
          p("d1", "upright", 10, 4),
          p("d2", "upright", 10, 8),
          p("s1", "upright", -14, 14),
          p("s2", "upright", -14, 18),
          p("m1", "upright", 0, 16),
          p("m2", "upright", 8, 17),
        ],
      },
      dadApproved: {
        label: "Pot dropped over the bowl, plates and mugs upstairs",
        placements: [
          p("bowl", "upsideDown", -6, -2),
          p("pot", "upsideDown", -6, -2),
          p("d1", "upright", -12, -2, "top"),
          p("d2", "upright", -12, 2, "top"),
          p("s1", "upright", 6, -10, "top"),
          p("s2", "upright", 6, -6, "top"),
          p("m1", "upsideDown", 8, 4, "top"),
          p("m2", "upsideDown", 8, 13, "top"),
        ],
      },
    },
  },
  {
    id: "baking-sheet-trap",
    index: 4,
    name: "Baking Sheet Trap",
    blurb: "A baking sheet swallows the bottom rack if you lay it flat, and ramekins on top of it save nothing.",
    teaches: "Smart nesting vs. pointless stacking: stand the sheet on edge; nest the bowl in the pot.",
    items: items(["sheet", "bakingSheet"], ["r1", "ramekin"], ["r2", "ramekin"], ["bowl", "bowl"], ["pot", "saucepan"]),
    solutions: {
      passable: {
        label: "Sheet flat, ramekins resting on it",
        placements: [
          p("sheet", "flat", -4, 0),
          p("r1", "upright", -4, 0),
          p("r2", "upright", 12, -14),
          p("pot", "upsideDown", -8, -8),
          p("bowl", "upsideDown", 0, 16),
        ],
      },
      dadApproved: {
        label: "Sheet stood on edge at the back, bowl nested in the pot, ramekins on top",
        placements: [
          p("sheet", "upright", -2, -21),
          p("bowl", "upsideDown", -6, -4),
          p("pot", "upsideDown", -6, -4),
          p("r1", "upsideDown", -10, 0, "top"),
          p("r2", "upsideDown", 0, 0, "top"),
        ],
      },
    },
  },
  {
    id: "thanksgiving-boss",
    index: 5,
    name: "Thanksgiving Boss Load",
    blurb: "The whole holiday load: pots, pans, the baking sheet, plates, glasses and silverware.",
    teaches: "Everything at once: edges, walls, nesting, zones and the silverware basket.",
    items: items(
      ["pot", "saucepan"],
      ["pan", "skillet"],
      ["sheet", "bakingSheet"],
      ["bowl", "bowl"],
      ["d1", "dinnerPlate"],
      ["d2", "dinnerPlate"],
      ["s1", "smallPlate"],
      ["m1", "mug"],
      ["g1", "tallGlass"],
      ["r1", "ramekin"],
      ["f1", "silverware"],
      ["f2", "silverware"],
    ),
    solutions: {
      passable: {
        label: "Sheet flat, everything crammed on the bottom rack",
        placements: [
          p("sheet", "flat", -5, -10),
          p("pot", "upsideDown", -8, -3),
          p("bowl", "upsideDown", -18, 12),
          p("f1", "flat", 21.5, -8),
          p("f2", "flat", 21.5, 10),
          p("d1", "uprightSide", 12, 8),
          p("d2", "uprightSide", 15, 8),
          p("s1", "flat", -18, 2),
          p("m1", "upright", 10, -16),
          p("g1", "upright", 2, 17),
          p("r1", "upright", -18, -18),
          p("pan", "upsideDown", 8, -8),
        ],
      },
      dadApproved: {
        label: "Sheet on edge, bowl nested in the pot, skillet on its side, small items up top, silverware in the basket",
        placements: [
          p("sheet", "upright", -2, -21),
          p("bowl", "upsideDown", -8, -4),
          p("pot", "upsideDown", -8, -4),
          p("pan", "sideBack", 6, 13),
          p("f1", "flat", 21.5, -8),
          p("f2", "flat", 21.5, 10),
          p("d1", "upright", -12, -2, "top"),
          p("d2", "upright", -12, 2, "top"),
          p("s1", "upright", 4, -10, "top"),
          p("m1", "upsideDown", 6, 4, "top"),
          p("g1", "upsideDown", 12, 12, "top"),
          p("r1", "upsideDown", -2, 12, "top"),
        ],
      },
    },
  },
];

export function getLevel(id: string): LevelSpec | undefined {
  return LEVELS.find((l) => l.id === id);
}
