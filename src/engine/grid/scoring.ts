import type {
  DishItem,
  GridPlacement,
  GridScoreBreakdown,
  LevelGridConfig,
  LevelOptimum,
  MatchingSetAward,
  OptimalProof,
  RackGridSpec,
  RackId,
} from "./types.ts";
import { buildRacksForLevel } from "./rackGrid.ts";
import { FOOTPRINTS, getFootprint } from "./footprints.ts";
import { nestingDepth } from "./nesting.ts";
import { isCrevicePlacement } from "./validate.ts";

export const BASE_UTILIZATION_POINTS = 1000;
export const NESTING_BONUS_PTS = 50;
export const DEEP_NESTING_BONUS_PTS = 25;
export const CREVICE_BONUS_PTS = 40;
export const EARLY_WASH_PENALTY_PER_ITEM = 150;

export function matchingSetPoints(size: number): number {
  if (size >= 5) return 150;
  if (size === 4) return 110;
  if (size === 3) return 75;
  return 0;
}

/** Count unique (rack, x, z) cells covered by the given placements (nested guests add 0). */
export function countOccupiedUnits(
  placements: readonly GridPlacement[],
  itemMap: ReadonlyMap<string, DishItem>,
): number {
  const seen = new Set<string>();
  for (const p of placements) {
    const it = itemMap.get(p.itemId);
    if (!it) continue;
    const fp = getFootprint(it.archetype, p.orientationId);
    for (const c of fp.cells) {
      seen.add(`${p.rack}:${p.x + c.dx},${p.z + c.dz}`);
    }
  }
  return seen.size;
}

/** Find Candy Crush-style matching sets: 3+ identical (archetype, variantId) dishes adjacent on the same rack. */
export function findMatchingSets(
  placements: readonly GridPlacement[],
  itemMap: ReadonlyMap<string, DishItem>,
): MatchingSetAward[] {
  // Group by (rack, archetype, variantId)
  const groups = new Map<string, GridPlacement[]>();
  for (const p of placements) {
    const it = itemMap.get(p.itemId);
    if (!it) continue;
    const key = `${p.rack}|${it.archetype}|${it.variantId}`;
    const list = groups.get(key) ?? [];
    list.push(p);
    groups.set(key, list);
  }

  const awards: MatchingSetAward[] = [];
  for (const [, list] of groups) {
    if (list.length < 3) continue;
    // Build cell sets for each placement
    const cellSets = list.map((p) => {
      const it = itemMap.get(p.itemId)!;
      const fp = getFootprint(it.archetype, p.orientationId);
      return new Set(fp.cells.map((c) => `${p.x + c.dx},${p.z + c.dz}`));
    });

    const areAdjacent = (i: number, j: number): boolean => {
      for (const key of cellSets[i]) {
        const [xStr, zStr] = key.split(",");
        const x = Number(xStr);
        const z = Number(zStr);
        if (
          cellSets[j].has(`${x + 1},${z}`) ||
          cellSets[j].has(`${x - 1},${z}`) ||
          cellSets[j].has(`${x},${z + 1}`) ||
          cellSets[j].has(`${x},${z - 1}`)
        ) {
          return true;
        }
      }
      return false;
    };

    // Connected components via BFS
    const visited = new Array(list.length).fill(false);
    for (let i = 0; i < list.length; i++) {
      if (visited[i]) continue;
      const comp: number[] = [];
      const q = [i];
      visited[i] = true;
      while (q.length) {
        const cur = q.shift()!;
        comp.push(cur);
        for (let nxt = 0; nxt < list.length; nxt++) {
          if (!visited[nxt] && areAdjacent(cur, nxt)) {
            visited[nxt] = true;
            q.push(nxt);
          }
        }
      }
      if (comp.length >= 3) {
        const first = itemMap.get(list[comp[0]].itemId)!;
        awards.push({
          archetype: first.archetype,
          variantId: first.variantId,
          rack: list[comp[0]].rack,
          itemIds: comp.map((idx) => list[idx].itemId),
          points: matchingSetPoints(comp.length),
        });
      }
    }
  }
  return awards;
}

function buildDeltaTips(
  placements: readonly GridPlacement[],
  optimum: LevelOptimum,
  itemMap: ReadonlyMap<string, DishItem>,
): string[] {
  const byId = new Map(placements.map((p) => [p.itemId, p]));
  const tips: string[] = [];

  for (const entry of optimum.breakdown) {
    const pl = byId.get(entry.itemId);
    const it = itemMap.get(entry.itemId);
    if (!it) continue;
    if (!pl) {
      tips.push(`${it.label} was left out (-${EARLY_WASH_PENALTY_PER_ITEM} pts).`);
      continue;
    }
    if (entry.nestedIn && pl.hostItemId !== entry.nestedIn) {
      const host = itemMap.get(entry.nestedIn);
      tips.push(
        `Your ${it.label.toLowerCase()} sat outside the ${host?.label.toLowerCase() ?? entry.nestedIn} (+${entry.savedUnits ?? 0} units). Nest it inside to save ${entry.savedUnits ?? 0} units!`,
      );
    } else if (!entry.nestedIn) {
      const fp = getFootprint(it.archetype, pl.orientationId);
      if (fp.cells.length > entry.units) {
        const diff = fp.cells.length - entry.units;
        tips.push(
          `${it.label} used ${fp.cells.length} units instead of ${entry.units} (+${diff} units). Try standing it on edge.`,
        );
      }
    }
  }

  return tips;
}

