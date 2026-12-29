import type {
  DishItem,
  FootprintDef,
  GridPlacement,
  LevelGridConfig,
  LevelOptimum,
  OptimalBreakdownEntry,
  RackGridSpec,
  RackId,
} from "./types.ts";
import { buildRacksForLevel, GRID_COLS } from "./rackGrid.ts";
import { FOOTPRINTS, getFootprint, maxHeightCm } from "./footprints.ts";
import { canRestOnFlatUtensil, validatePlacement } from "./validate.ts";

export interface SolveOptions {
  /** Optional upper bound on total occupied units (used to prove UNSAT at A* - 1). */
  readonly maxUnits?: number;
}

export type SolveResult =
  | { readonly sat: true; readonly optimum: LevelOptimum }
  | { readonly sat: false; readonly assignmentsChecked: number };

interface RoleChoice {
  readonly kind: "unnested";
  readonly unitCount: number;
}

interface NestChoice {
  readonly kind: "nested";
  readonly hostIndex: number;
}

type ItemChoice = RoleChoice | NestChoice;

interface CandidateAssignment {
  readonly choices: readonly ItemChoice[];
  readonly totalUnits: number;
}

interface HostUnitOption {
  readonly rack: RackId;
  readonly mask: bigint;
  readonly placements: readonly GridPlacement[]; // host first, then nested guests
}

function cellBit(x: number, z: number): bigint {
  return 1n << BigInt(z * GRID_COLS + x);
}

function footprintMask(fp: FootprintDef, x: number, z: number): bigint {
  let m = 0n;
  for (const c of fp.cells) m |= cellBit(x + c.dx, z + c.dz);
  return m;
}

/** True if guest item can possibly nest inside host item's cavity OR tuck flat underneath host (0 extra units). */
function canEverNest(guest: DishItem, host: DishItem): boolean {
  if (guest.id === host.id) return false;
  for (const hfp of FOOTPRINTS[host.archetype]) {
    const cav = hfp.cavity;
    if (cav && (!cav.allowedGuests || cav.allowedGuests.includes(guest.archetype))) {
      const cavSet = new Set(cav.cells.map((c) => `${c.dx},${c.dz}`));
      for (const gfp of FOOTPRINTS[guest.archetype]) {
        if (maxHeightCm(gfp) > cav.clearHeightCm) continue;
        for (const anchor of cav.cells) {
          let fits = true;
          for (const gc of gfp.cells) {
            if (!cavSet.has(`${anchor.dx + gc.dx},${anchor.dz + gc.dz}`)) {
              fits = false;
              break;
            }
          }
          if (fits) return true;
        }
      }
    }
    if (!hfp.flatStackable && canRestOnFlatUtensil(hfp)) {
      const hostSet = new Set(hfp.cells.map((c) => `${c.dx},${c.dz}`));
      for (const gfp of FOOTPRINTS[guest.archetype]) {
        if (!gfp.flatStackable) continue;
        if (!gfp.allowedRacks.some((r) => hfp.allowedRacks.includes(r))) continue;
        for (const anchor of hfp.cells) {
          let fits = true;
          for (const gc of gfp.cells) {
            if (!hostSet.has(`${anchor.dx + gc.dx},${anchor.dz + gc.dz}`)) {
              fits = false;
              break;
            }
          }
          if (fits) return true;
        }
      }
    }
  }
  return false;
}

/**
 * Given a single host placement and the list of guests assigned to nest inside it,
 * find one valid simultaneous non-overlapping placement of all guests inside the host's cavity.
 */
function findGuestPlacements(
  hostPlacement: GridPlacement,
  hostItem: DishItem,
  guests: readonly DishItem[],
  rack: RackGridSpec,
  itemMap: ReadonlyMap<string, DishItem>,
): GridPlacement[] | null {
  if (guests.length === 0) return [];
  const hostFp = getFootprint(hostItem.archetype, hostPlacement.orientationId);
  const cav = hostFp.cavity;
  const hostCellSet = new Set(hostFp.cells.map((c) => `${hostPlacement.x + c.dx},${hostPlacement.z + c.dz}`));

  const placed: GridPlacement[] = [hostPlacement];

  function dfs(gi: number): boolean {
    if (gi === guests.length) return true;
    const g = guests[gi];
    for (const gfp of FOOTPRINTS[g.archetype]) {
      if (cav) {
        for (const cell of cav.cells) {
          const gx = hostPlacement.x + cell.dx;
          const gz = hostPlacement.z + cell.dz;
          const res = validatePlacement(g, gfp.orientationId, rack, gx, gz, placed, itemMap);
          if (res.ok && res.hostItemId === hostPlacement.itemId) {
            placed.push({
              itemId: g.id,
              rack: rack.id,
              x: gx,
              z: gz,
              orientationId: gfp.orientationId,
              hostItemId: hostPlacement.itemId,
            });
            if (dfs(gi + 1)) return true;
            placed.pop();
          }
        }
      }
      if (gfp.flatStackable && canRestOnFlatUtensil(hostFp)) {
        for (const cell of hostFp.cells) {
          const gx = hostPlacement.x + cell.dx;
          const gz = hostPlacement.z + cell.dz;
          if (!gfp.cells.every((gc) => hostCellSet.has(`${gx + gc.dx},${gz + gc.dz}`))) continue;
          const res = validatePlacement(g, gfp.orientationId, rack, gx, gz, placed, itemMap);
          if (res.ok && !res.hostItemId) {
            placed.push({
              itemId: g.id,
              rack: rack.id,
              x: gx,
              z: gz,
              orientationId: gfp.orientationId,
            });
            if (dfs(gi + 1)) return true;
            placed.pop();
          }
        }
      }
    }
    return false;
  }

  return dfs(0) ? placed.slice(1) : null;
}

