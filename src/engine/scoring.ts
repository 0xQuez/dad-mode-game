import type { ItemArchetype, NestedPair, Rank, ScoreBreakdown, ZoneId } from "./types";
import { preferredZone } from "./dishwasher";

import { defaultOrientation, getMask } from "./voxelizer";
import { NEST_MIN_CELLS, NEST_MIN_GUEST_FRACTION, VoxelGrid } from "./voxelGrid";

/**
 * Dad Score = 0.35·volume + 0.30·zone + 0.25·nesting + 0.10·clearance   (each 0–100)
 * Multiplier = 1.0 + 2.0 · DadScore/100, so it runs from 1.0x to 3.0x.
 * Weights and rank thresholds follow the approved mockup.
 */
export const WEIGHTS = { volume: 0.35, zone: 0.3, nesting: 0.25, clearance: 0.1 } as const;
export const BASE_SCORE = 100;
export const ZONE_MISMATCH_CREDIT = 0.35;

/** Bottom-rack floor area (cm²) a perfectly packed load is compared against. */
export const VOLUME_TARGET_CM2 = 300;
export const VOLUME_SPAN_CM2 = 1000;

export const RANKS: { min: number; rank: Rank }[] = [
  { min: 85, rank: "Dad-Approved" },
  { min: 65, rank: "Nicely Done" },
  { min: 45, rank: "Respectable" },
  { min: 0, rank: "It'll Do" },
];

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/**
 * Load density = the dishes' combined default footprint divided by the floor area of
 * both racks. Space efficiency and nesting only matter once a load is crowded:
 * at or below SPARSE_DENSITY they carry no weight (a light load scores best by giving
 * every dish room to get clean), and from DENSE_DENSITY upward they count fully.
 */
export const SPARSE_DENSITY = 0.24;
export const DENSE_DENSITY = 0.28;

export function loadDensity(grid: VoxelGrid): number {
  let footprint = 0;
  for (const it of grid.allItems()) {
    const m = getMask(it.archetype, defaultOrientation(it.archetype));
    const cols = new Set<number>();
    for (let n = 0; n < m.shell.length; n += 3) cols.add(m.shell[n] * 4096 + m.shell[n + 2]);
    footprint += cols.size * grid.s * grid.s;
  }
  let capacity = 0;
  for (const r of Object.values(grid.container.racks)) capacity += (r.maxX - r.minX) * (r.maxZ - r.minZ);
  return capacity > 0 ? footprint / capacity : 1;
}

/** 0 for a sparse load, 1 for a crowded one, linear in between. */
export function crowdingFactor(density: number): number {
  return clamp((density - SPARSE_DENSITY) / (DENSE_DENSITY - SPARSE_DENSITY), 0, 1);
}

/** Blend component weights by crowding, keeping their total at 1. */
export function effectiveWeights(crowding: number) {
  const volume = WEIGHTS.volume * crowding;
  const nesting = WEIGHTS.nesting * crowding;
  const freed = WEIGHTS.volume + WEIGHTS.nesting - volume - nesting;
  const base = WEIGHTS.zone + WEIGHTS.clearance;
  return {
    volume,
    nesting,
    zone: WEIGHTS.zone + (freed * WEIGHTS.zone) / base,
    clearance: WEIGHTS.clearance + (freed * WEIGHTS.clearance) / base,
  };
}
const round1 = (v: number) => Math.round(v * 10) / 10;

function label(grid: VoxelGrid, id: string): string {
  const rec = grid.itemRecord(id);
  return rec ? rec.archetype.replace(/([A-Z])/g, " $1").toLowerCase() : id;
}

function nameList(grid: VoxelGrid, ids: string[]): string {
  const names = ids.map((id) => `the ${label(grid, id)} (${id})`);
  if (names.length <= 1) return names.join("");
  return names.slice(0, -1).join(", ") + " and " + names[names.length - 1];
}

export function findNestedPairs(grid: VoxelGrid): NestedPair[] {
  const placed = grid.getPlaced();
  const pairs: NestedPair[] = [];
  for (const host of placed) {
    const hostEntry = grid.getEntry(host.itemId)!;
    if (hostEntry.mask.cavityCount === 0) continue;
    const cav = grid.cellsOf(host.itemId, "cavity");
    const cavSet = new Set(cav.map((c) => grid.idx(c[0], c[1], c[2])));
    for (const guest of placed) {
      if (guest.itemId === host.itemId) continue;
      const guestShell = grid.cellsOf(guest.itemId, "shell");
      let inside = 0;
      for (const c of guestShell) if (cavSet.has(grid.idx(c[0], c[1], c[2]))) inside++;
      if (inside < NEST_MIN_CELLS) continue;
      const guestInside = inside / Math.max(1, guestShell.length);
      if (guestInside < NEST_MIN_GUEST_FRACTION) continue;
      pairs.push({
        hostId: host.itemId,
        guestId: guest.itemId,
        cavityFill: inside / Math.max(1, hostEntry.mask.cavityCount),
        guestInside,
      });
    }
  }
  return pairs;
}

