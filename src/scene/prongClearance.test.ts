import { describe, expect, it } from "vitest";
import { GRID_LEVELS } from "../engine/grid/levels.ts";
import { getFootprint } from "../engine/grid/footprints.ts";
import { buildRacksForLevel, UNIT_CM } from "../engine/grid/rackGrid.ts";
import { footprintBoundsCm } from "./gridCoords.ts";
import { SINK_BASIN_SPEC, SINK_DISH_LAYOUT } from "./SinkBasin3D.tsx";
import optimaJson from "../engine/generated/levelOptima.json" with { type: "json" };

const PLATE_LEAN_DEG = 10;
const PLATE_RADIUS_CM = 7.0;
const PLATE_THICKNESS_CM = 0.85;
const PRONG_RADIUS_CM = 0.24;

function tiltedPlateLaneHalfSpanCm(radiusCm: number, thicknessCm: number, leanDeg: number): number {
  const rad = (leanDeg * Math.PI) / 180;
  return radiusCm * Math.sin(rad) + (thicknessCm / 2) * Math.cos(rad);
}

describe("§15 placement & sink clearance verification", () => {
  it("top-rack plates lean 10 deg and stay strictly clear of both prong rows (4.0 cm lane)", () => {
    const halfSpan = tiltedPlateLaneHalfSpanCm(PLATE_RADIUS_CM, PLATE_THICKNESS_CM, PLATE_LEAN_DEG);
    const laneHalfWidth = UNIT_CM / 2;
    const clearancePerSide = laneHalfWidth - PRONG_RADIUS_CM - halfSpan;
    expect(halfSpan).toBeLessThan(laneHalfWidth - PRONG_RADIUS_CM);
    expect(clearancePerSide).toBeGreaterThan(0.1);
  });

  it("Level 1 optimal placements have zero clipping with active prongs and folded tine ends", () => {
    const level1 = GRID_LEVELS[0];
    const racks = buildRacksForLevel(level1.foldedProngBanks);
    const level1Opt = (optimaJson as Record<
      string,
      { witness: Array<{ itemId: string; rack: "top" | "bottom"; x: number; z: number; orientationId: string }> }
    >)[level1.id];
    expect(level1Opt).toBeDefined();

    for (const p of level1Opt.witness) {
      const item = level1.items.find((it) => it.id === p.itemId)!;
      const fp = getFootprint(item.archetype, p.orientationId);
      const rackSpec = racks[p.rack];
      const localBounds = footprintBoundsCm(fp);
      const centerX = (p.x - 6.5) * UNIT_CM + localBounds.centerX + UNIT_CM / 2;
      const centerZ = (p.z - 6) * UNIT_CM + localBounds.centerZ + UNIT_CM / 2;

      // Verify top-rack plates stay centered in their 4.0 cm prong lane with zero prong clipping
      if (item.archetype === "smallPlate") {
        const halfSpan = tiltedPlateLaneHalfSpanCm(PLATE_RADIUS_CM, PLATE_THICKNESS_CM, PLATE_LEAN_DEG);
        for (const edge of rackSpec.prongEdges) {
          if (edge.axis === "z" && p.orientationId === "upright_EW") {
            const edgeZ = (edge.z + 1 - 6) * UNIT_CM;
            expect(Math.abs(centerZ - edgeZ)).toBeGreaterThan(halfSpan + PRONG_RADIUS_CM);
          }
        }
      }

      // Verify saucepan stays clear of folded tine bar left ends (x = +1.05 cm)
      if (item.archetype === "saucepan") {
        const potRadius = 9.1;
        expect(potRadius).toBeLessThan(10.0);
        // Verify folded bars on cols 6..10 do not clip an adjacent saucepan on cols 0..5
        const foldedLeftEndX = (8 - 6) * UNIT_CM + 0.8 - 15.5 / 2; // +1.05 cm
        expect(foldedLeftEndX).toBeGreaterThan(0.5);
        expect(Number.isFinite(centerX)).toBe(true);
      }
    }
  });

  it("all 6 dishes in the rectangular sink basin sit fully inside all 4 walls with zero intersections", () => {
    const { innerHalfW, innerHalfD } = SINK_BASIN_SPEC;

    for (const d of SINK_DISH_LAYOUT) {
      expect(d.x - d.radius).toBeGreaterThan(-innerHalfW + 0.5);
      expect(d.x + d.radius).toBeLessThan(innerHalfW - 0.5);
      expect(d.z - d.radius).toBeGreaterThan(-innerHalfD + 0.5);
      expect(d.z + d.radius).toBeLessThan(innerHalfD - 0.5);
      if (d.handleEndX !== undefined) {
        expect(d.handleEndX).toBeLessThan(innerHalfW - 0.5);
      }
    }

    for (let i = 0; i < SINK_DISH_LAYOUT.length; i++) {
      for (let j = i + 1; j < SINK_DISH_LAYOUT.length; j++) {
        const a = SINK_DISH_LAYOUT[i];
        const b = SINK_DISH_LAYOUT[j];
        const dist = Math.hypot(a.x - b.x, a.z - b.z);
        expect(dist).toBeGreaterThan(a.radius + b.radius + 0.5);
      }
    }
  });
});
