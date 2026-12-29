import type { ArchetypeId, CavitySpec, FootprintCell, FootprintDef } from "./types.ts";

function rectCells(
  w: number,
  d: number,
  yMinCm: number,
  yMaxCm: number,
  ox = 0,
  oz = 0,
  isHandle = false,
): FootprintCell[] {
  const out: FootprintCell[] = [];
  for (let dz = 0; dz < d; dz++) {
    for (let dx = 0; dx < w; dx++) {
      out.push({ dx: dx + ox, dz: dz + oz, yMinCm, yMaxCm, ...(isHandle ? { isHandle: true } : {}) });
    }
  }
  return out;
}

/** Rounded 5x5 circle (21 cells: 5x5 minus 4 corners), centered on (0,0) -> dx,dz in [-2..2]. */
function rounded5x5(yMinCm: number, yMaxCm: number): FootprintCell[] {
  const out: FootprintCell[] = [];
  for (let dz = -2; dz <= 2; dz++) {
    for (let dx = -2; dx <= 2; dx++) {
      if (Math.abs(dx) === 2 && Math.abs(dz) === 2) continue;
      out.push({ dx, dz, yMinCm, yMaxCm });
    }
  }
  return out;
}

/** Rounded 6x6 circle (24 cells: 6x6 minus 3-cell corners), dx,dz in [-3..2]. */
function rounded6x6(yMinCm: number, yMaxCm: number): FootprintCell[] {
  const out: FootprintCell[] = [];
  for (let dz = -3; dz <= 2; dz++) {
    for (let dx = -3; dx <= 2; dx++) {
      const cx = dx + 0.5;
      const cz = dz + 0.5;
      if (cx * cx + cz * cz > 8.5) continue;
      out.push({ dx, dz, yMinCm, yMaxCm });
    }
  }
  return out;
}

/** 5-cell '+' cross centered on (0,0). */
function plus5(yMinCm: number, yMaxCm: number): FootprintCell[] {
  return [
    { dx: 0, dz: 0, yMinCm, yMaxCm },
    { dx: -1, dz: 0, yMinCm, yMaxCm },
    { dx: 1, dz: 0, yMinCm, yMaxCm },
    { dx: 0, dz: -1, yMinCm, yMaxCm },
    { dx: 0, dz: 1, yMinCm, yMaxCm },
  ];
}

const SAUCEPAN_CAVITY: CavitySpec = {
  kind: "hollow",
  cells: [
    { dx: -1, dz: -1 }, { dx: 0, dz: -1 }, { dx: 1, dz: -1 },
    { dx: -1, dz: 0 },  { dx: 0, dz: 0 },  { dx: 1, dz: 0 },
    { dx: -1, dz: 1 },  { dx: 0, dz: 1 },  { dx: 1, dz: 1 },
  ],
  clearHeightCm: 8.2,
  seatYCm: 0,
  maxGuests: 2,
};

function makeSaucepan(dir: "S" | "N" | "E" | "W", label: string): FootprintDef {
  const body = rounded5x5(0, 9.5);
  // Handle sits elevated (yMin 6.5 cm) so it clears 5.2 cm prongs when threading
  const handle: FootprintCell[] =
    dir === "S" ? rectCells(1, 3, 6.5, 9.0, 0, 3, true) :
    dir === "N" ? rectCells(1, 3, 6.5, 9.0, 0, -5, true) :
    dir === "E" ? rectCells(3, 1, 6.5, 9.0, 3, 0, true) :
                  rectCells(3, 1, 6.5, 9.0, -5, 0, true);
  return {
    archetype: "saucepan",
    orientationId: `upsideDown_${dir}`,
    label,
    cells: [...body, ...handle],
    cavity: SAUCEPAN_CAVITY,
    allowedRacks: ["bottom"],
    prongMode: "hollow",
    hollowInnerHeightCm: 8.2,
    allowsUtensilTuck: true,
    volumeCm3: 3200,
  };
}

function makeSkilletFlat(dir: "S" | "N" | "E" | "W", label: string): FootprintDef {
  const body = rounded6x6(0, 4.5);
  const handle: FootprintCell[] =
    dir === "S" ? rectCells(1, 4, 2.5, 4.5, 0, 3, true) :
    dir === "N" ? rectCells(1, 4, 2.5, 4.5, 0, -7, true) :
    dir === "E" ? rectCells(4, 1, 2.5, 4.5, 3, 0, true) :
                  rectCells(4, 1, 2.5, 4.5, -7, 0, true);
  return {
    archetype: "skillet",
    orientationId: `upsideDown_${dir}`,
    label,
    cells: [...body, ...handle],
    allowedRacks: ["bottom"],
    prongMode: "restOnTips",
    volumeCm3: 2200,
  };
}