/**
 * Phase 1: Enumerate all valid (unnested-size / nested-host) role assignments
 * up to maxUnits, with symmetry breaking for identical archetypes.
 */
function enumerateAssignments(
  items: readonly DishItem[],
  maxUnits: number,
): CandidateAssignment[] {
  const n = items.length;
  const distinctSizes = items.map((it) => {
    const set = new Set(FOOTPRINTS[it.archetype].map((f) => f.cells.length));
    return Array.from(set).sort((a, b) => a - b);
  });

  // Precompute valid potential hosts for each item
  const possibleHosts: number[][] = items.map((g, gi) => {
    const hs: number[] = [];
    for (let hi = 0; hi < n; hi++) {
      if (gi !== hi && canEverNest(g, items[hi])) hs.push(hi);
    }
    return hs;
  });

  const results: CandidateAssignment[] = [];
  const current: ItemChoice[] = new Array(n);
  const guestCount = new Int32Array(n);

  function choiceOrder(c: ItemChoice): number {
    return c.kind === "unnested" ? c.unitCount : -(c.hostIndex + 1);
  }

  function backtrack(idx: number, sumUnits: number): void {
    if (sumUnits > maxUnits) return;
    if (idx === n) {
      // Validate no nested item acts as a host (unless cavity allows depth>=2, check acyclic)
      for (let i = 0; i < n; i++) {
        const c = current[i];
        if (c.kind === "nested") {
          // Ensure host itself is not nested inside i (acyclic check)
          let cur: number | undefined = c.hostIndex;
          const seen = new Set<number>([i]);
          while (cur !== undefined) {
            if (seen.has(cur)) return;
            seen.add(cur);
            const hc: ItemChoice = current[cur];
            cur = hc.kind === "nested" ? hc.hostIndex : undefined;
          }
          // Check host's maxGuests capacity across all its orientations
          const hostItem = items[c.hostIndex];
          const maxCap = Math.max(
            0,
            ...FOOTPRINTS[hostItem.archetype].map((f) => (f.cavity?.maxGuests ?? 0) + (f.flatStackable ? 0 : 1)),
          );
          if (guestCount[c.hostIndex] > maxCap) return;
        }
      }
      results.push({ choices: current.slice(), totalUnits: sumUnits });
      return;
    }

    // Symmetry break: if item[idx] has same archetype as item[idx-1] and neither can host the other,
    // enforce non-decreasing choiceOrder.
    const sameAsPrev =
      idx > 0 &&
      items[idx].archetype === items[idx - 1].archetype &&
      !canEverNest(items[idx], items[idx - 1]);
    const minOrder = sameAsPrev ? choiceOrder(current[idx - 1]) : -Infinity;

    // Try nesting first (0 extra units)
    for (const hi of possibleHosts[idx]) {
      const ch: NestChoice = { kind: "nested", hostIndex: hi };
      if (choiceOrder(ch) < minOrder) continue;
      current[idx] = ch;
      guestCount[hi]++;
      backtrack(idx + 1, sumUnits);
      guestCount[hi]--;
    }

    // Try unnested footprint-size tiers
    for (const sz of distinctSizes[idx]) {
      const ch: RoleChoice = { kind: "unnested", unitCount: sz };
      if (choiceOrder(ch) < minOrder) continue;
      current[idx] = ch;
      backtrack(idx + 1, sumUnits + sz);
    }
  }

  backtrack(0, 0);
  results.sort((a, b) => a.totalUnits - b.totalUnits);
  return results;
}

/**
 * Phase 2: Exact 2D feasibility witness using 156-bit BigInt bitmask backtracking
 * on both racks, placing largest-footprint units first.
 */
