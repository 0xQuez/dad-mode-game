import type {
  DishItem,
  DropValidation,
  FootprintDef,
  GridPlacement,
  RackGridSpec,
} from "./types.ts";
import { activeProngMap, prongEdgeKey } from "./rackGrid.ts";
import { getFootprint } from "./footprints.ts";
import { canNestInHost } from "./nesting.ts";

/** Check whether a cell center lies within the bottom-rack spray-wand disk. */
export function inSprayWandDisk(rack: RackGridSpec, x: number, z: number): boolean {
  const sw = rack.sprayWand;
  if (!sw) return false;
  const dx = x + 0.5 - sw.centerX;
  const dz = z + 0.5 - sw.centerZ;
  return dx * dx + dz * dz <= sw.radiusCells * sw.radiusCells;
}

/**
 * Check if a utensil placed at (x, z) qualifies for the Crevice Bonus:
 * bounded on both opposite long sides (by dishes, active prong rails, or rack/basket walls)
 * with at least one adjacent placed dish.
 */
export function isCrevicePlacement(
  fp: FootprintDef,
  x: number,
  z: number,
  rack: RackGridSpec,
  existing: readonly GridPlacement[],
  itemMap: ReadonlyMap<string, DishItem>,
  selfId: string,
): boolean {
  if (fp.archetype !== "utensil") return false;
  const occupied = new Set<string>();
  for (const p of existing) {
    if (p.itemId === selfId || p.rack !== rack.id) continue;
    const it = itemMap.get(p.itemId);
    if (!it) continue;
    const pfp = getFootprint(it.archetype, p.orientationId);
    for (const c of pfp.cells) occupied.add(`${p.x + c.dx},${p.z + c.dz}`);
  }
  const prongs = activeProngMap(rack);

  // Determine orientation axis (NS = 1x3 vertical, EW = 3x1 horizontal)
  const isNS = fp.orientationId.endsWith("_NS");
  let touchesDishSideA = false;
  let touchesDishSideB = false;
  let boundedSideA = false;
  let boundedSideB = false;

  for (const c of fp.cells) {
    const cx = x + c.dx;
    const cz = z + c.dz;
    if (isNS) {
      // Left side (cx - 1) and right side (cx + 1)
      if (occupied.has(`${cx - 1},${cz}`)) {
        touchesDishSideA = true;
        boundedSideA = true;
      } else if (
        cx === 0 ||
        rack.cellKinds[cz][cx - 1] === "basket" ||
        prongs.has(prongEdgeKey("x", cx - 1, cz))
      ) {
        boundedSideA = true;
      }

      if (occupied.has(`${cx + 1},${cz}`)) {
        touchesDishSideB = true;
        boundedSideB = true;
      } else if (
        cx === rack.cols - 1 ||
        rack.cellKinds[cz][cx + 1] === "basket" ||
        prongs.has(prongEdgeKey("x", cx, cz))
      ) {
        boundedSideB = true;
      }
    } else {
      // Top side (cz - 1) and bottom side (cz + 1)
      if (occupied.has(`${cx},${cz - 1}`)) {
        touchesDishSideA = true;
        boundedSideA = true;
      } else if (
        cz === 0 ||
        rack.cellKinds[cz - 1][cx] === "basket" ||
        prongs.has(prongEdgeKey("z", cx, cz - 1))
      ) {
        boundedSideA = true;
      }

      if (occupied.has(`${cx},${cz + 1}`)) {
        touchesDishSideB = true;
        boundedSideB = true;
      } else if (
        cz === rack.rows - 1 ||
        rack.cellKinds[cz + 1][cx] === "basket" ||
        prongs.has(prongEdgeKey("z", cx, cz))
      ) {
        boundedSideB = true;
      }
    }
  }

  return boundedSideA && boundedSideB && (touchesDishSideA || touchesDishSideB);
}

/**
 * Validate a candidate placement against every hard constraint.
 * Any violation blocks the drop immediately with a user-facing reason pill.
 */