function makeMug(dir: "E" | "W" | "S" | "N", label: string): FootprintDef {
  const body = rectCells(2, 2, 0, 9.0);
  const handle: FootprintCell =
    dir === "E" ? { dx: 2, dz: 0, yMinCm: 2.0, yMaxCm: 7.5, isHandle: true } :
    dir === "W" ? { dx: -1, dz: 0, yMinCm: 2.0, yMaxCm: 7.5, isHandle: true } :
    dir === "S" ? { dx: 0, dz: 2, yMinCm: 2.0, yMaxCm: 7.5, isHandle: true } :
                  { dx: 0, dz: -1, yMinCm: 2.0, yMaxCm: 7.5, isHandle: true };
  return {
    archetype: "mug",
    orientationId: `upsideDown_${dir}`,
    label,
    cells: [...body, handle],
    cavity: {
      kind: "topPerch",
      cells: [{ dx: 0, dz: 0 }, { dx: 1, dz: 0 }, { dx: 0, dz: 1 }, { dx: 1, dz: 1 }],
      clearHeightCm: 8.0,
      seatYCm: 9.0,
      maxGuests: 1,
      allowedGuests: ["ramekin"],
    },
    allowedRacks: ["top", "bottom"],
    prongMode: "hollow",
    hollowInnerHeightCm: 8.5,
    allowsUtensilTuck: true,
    volumeCm3: 480,
  };
}

/**
 * Canonical footprint catalog per archetype.
 * Resolved rules enforced here:
 *  - Dinner plates: bottom rack ONLY, upright ONLY (no flat stacking).
 *  - Small plates: upright ONLY in prong slots (no flat stacking).
 *  - Deep saucepans: upsideDown ONLY (never sideways).
 *  - Only thin skillets and baking sheets may stand sideways / on-edge.
 */
