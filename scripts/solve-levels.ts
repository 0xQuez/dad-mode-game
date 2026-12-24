import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { GRID_LEVELS } from "../src/engine/grid/levels.ts";
import { solveLevel } from "../src/engine/grid/solver.ts";
import type { LevelOptimum } from "../src/engine/grid/types.ts";

const __dirname = dirname(fileURLToPath(import.meta.url));
const outPath = resolve(__dirname, "../src/engine/generated/levelOptima.json");

// Precompute exact optima for active (non-comingSoon) levels — Level 1 for this phase.
const activeLevels = GRID_LEVELS.filter((l) => !l.comingSoon);
const optima: Record<string, LevelOptimum> = {};

for (const level of activeLevels) {
  const t0 = performance.now();
  const res = solveLevel(level);
  const dt = (performance.now() - t0).toFixed(1);
  if (!res.sat) {
    throw new Error(`Level "${level.id}" has no feasible packing!`);
  }
  // Verify UNSAT at A* - 1
  const proof = solveLevel(level, { maxUnits: res.optimum.optimalUnits - 1 });
  if (proof.sat) {
    throw new Error(
      `Optimality proof failed for "${level.id}": found ${proof.optimum.optimalUnits} < ${res.optimum.optimalUnits}`,
    );
  }
  optima[level.id] = res.optimum;
  console.log(
    `[solve-levels] ${level.id}: A* = ${res.optimum.optimalUnits} units (checked ${res.optimum.assignmentsChecked} assignments, UNSAT at ${res.optimum.optimalUnits - 1} in ${dt} ms)`,
  );
}

mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, JSON.stringify(optima, null, 2) + "\n", "utf8");
console.log(`[solve-levels] Wrote ${outPath}`);