/**
 * Max height (cm) of any active prong edge crossed by two adjacent material cells of a dish
 * (at yMin < prong height). Returns 0 if the dish does not straddle any active prong.
 */
export function coveredProngHeightCm(
  fp: FootprintDef,
  x: number,
  z: number,
  rack: RackGridSpec,
): number {
  const prongs = activeProngMap(rack);
  const cells = fp.cells.map((c) => ({ x: x + c.dx, z: z + c.dz, yMinCm: c.yMinCm }));
  const lookup = new Map(cells.map((c) => [`${c.x},${c.z}`, c]));
  let maxH = 0;
  for (const c of cells) {
    const right = lookup.get(`${c.x + 1},${c.z}`);
    if (right) {
      const h = prongs.get(prongEdgeKey("x", c.x, c.z));
      if (h !== undefined && (c.yMinCm < h || right.yMinCm < h) && h > maxH) maxH = h;
    }
    const down = lookup.get(`${c.x},${c.z + 1}`);
    if (down) {
      const h = prongs.get(prongEdgeKey("z", c.x, c.z));
      if (h !== undefined && (c.yMinCm < h || down.yMinCm < h) && h > maxH) maxH = h;
    }
  }
  return maxH;
}

/**
 * Vertical lift (cm) when a dish rests over active prongs:
 * - "slot": 0 cm (thin upright plates & flat utensils sit in the 4 cm gaps between tines)
 * - "hollow": max(0, prongHeight - innerClearance) (deep saucepan = 0 cm; upside-down bowl over 4 prongs = 1.0 cm)
 * - "restOnTips": prongHeight (flat solid items rest cleanly on top of prong tips)
 */
export function computeProngLiftCm(
  fp: FootprintDef,
  x: number,
  z: number,
  rack: RackGridSpec,
): number {
  const h = coveredProngHeightCm(fp, x, z, rack);
  if (h <= 0) return 0;
  const mode = fp.prongMode ?? (fp.slotsBetweenProngs ? "slot" : undefined);
  if (mode === "slot") return 0;
  if (mode === "hollow") {
    const inner = fp.hollowInnerHeightCm ?? fp.cavity?.clearHeightCm ?? 0;
    return Math.max(0, h - inner);
  }
  if (mode === "restOnTips") return h;
  return 0;
}


/**
 * Compute the physical Y elevation (cm above rack floor) where a dish rests:
 * - If nested in a host cavity, uses the cavity's seatYCm (e.g. 0 inside hollow saucepan).
 * - Otherwise takes the max of prong lift and any overlapping flatStackable dish's top height.
 */
export function computeDishSeatYCm(
  fp: FootprintDef,
  x: number,
  z: number,
  rack: RackGridSpec,
  existing: readonly GridPlacement[],
  itemMap: ReadonlyMap<string, DishItem>,
  itemId?: string,
  hostItemId?: string,
): number {
  if (hostItemId) {
    const hostPl = existing.find((p) => p.itemId === hostItemId);
    if (hostPl) {
      const hostItem = itemMap.get(hostPl.itemId);
      if (hostItem) {
        const hostFp = getFootprint(hostItem.archetype, hostPl.orientationId);
        if (hostFp.cavity) return hostFp.cavity.seatYCm;
      }
    }
    return 0;
  }

  let seatY = computeProngLiftCm(fp, x, z, rack);
  if (fp.flatStackable) return seatY;

  const myCells = new Set(fp.cells.map((c) => `${x + c.dx},${z + c.dz}`));
  for (const p of existing) {
    if (p.rack !== rack.id || p.itemId === itemId || p.hostItemId) continue;
    const otherItem = itemMap.get(p.itemId);
    if (!otherItem) continue;
    const otherFp = getFootprint(otherItem.archetype, p.orientationId);
    if (!otherFp.flatStackable) continue;
    for (const oc of otherFp.cells) {
      if (myCells.has(`${p.x + oc.dx},${p.z + oc.dz}`)) {
        if (oc.yMaxCm > seatY) seatY = oc.yMaxCm;
      }
    }
  }
  return seatY;
}

