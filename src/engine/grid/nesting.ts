import type { DishItem, FootprintDef, GridPlacement, RackGridSpec } from "./types.ts";
import { getFootprint, maxHeightCm } from "./footprints.ts";

export interface NestCandidate {
  readonly hostItemId: string;
  readonly seatYCm: number;
}

/**
 * Checks whether a guest dish placed at (gx, gz) with footprint guestFp can legally
 * nest inside/onto a placed host dish (hollow cavity or topPerch — never flat stacking).
 */
export function canNestInHost(
  guestItem: DishItem,
  guestFp: FootprintDef,
  gx: number,
  gz: number,
  hostPlacement: GridPlacement,
  _hostItem: DishItem,
  hostFp: FootprintDef,
  rack: RackGridSpec,
  existingPlacements: readonly GridPlacement[],
  itemMap: ReadonlyMap<string, DishItem>,
): NestCandidate | null {
  if (guestItem.id === hostPlacement.itemId) return null;
  if (hostPlacement.rack !== rack.id) return null;
  const cav = hostFp.cavity;
  if (!cav) return null;

  // Enforce allowed guest filter if specified
  if (cav.allowedGuests && !cav.allowedGuests.includes(guestItem.archetype)) {
    return null;
  }

  // Prevent cycles (a host cannot be nested inside the guest)
  if (hostPlacement.hostItemId === guestItem.id) return null;

  // Guest height must fit inside the cavity's clear height AND under the rack ceiling
  const gH = maxHeightCm(guestFp);
  if (gH > cav.clearHeightCm) return null;
  if (cav.seatYCm + gH > rack.ceilingCm) return null;

  // Every cell of the guest footprint must fall inside the host's cavity cells
  const cavSet = new Set(cav.cells.map((c) => `${hostPlacement.x + c.dx},${hostPlacement.z + c.dz}`));
  for (const gc of guestFp.cells) {
    if (!cavSet.has(`${gx + gc.dx},${gz + gc.dz}`)) {
      return null;
    }
  }

  // Check capacity and non-overlap with sibling guests already inside the same host
  const siblings = existingPlacements.filter(
    (p) => p.hostItemId === hostPlacement.itemId && p.itemId !== guestItem.id,
  );
  if (siblings.length >= cav.maxGuests) return null;

  const guestCells = new Set(guestFp.cells.map((c) => `${gx + c.dx},${gz + c.dz}`));
  for (const sib of siblings) {
    const sibItem = itemMap.get(sib.itemId);
    if (!sibItem) continue;
    const sibFp = getFootprint(sibItem.archetype, sib.orientationId);
    for (const sc of sibFp.cells) {
      if (guestCells.has(`${sib.x + sc.dx},${sib.z + sc.dz}`)) {
        return null;
      }
    }
  }

  return { hostItemId: hostPlacement.itemId, seatYCm: cav.seatYCm };
}

/** Nesting depth of a placement (0 = resting on rack floor, 1 = nested in host, 2 = nested in nested host). */
export function nestingDepth(
  placement: GridPlacement,
  byId: ReadonlyMap<string, GridPlacement>,
): number {
  let depth = 0;
  let cur: GridPlacement | undefined = placement;
  const seen = new Set<string>();
  while (cur?.hostItemId && !seen.has(cur.hostItemId)) {
    seen.add(cur.hostItemId);
    depth++;
    cur = byId.get(cur.hostItemId);
  }
  return depth;
}