function zoneOf(grid: VoxelGrid, itemId: string): ZoneId {
  const e = grid.getEntry(itemId)!;
  if (e.placed.rack === "top") return "topRack";
  if (e.placed.archetype === "silverware") {
    const b = grid.container.basket;
    const cells = grid.cellsOf(itemId);
    const inside = cells.filter((c) => {
      const [x0, x1] = grid.cellBounds(c[0], 0);
      const [z0, z1] = grid.cellBounds(c[2], 2);
      const cx = (x0 + x1) / 2;
      const cz = (z0 + z1) / 2;
      return cx >= b.minX && cx <= b.maxX && cz >= b.minZ && cz <= b.maxZ;
    }).length;
    if (inside >= cells.length * 0.75) return "silverwareBasket";
  }
  return "bottomRack";
}

/**
 * Size-aware rack choice. Instead of judging by dish type alone, the right rack
 * depends on what the dish is AND how big it is:
 *  - Cookware (saucepans, skillets, baking sheets) always belongs on the bottom rack,
 *    whatever its size: the bottom does the heavy cleaning.
 *  - Silverware belongs in the basket.
 *  - Everything else follows size. A dish whose largest horizontal span is at most
 *    SMALL_DISH_MAX_CM (small/cereal bowls, cups, glasses, ramekins, small plates) is
 *    fine on either rack, except small plates, which keep today's preference for the
 *    top rack (bottom is allowed but earns partial credit). Larger dishes that are not cookware (dinner plates, big
 *    salad bowls) keep the rack their type prefers today (dinner plates: top rack).
 */
export const SMALL_DISH_MAX_CM = 18;
const COOKWARE: readonly ItemArchetype[] = ["saucepan", "skillet", "bakingSheet"];

/** Largest horizontal span (cm) of the archetype in its default pose. */
export function dishSpanCm(archetype: ItemArchetype): number {
  const m = getMask(archetype, defaultOrientation(archetype));
  return Math.max(m.sizeCm[0], m.sizeCm[2]);
}

export function isSmallDish(archetype: ItemArchetype): boolean {
  return dishSpanCm(archetype) <= SMALL_DISH_MAX_CM;
}

/** Racks/zones that earn full zone credit for this archetype. */
export function acceptableZones(grid: VoxelGrid, archetype: ItemArchetype): ZoneId[] {
  if (archetype === "silverware") return ["silverwareBasket"];
  if (COOKWARE.includes(archetype)) return ["bottomRack"];
  if (isSmallDish(archetype) && archetype !== "smallPlate") return ["bottomRack", "topRack"];
  const pref = preferredZone(grid.container, archetype);
  return pref ? [pref] : ["bottomRack", "topRack"];
}