/** Hollow upside-down dishes may sit over a spatula; plates and solid cookware may not. */
export function canRestOnFlatUtensil(fp: FootprintDef): boolean {
  return Boolean(fp.allowsUtensilTuck);
}

function unstableRestReason(fp: FootprintDef): string {
  if (fp.archetype === "smallPlate" || fp.archetype === "dinnerPlate") {
    return "Plate needs a firm rest";
  }
  return "Needs a firm rest";
}

/**
 * A spatula overlapping a plate or other solid dish is insecure, whichever piece was placed first.
 * Nesting into a hollow cavity is handled separately and is not treated as resting on the utensil.
 */
function unstableUtensilRest(
  fp: FootprintDef,
  overlappingHosts: readonly GridPlacement[],
  itemMap: ReadonlyMap<string, DishItem>,
): DropValidation | null {
  if (fp.flatStackable) {
    for (const other of overlappingHosts) {
      const oItem = itemMap.get(other.itemId);
      if (!oItem) continue;
      const oFp = getFootprint(oItem.archetype, other.orientationId);
      if (oFp.flatStackable) continue;
      if (!canRestOnFlatUtensil(oFp)) {
        return { ok: false, code: "UNSTABLE_REST", reason: unstableRestReason(oFp) };
      }
    }
    return null;
  }

  const overlapsUtensil = overlappingHosts.some((other) => {
    const oItem = itemMap.get(other.itemId);
    if (!oItem) return false;
    return Boolean(getFootprint(oItem.archetype, other.orientationId).flatStackable);
  });
  if (overlapsUtensil && !canRestOnFlatUtensil(fp)) {
    return { ok: false, code: "UNSTABLE_REST", reason: unstableRestReason(fp) };
  }
  return null;
}