function checkFeasibility(
  level: LevelGridConfig,
  assignment: CandidateAssignment,
  racks: Record<RackId, RackGridSpec>,
  itemMap: ReadonlyMap<string, DishItem>,
): GridPlacement[] | null {
  const items = level.items;
  const n = items.length;

  // Group guests by their root unnested host
  const guestsOf = new Map<number, DishItem[]>();
  const unnestedIndices: number[] = [];
  for (let i = 0; i < n; i++) {
    const ch = assignment.choices[i];
    if (ch.kind === "unnested") {
      unnestedIndices.push(i);
      guestsOf.set(i, []);
    }
  }
  for (let i = 0; i < n; i++) {
    const ch = assignment.choices[i];
    if (ch.kind === "nested") {
      // Currently support direct nesting into an unnested host (depth 1)
      if (!guestsOf.has(ch.hostIndex)) return null;
      guestsOf.get(ch.hostIndex)!.push(items[i]);
    }
  }

  // Precompute all legal (rack, mask, placements) options for each unnested unit
  const unitOptions: { itemIndex: number; size: number; options: HostUnitOption[] }[] = [];

  for (const ui of unnestedIndices) {
    const item = items[ui];
    const ch = assignment.choices[ui] as RoleChoice;
    const guests = guestsOf.get(ui)!;
    const matchingFps = FOOTPRINTS[item.archetype].filter((f) => f.cells.length === ch.unitCount);
    const options: HostUnitOption[] = [];

    for (const fp of matchingFps) {
      if (guests.length > 0 && !fp.cavity && fp.flatStackable) continue;
      for (const rackId of fp.allowedRacks) {
        const rack = racks[rackId];
        for (let z = 0; z < rack.rows; z++) {
          for (let x = 0; x < rack.cols; x++) {
            const v = validatePlacement(item, fp.orientationId, rack, x, z, [], itemMap);
            if (!v.ok) continue;
            const hostPl: GridPlacement = {
              itemId: item.id,
              rack: rackId,
              x,
              z,
              orientationId: fp.orientationId,
            };
            const guestPls = findGuestPlacements(hostPl, item, guests, rack, itemMap);
            if (!guestPls) continue;
            options.push({
              rack: rackId,
              mask: footprintMask(fp, x, z),
              placements: [hostPl, ...guestPls],
            });
          }
        }
      }
    }

    if (options.length === 0) return null;
    unitOptions.push({ itemIndex: ui, size: ch.unitCount, options });
  }

  // Largest footprint first (most constrained first)
  unitOptions.sort((a, b) => b.size - a.size || a.options.length - b.options.length);

  const chosen: HostUnitOption[] = [];
  const board: Record<RackId, bigint> = { bottom: 0n, top: 0n };

  function pack(k: number): boolean {
    if (k === unitOptions.length) return true;
    const u = unitOptions[k];
    // Symmetry break when two adjacent units in the sorted order are identical unnested items
    let startIdx = 0;
    if (
      k > 0 &&
      items[u.itemIndex].archetype === items[unitOptions[k - 1].itemIndex].archetype &&
      u.size === unitOptions[k - 1].size &&
      guestsOf.get(u.itemIndex)!.length === 0 &&
      guestsOf.get(unitOptions[k - 1].itemIndex)!.length === 0
    ) {
      const prevOpt = chosen[k - 1];
      const prevPos = u.options.findIndex(
        (o) => o.rack === prevOpt.rack && o.mask === prevOpt.mask,
      );
      if (prevPos >= 0) startIdx = prevPos + 1;
    }

    for (let i = startIdx; i < u.options.length; i++) {
      const opt = u.options[i];
      if ((board[opt.rack] & opt.mask) !== 0n) continue;
      board[opt.rack] |= opt.mask;
      chosen.push(opt);
      if (pack(k + 1)) return true;
      chosen.pop();
      board[opt.rack] &= ~opt.mask;
    }
    return false;
  }

  if (!pack(0)) return null;
  return chosen.flatMap((c) => c.placements);
}

/**
 * Exact two-phase optimal-packing solver for a hand-authored level.
 * Returns the globally minimum occupied rack units A* and a verified witness placement.
 */
export function solveLevel(level: LevelGridConfig, opts: SolveOptions = {}): SolveResult {
  const racks = buildRacksForLevel(level.foldedProngBanks);
  const itemMap = new Map(level.items.map((it) => [it.id, it]));
  const maxUnits =
    opts.maxUnits ??
    level.items.reduce(
      (sum, it) => sum + Math.max(...FOOTPRINTS[it.archetype].map((f) => f.cells.length)),
      0,
    );

  const candidates = enumerateAssignments(level.items, maxUnits);
  let checked = 0;
  for (const cand of candidates) {
    checked++;
    const witness = checkFeasibility(level, cand, racks, itemMap);
    if (witness) {
      const totalVolumeCm3 = level.items.reduce(
        (sum, it) => sum + FOOTPRINTS[it.archetype][0].volumeCm3,
        0,
      );
      const breakdown: OptimalBreakdownEntry[] = level.items.map((it) => {
        const pl = witness.find((w) => w.itemId === it.id)!;
        const fp = getFootprint(it.archetype, pl.orientationId);
        if (pl.hostItemId) {
          return {
            itemId: it.id,
            orientationId: pl.orientationId,
            units: 0,
            nestedIn: pl.hostItemId,
            savedUnits: fp.cells.length,
          };
        }
        return {
          itemId: it.id,
          orientationId: pl.orientationId,
          units: fp.cells.length,
        };
      });

      return {
        sat: true,
        optimum: {
          levelId: level.id,
          optimalUnits: cand.totalUnits,
          totalVolumeCm3,
          assignmentsChecked: checked,
          witness,
          breakdown,
        },
      };
    }
  }

  return { sat: false, assignmentsChecked: checked };
}