export function scoreLoad(grid: VoxelGrid): ScoreBreakdown {
  const placed = grid.getPlaced();
  const unplaced = grid
    .allItems()
    .map((i) => i.itemId)
    .filter((id) => !grid.getEntry(id));
  const complete = unplaced.length === 0;
  const blockers = grid.sprayBlockers();
  const pairs = findNestedPairs(grid);

  // Volume / footprint: bottom-rack floor columns used. A guest nested in a host's
  // cavity shares the host's footprint, and silverware inside the fixed basket doesn't
  // consume general bottom-rack floor space.
  const guests = new Set(pairs.map((p) => p.guestId));
  const cols = new Set<number>();
  let bulkyCount = 0;
  for (const p of placed) {
    if (p.archetype === "saucepan" || p.archetype === "skillet" || p.archetype === "bakingSheet") bulkyCount++;
    if (p.rack !== "bottom" || guests.has(p.itemId)) continue;
    if (zoneOf(grid, p.itemId) === "silverwareBasket") continue;
    for (const c of grid.cellsOf(p.itemId)) cols.add(c[0] * grid.nz + c[2]);
  }
  const cellArea = grid.s * grid.s;
  const footprint = cols.size * cellArea;
  // Scale the target floor area fairly when a level has multiple bulky cookware items.
  const targetCm2 = VOLUME_TARGET_CM2 + Math.max(0, bulkyCount - 1) * 160;
  const volume = Math.round(clamp(100 * (1 - (footprint - targetCm2) / VOLUME_SPAN_CM2), 8, 98));

  // Zones (size-aware: see acceptableZones)
  const zoneNotes: string[] = [];
  let zoneSum = 0;
  let zoneN = 0;
  for (const p of placed) {
    const okZones = acceptableZones(grid, p.archetype);
    zoneN++;
    const actual = zoneOf(grid, p.itemId);
    // Legal-but-not-preferred placement keeps partial credit (mockup: plates on the bottom score 35).
    if (okZones.includes(actual)) zoneSum += 1;
    else zoneSum += ZONE_MISMATCH_CREDIT;
    if (!okZones.includes(actual)) {
      const where = okZones.length === 1 ? `the ${zoneName(okZones[0])}` : okZones.map(zoneName).join(" or ");
      const why =
        p.archetype === "silverware"
          ? ""
          : COOKWARE.includes(p.archetype)
            ? ", because cookware belongs on the bottom rack where the heavy cleaning happens"
            : okZones.includes("topRack")
              ? ", because plates belong in the top-rack slots, saving bottom-rack space for cookware and bulky dishes"
              : `, because a large ${label(grid, p.itemId)} (${Math.round(dishSpanCm(p.archetype))} cm across) belongs on the bottom rack`;
      zoneNotes.push(`The ${label(grid, p.itemId)} (${p.itemId}) is on the ${zoneName(actual)}, but ${where} is where it belongs${why}.`);
    }
  }
  const zone = zoneN === 0 ? 100 : Math.round((100 * zoneSum) / zoneN);

  // Nesting: how much of the placed load sits inside another item's enclosed cavity.
  const totalShell = placed.reduce((s, p) => s + grid.getEntry(p.itemId)!.mask.shellCount, 0);
  let nestedShell = 0;
  const countedGuests = new Set<string>();
  for (const pr of pairs) {
    if (countedGuests.has(pr.guestId)) continue;
    countedGuests.add(pr.guestId);
    nestedShell += pr.guestInside * grid.getEntry(pr.guestId)!.mask.shellCount;
  }
  const nestingTarget = Math.min(0.1 * totalShell, 210);
  const nesting = totalShell === 0 ? 0 : Math.round(clamp((100 * nestedShell) / Math.max(1, nestingTarget), 0, 100));

  const clearance = blockers.length ? 0 : 100;
  const crowding = crowdingFactor(loadDensity(grid));
  const w = effectiveWeights(crowding);
  const dad = Math.round(w.volume * volume + w.zone * zone + w.nesting * nesting + w.clearance * clearance);

  const why: string[] = [];
  let rank: Rank;
  let washPassed: boolean;
  let multiplier: number;
  let tier: ScoreBreakdown["tier"];

  if (!complete) {
    rank = "Incomplete";
    washPassed = false;
    multiplier = 0;
    tier = "fail";
    why.push(`Not everything is loaded yet: ${nameList(grid, unplaced)} still in the sink.`);
  } else if (blockers.length) {
    rank = "Jammed";
    washPassed = false;
    multiplier = 0;
    tier = "fail";
    why.push(
      `The spray wand jammed: ${nameList(grid, blockers)} reach${blockers.length === 1 ? "es" : ""} into the clearance the spinning wand needs between the racks. Flip it upside down, tip it on its side, or move it so nothing crosses the clearance ceiling.`,
    );
  } else {
    washPassed = true;
    multiplier = round1(1 + 2 * (dad / 100));
    rank = RANKS.find((r) => dad >= r.min)!.rank;
    tier = rank === "Dad-Approved" ? "dad-approved" : "passable";
    if (crowding === 0) {
      why.push(
        `Spacing: this is a light load, so there is plenty of room. Giving each dish its own space so water can reach it is the smart play (bottom-rack footprint about ${Math.round(footprint)} cm²).`,
      );
    } else {
      why.push(
        `Footprint: the load uses about ${Math.round(footprint)} cm² of the bottom rack (volume score ${volume}/100). Tipping bulky items on their side shrinks this.`,
      );
    }
    if (zoneNotes.length) why.push(...zoneNotes.slice(0, 2));
    else
      why.push(
        "Zone choice: every item is on a rack that suits its size and type. Cookware goes on the bottom rack for the heavy cleaning; small dishes like small bowls and cups are fine on either rack, and plates go on the top rack.",
      );
    if (pairs.length) {
      for (const pr of pairs.slice(0, 2))
        why.push(
          `Hollow nesting: the ${label(grid, pr.guestId)} (${pr.guestId}) sits inside the enclosed cavity of the ${label(grid, pr.hostId)} (${pr.hostId}), so two items share one footprint.`,
        );
    } else if (crowding === 0) {
      why.push("Nesting: nothing is nested, and a light load doesn't need it. Nesting pays off once the racks get crowded.");
    } else {
      why.push("Nesting: nothing is tucked inside another item's hollow cavity. A bowl under an upside-down saucepan would share its footprint.");
    }
    why.push("Spray wand: nothing crosses the clearance ceiling, so the wand spins freely.");
  }
  why.push(
    "Perimeter check: every protruding part, like a handle, counts toward the item's bounds and must stay strictly inside the rack.",
  );

  const baseScore = complete ? BASE_SCORE : Math.round((BASE_SCORE * placed.length) / Math.max(1, grid.allItems().length));
  return {
    washPassed,
    complete,
    tier,
    rank,
    dadScore: washPassed ? dad : 0,
    multiplier,
    baseScore,
    totalScore: washPassed ? Math.round(baseScore * multiplier) : 0,
    components: { volume, zone, nesting, clearance },
    weights: { ...w },
    crowding,
    bottomFootprintCm2: Math.round(footprint),
    sprayWandBlocked: blockers.length > 0,
    sprayWandBlockedBy: blockers,
    nestedPairs: pairs,
    unplaced,
    why,
  };
}

function zoneName(z: ZoneId): string {
  if (z === "topRack") return "top rack";
  if (z === "silverwareBasket") return "silverware basket";
  return "bottom rack";
}

export type { ItemArchetype };