export function validatePlacement(
  item: DishItem,
  orientationId: string,
  rack: RackGridSpec,
  x: number,
  z: number,
  existing: readonly GridPlacement[],
  itemMap: ReadonlyMap<string, DishItem>,
): DropValidation {
  const fp = getFootprint(item.archetype, orientationId);

  // 1. Rack eligibility
  if (!fp.allowedRacks.includes(rack.id)) {
    return {
      ok: false,
      code: "WRONG_RACK",
      reason: fp.allowedRacks[0] === "bottom" ? "Bottom rack only" : "Top rack only",
    };
  }

  // 2. Rack bounds & basket rules
  const worldCells: { x: number; z: number; yMinCm: number; yMaxCm: number }[] = [];
  for (const c of fp.cells) {
    const cx = x + c.dx;
    const cz = z + c.dz;
    if (cx < 0 || cx >= rack.cols || cz < 0 || cz >= rack.rows) {
      return { ok: false, code: "OUT_OF_BOUNDS", reason: "Outside rack walls" };
    }
    const kind = rack.cellKinds[cz][cx];
    if (fp.requiresBasket && kind !== "basket") {
      return { ok: false, code: "BASKET_REQUIRED", reason: "Silverware basket only" };
    }
    if (!fp.requiresBasket && kind === "basket") {
      return { ok: false, code: "BASKET_RESERVED", reason: "Basket is for silverware" };
    }
    worldCells.push({ x: cx, z: cz, yMinCm: c.yMinCm, yMaxCm: c.yMaxCm });
  }

  // 3. Physical prong interaction (support / hollow / rest-on-tips — prongs never act as solid blocking walls)
  const cellLookup = new Map(worldCells.map((c) => [`${c.x},${c.z}`, c]));
  const coveredProngH = coveredProngHeightCm(fp, x, z, rack);
  const prongMode = fp.prongMode ?? (fp.slotsBetweenProngs ? "slot" : undefined);
  if (coveredProngH > 0 && !prongMode) {
    return { ok: false, code: "PRONG_CLIP", reason: "Clips prong" };
  }
  const prongLiftCm = computeProngLiftCm(fp, x, z, rack);

  // 4. Overlap & nesting resolution
  const others = existing.filter((p) => p.itemId !== item.id && p.rack === rack.id);
  const overlappingHosts: GridPlacement[] = [];
  let hasMaterialOverlap = false;

  for (const other of others) {
    const oItem = itemMap.get(other.itemId);
    if (!oItem) continue;
    const oFp = getFootprint(oItem.archetype, other.orientationId);
    let hitsOther = false;
    for (const oc of oFp.cells) {
      const hit = cellLookup.get(`${other.x + oc.dx},${other.z + oc.dz}`);
      if (hit) {
        hitsOther = true;
        break;
      }
    }
    if (hitsOther) {
      hasMaterialOverlap = true;
      overlappingHosts.push(other);
    }
  }

  let resolvedHostId: string | undefined;
  let resolvedNestedGuestIds: string[] | undefined;
  let seatYCm = 0;

  if (hasMaterialOverlap) {
    const unstable = unstableUtensilRest(fp, overlappingHosts, itemMap);
    if (unstable) return unstable;

    // Case A: new item is a guest dropping into an already-placed host
    let matchedHost: { hostItemId: string; seatYCm: number } | null = null;
    for (const cand of overlappingHosts) {
      const hItem = itemMap.get(cand.itemId)!;
      const hFp = getFootprint(hItem.archetype, cand.orientationId);
      const nest = canNestInHost(item, fp, x, z, cand, hItem, hFp, rack, existing, itemMap);
      if (nest) {
        matchedHost = nest;
        break;
      }
    }

    if (matchedHost) {
      // Ensure we don't also collide with any non-host overlapping item
      for (const other of overlappingHosts) {
        if (other.itemId === matchedHost.hostItemId) continue;
        return { ok: false, code: "OVERLAP", reason: "Overlaps another dish" };
      }
      resolvedHostId = matchedHost.hostItemId;
      seatYCm = matchedHost.seatYCm;
    } else {
      // Try Case B (order-independent cavity nesting: new item is a host dropping over compatible placed guest(s))
      let resolvedByHostNest = false;
      if (fp.cavity && overlappingHosts.length <= fp.cavity.maxGuests) {
        const virtualHost: GridPlacement = {
          itemId: item.id,
          rack: rack.id,
          x,
          z,
          orientationId,
        };
        const virtualExisting: GridPlacement[] = [
          ...existing.filter((p) => !overlappingHosts.some((o) => o.itemId === p.itemId)),
          virtualHost,
        ];
        const acceptedGuests: string[] = [];
        let allFit = true;

        for (const cand of overlappingHosts) {
          if (cand.hostItemId) {
            allFit = false;
            break;
          }
          const gItem = itemMap.get(cand.itemId)!;
          const gFp = getFootprint(gItem.archetype, cand.orientationId);
          const nest = canNestInHost(
            gItem,
            gFp,
            cand.x,
            cand.z,
            virtualHost,
            item,
            fp,
            rack,
            virtualExisting,
            itemMap,
          );
          if (!nest) {
            allFit = false;
            break;
          }
          acceptedGuests.push(cand.itemId);
          virtualExisting.push({ ...cand, hostItemId: item.id });
        }

        if (allFit && acceptedGuests.length > 0) {
          resolvedNestedGuestIds = acceptedGuests;
          resolvedByHostNest = true;
        }
      }

      if (!resolvedByHostNest) {
        // Case C: stacking a hollow dish on top of one or more flatStackable items (e.g. bowl, mug, or tall glass over spatula)
        if (
          !fp.flatStackable &&
          overlappingHosts.every((o) => {
            if (o.hostItemId) return false;
            const oItem = itemMap.get(o.itemId);
            return Boolean(oItem && getFootprint(oItem.archetype, o.orientationId).flatStackable);
          })
        ) {
          for (const o of overlappingHosts) {
            const oItem = itemMap.get(o.itemId)!;
            const oFp = getFootprint(oItem.archetype, o.orientationId);
            const flatTop = Math.max(...oFp.cells.map((c) => c.yMaxCm));
            if (flatTop > seatYCm) seatYCm = flatTop;
          }
        } else if (
          // Case D (order-independent): sliding a flatStackable item underneath already-placed non-flat dish(es)
          fp.flatStackable &&
          overlappingHosts.every((o) => {
            if (o.hostItemId) return false;
            if (existing.some((p) => p.hostItemId === o.itemId)) return false;
            const oItem = itemMap.get(o.itemId);
            return Boolean(oItem && !getFootprint(oItem.archetype, o.orientationId).flatStackable);
          })
        ) {
          const myTopCm = Math.max(...fp.cells.map((c) => c.yMaxCm));
          for (const o of overlappingHosts) {
            const oItem = itemMap.get(o.itemId)!;
            const oFp = getFootprint(oItem.archetype, o.orientationId);
            const liftedSeat = Math.max(computeProngLiftCm(oFp, o.x, o.z, rack), myTopCm);
            for (const oc of oFp.cells) {
              const topCm = liftedSeat + oc.yMaxCm;
              if (topCm > rack.ceilingCm) {
                return { ok: false, code: "TOO_TALL", reason: "Too tall" };
              }
              if (rack.sprayWand && inSprayWandDisk(rack, o.x + oc.dx, o.z + oc.dz) && topCm > rack.sprayWand.maxHeightCm) {
                return { ok: false, code: "SPRAY_ARM_BLOCKED", reason: "Blocks the spray arm" };
              }
            }
          }
        } else {
          return { ok: false, code: "OVERLAP", reason: "Overlaps another dish" };
        }
      }
    }
  }
  // 5. Height & spray-arm clearance (hard drop block — never a score penalty)
  const effectiveSeatYCm = resolvedHostId ? seatYCm : Math.max(seatYCm, prongLiftCm);
  for (const c of worldCells) {
    const topCm = effectiveSeatYCm + c.yMaxCm;
    if (topCm > rack.ceilingCm) {
      return { ok: false, code: "TOO_TALL", reason: "Too tall" };
    }
    if (rack.sprayWand && inSprayWandDisk(rack, c.x, c.z) && topCm > rack.sprayWand.maxHeightCm) {
      return { ok: false, code: "SPRAY_ARM_BLOCKED", reason: "Blocks the spray arm" };
    }
  }

  const isCrevice = isCrevicePlacement(fp, x, z, rack, existing, itemMap, item.id);
  return {
    ok: true,
    ...(resolvedHostId ? { hostItemId: resolvedHostId } : {}),
    ...(resolvedNestedGuestIds ? { nestedGuestIds: resolvedNestedGuestIds } : {}),
    ...(isCrevice ? { isCrevice: true } : {}),
  };
}

export interface ValidAnchor {
  readonly x: number;
  readonly z: number;
  readonly hostItemId?: string;
  readonly nestedGuestIds?: readonly string[];
  readonly isCrevice?: boolean;
}

/** Return all valid anchor cells (x, z) on the given rack for glowing-slot highlights. */
export function validAnchorsFor(
  item: DishItem,
  orientationId: string,
  rack: RackGridSpec,
  existing: readonly GridPlacement[],
  itemMap: ReadonlyMap<string, DishItem>,
): ValidAnchor[] {
  const out: ValidAnchor[] = [];
  for (let z = 0; z < rack.rows; z++) {
    for (let x = 0; x < rack.cols; x++) {
      const res = validatePlacement(item, orientationId, rack, x, z, existing, itemMap);
      if (res.ok) {
        out.push({
          x,
          z,
          ...(res.hostItemId ? { hostItemId: res.hostItemId } : {}),
          ...(res.nestedGuestIds ? { nestedGuestIds: res.nestedGuestIds } : {}),
          ...(res.isCrevice ? { isCrevice: true } : {}),
        });
      }
    }
  }
  return out;
}