export function scoreGridLoad(
  level: LevelGridConfig,
  placements: readonly GridPlacement[],
  optimum: LevelOptimum,
  racksOverride?: Record<RackId, RackGridSpec>,
): GridScoreBreakdown {
  const racks = racksOverride ?? buildRacksForLevel(level.foldedProngBanks);
  const itemMap = new Map(level.items.map((it) => [it.id, it]));
  const byId = new Map(placements.map((p) => [p.itemId, p]));

  const totalItems = level.items.length;
  const placedCount = placements.length;
  const leftoverCount = Math.max(0, totalItems - placedCount);
  const complete = leftoverCount === 0;

  const yourUnits = countOccupiedUnits(placements, itemMap);
  const optimalUnits = optimum.optimalUnits;

  const vLevel = level.items.reduce((s, it) => s + FOOTPRINTS[it.archetype][0].volumeCm3, 0);
  const vPlaced = placements.reduce((s, p) => {
    const it = itemMap.get(p.itemId);
    return s + (it ? FOOTPRINTS[it.archetype][0].volumeCm3 : 0);
  }, 0);

  const completionRatio = vLevel > 0 ? vPlaced / vLevel : 0;
  const uOpt = optimalUnits > 0 ? vLevel / optimalUnits : 0;
  const uPlaced = yourUnits > 0 ? vPlaced / yourUnits : 0;
  const densityRatio = uOpt > 0 ? Math.min(1, uPlaced / uOpt) : 0;
  const rawEff = 100 * densityRatio * completionRatio;
  const efficiencyPct = Math.round(Math.min(100, Math.max(0, rawEff)) * 10) / 10;
  const basePoints = Math.round(BASE_UTILIZATION_POINTS * (efficiencyPct / 100));

  // Nesting bonus
  let nestingCount = 0;
  let nestingBonus = 0;
  for (const p of placements) {
    const d = nestingDepth(p, byId);
    if (d >= 1) {
      nestingCount++;
      nestingBonus += NESTING_BONUS_PTS + (d >= 2 ? DEEP_NESTING_BONUS_PTS : 0);
    }
  }

  // Crevice bonus
  const creviceItemIds: string[] = [];
  for (const p of placements) {
    const it = itemMap.get(p.itemId);
    if (!it) continue;
    const fp = getFootprint(it.archetype, p.orientationId);
    if (isCrevicePlacement(fp, p.x, p.z, racks[p.rack], placements, itemMap, p.itemId)) {
      creviceItemIds.push(p.itemId);
    }
  }
  const creviceBonus = creviceItemIds.length * CREVICE_BONUS_PTS;

  // Candy Crush matching-set bonus
  const matchingSets = findMatchingSets(placements, itemMap);
  const setBonus = matchingSets.reduce((s, m) => s + m.points, 0);

  // Early-wash penalty
  const earlyWashPenalty = leftoverCount * EARLY_WASH_PENALTY_PER_ITEM;

  const totalPoints = Math.max(
    0,
    basePoints + nestingBonus + creviceBonus + setBonus - earlyWashPenalty,
  );

  // Star thresholds (spray-arm violations are blocked at drop time, never a penalty)
  let stars: 0 | 1 | 2 | 3 = 0;
  if (complete && efficiencyPct >= 92) stars = 3;
  else if (complete && efficiencyPct >= 75) stars = 2;
  else if (placedCount >= Math.ceil(totalItems * 0.5)) stars = 1;

  const rank: GridScoreBreakdown["rank"] =
    stars === 3
      ? "Dad-Approved"
      : stars === 2
        ? "Nicely Done"
        : stars === 1
          ? "Respectable"
          : "It'll Do";

  const mathematicallyOptimal = complete && yourUnits === optimalUnits;

  const breakdownLines = optimum.breakdown.map((b) => {
    const it = itemMap.get(b.itemId);
    const name = it?.label ?? b.itemId;
    if (b.nestedIn) {
      const host = itemMap.get(b.nestedIn);
      return `${name}: 0u (nested in ${host?.label ?? b.nestedIn}, saved ${b.savedUnits ?? 0}u)`;
    }
    return `${name}: ${b.units}u`;
  });

  const proof: OptimalProof = {
    yourUnits,
    optimalUnits,
    efficiencyPct,
    assignmentsChecked: optimum.assignmentsChecked,
    breakdownLines,
    certificate: `Verified across ${optimum.assignmentsChecked} orientation & nesting configurations — ${optimalUnits - 1} units is mathematically impossible.`,
    deltaTips: buildDeltaTips(placements, optimum, itemMap),
    witness: optimum.witness,
  };

  return {
    complete,
    placedCount,
    totalItems,
    leftoverCount,
    yourUnits,
    optimalUnits,
    efficiencyPct,
    basePoints,
    nestingCount,
    nestingBonus,
    creviceItemIds,
    creviceBonus,
    matchingSets,
    setBonus,
    earlyWashPenalty,
    totalPoints,
    stars,
    rank,
    mathematicallyOptimal,
    proof,
  };
}