export const FOOTPRINTS: Record<ArchetypeId, readonly FootprintDef[]> = {
  saucepan: [
    makeSaucepan("S", "Upside down · Handle front"),
    makeSaucepan("E", "Upside down · Handle right"),
    makeSaucepan("N", "Upside down · Handle back"),
    makeSaucepan("W", "Upside down · Handle left"),
  ],
  skillet: [
    makeSkilletFlat("S", "Upside down · Handle front"),
    makeSkilletFlat("E", "Upside down · Handle right"),
    makeSkilletFlat("N", "Upside down · Handle back"),
    makeSkilletFlat("W", "Upside down · Handle left"),
    {
      archetype: "skillet",
      orientationId: "sideLeft",
      label: "On side · Left wall",
      cells: [...rectCells(2, 6, 0, 25.0), ...rectCells(1, 4, 10.0, 14.0, 0, 6, true)],
      allowedRacks: ["bottom"],
      prongMode: "slot",
      volumeCm3: 2200,
    },
    {
      archetype: "skillet",
      orientationId: "sideRight",
      label: "On side · Right wall",
      cells: [...rectCells(2, 6, 0, 25.0), ...rectCells(1, 4, 10.0, 14.0, 1, 6, true)],
      allowedRacks: ["bottom"],
      prongMode: "slot",
      volumeCm3: 2200,
    },
  ],
  bowl: [
    {
      archetype: "bowl",
      orientationId: "upsideDown",
      label: "Upside down",
      cells: plus5(0, 5.2),
      cavity: {
        kind: "hollow",
        cells: [{ dx: 0, dz: 0 }],
        clearHeightCm: 4.2,
        seatYCm: 0,
        maxGuests: 1,
      },
      allowedRacks: ["top", "bottom"],
      prongMode: "hollow",
      hollowInnerHeightCm: 4.2,
      allowsUtensilTuck: true,
      volumeCm3: 750,
    },
  ],
  smallPlate: [
    {
      archetype: "smallPlate",
      orientationId: "upright_EW",
      label: "Upright · Facing front",
      cells: rectCells(5, 1, 0, 18.8),
      allowedRacks: ["top", "bottom"],
      slotsBetweenProngs: true,
      prongMode: "slot",
      volumeCm3: 320,
    },
    {
      archetype: "smallPlate",
      orientationId: "upright_NS",
      label: "Upright · Sideways",
      cells: rectCells(1, 5, 0, 18.8),
      allowedRacks: ["top", "bottom"],
      slotsBetweenProngs: true,
      prongMode: "slot",
      volumeCm3: 320,
    },
  ],
  dinnerPlate: [
    {
      archetype: "dinnerPlate",
      orientationId: "upright_EW",
      label: "Upright · Facing front",
      cells: rectCells(5, 1, 0, 21.2),
      allowedRacks: ["bottom"],
      slotsBetweenProngs: true,
      prongMode: "slot",
      volumeCm3: 620,
    },
    {
      archetype: "dinnerPlate",
      orientationId: "upright_NS",
      label: "Upright · Sideways",
      cells: rectCells(1, 5, 0, 21.2),
      allowedRacks: ["bottom"],
      slotsBetweenProngs: true,
      prongMode: "slot",
      volumeCm3: 620,
    },
  ],
  mug: [
    makeMug("E", "Upside down · Handle right"),
    makeMug("S", "Upside down · Handle front"),
    makeMug("W", "Upside down · Handle left"),
    makeMug("N", "Upside down · Handle back"),
  ],
  tallGlass: [
    {
      archetype: "tallGlass",
      orientationId: "upsideDown",
      label: "Upside down",
      cells: rectCells(2, 2, 0, 14.0),
      cavity: {
        kind: "hollow",
        cells: [{ dx: 0, dz: 0 }, { dx: 1, dz: 0 }, { dx: 0, dz: 1 }, { dx: 1, dz: 1 }],
        clearHeightCm: 12.5,
        seatYCm: 0,
        maxGuests: 1,
        allowedGuests: ["ramekin"],
      },
      allowedRacks: ["top", "bottom"],
      prongMode: "hollow",
      hollowInnerHeightCm: 12.5,
      allowsUtensilTuck: true,
      volumeCm3: 520,
    },
  ],
  bakingSheet: [
    {
      archetype: "bakingSheet",
      orientationId: "upright_EW",
      label: "Standing on edge · Back wall",
      cells: rectCells(9, 1, 0, 22.0),
      allowedRacks: ["bottom"],
      slotsBetweenProngs: true,
      prongMode: "slot",
      volumeCm3: 1100,
    },
    {
      archetype: "bakingSheet",
      orientationId: "upright_NS",
      label: "Standing on edge · Side wall",
      cells: rectCells(1, 9, 0, 22.0),
      allowedRacks: ["bottom"],
      slotsBetweenProngs: true,
      prongMode: "slot",
      volumeCm3: 1100,
    },
    {
      archetype: "bakingSheet",
      orientationId: "flat_EW",
      label: "Lying flat",
      cells: rectCells(9, 5, 0, 2.5),
      allowedRacks: ["bottom"],
      prongMode: "restOnTips",
      volumeCm3: 1100,
    },
  ],
  ramekin: [
    {
      archetype: "ramekin",
      orientationId: "upsideDown",
      label: "Upside down",
      cells: rectCells(2, 2, 0, 4.5),
      allowedRacks: ["top", "bottom"],
      prongMode: "hollow",
      hollowInnerHeightCm: 4.0,
      allowsUtensilTuck: true,
      volumeCm3: 180,
    },
  ],
  silverware: [
    {
      archetype: "silverware",
      orientationId: "uprightBasket",
      label: "Upright in basket",
      cells: rectCells(1, 1, 0, 16.0),
      allowedRacks: ["bottom"],
      requiresBasket: true,
      volumeCm3: 90,
    },
  ],
  utensil: [
    {
      archetype: "utensil",
      prongMode: "slot",
      flatStackable: true,
      orientationId: "flatCrevice_NS",
      label: "Flat · Front-back",
      cells: rectCells(1, 3, 0, 1.5),
      allowedRacks: ["top", "bottom"],
      volumeCm3: 110,
    },
    {
      archetype: "utensil",
      prongMode: "slot",
      flatStackable: true,
      orientationId: "flatCrevice_EW",
      label: "Flat · Across",
      cells: rectCells(3, 1, 0, 1.5),
      allowedRacks: ["top", "bottom"],
      volumeCm3: 110,
    },
  ],
};

export function getFootprint(archetype: ArchetypeId, orientationId: string): FootprintDef {
  const list = FOOTPRINTS[archetype];
  const found = list.find((f) => f.orientationId === orientationId);
  if (!found) {
    throw new Error(`Unknown orientation "${orientationId}" for archetype "${archetype}"`);
  }
  return found;
}

export function defaultOrientationId(archetype: ArchetypeId): string {
  return FOOTPRINTS[archetype][0].orientationId;
}

export function maxHeightCm(fp: FootprintDef): number {
  let max = 0;
  for (const c of fp.cells) if (c.yMaxCm > max) max = c.yMaxCm;
  return max;
}
