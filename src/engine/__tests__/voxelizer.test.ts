import { describe, expect, it } from "vitest";
import { ARCHETYPES, ORIENTATIONS, getMask } from "../voxelizer";

describe("voxelizer", () => {
  it("covers all ten archetypes", () => {
    expect([...ARCHETYPES].sort()).toEqual(
      ["bakingSheet", "bowl", "dinnerPlate", "mug", "ramekin", "saucepan", "silverware", "skillet", "smallPlate", "tallGlass"].sort(),
    );
  });

  it("is deterministic and cached", () => {
    for (const a of ARCHETYPES)
      for (const o of ORIENTATIONS[a]) {
        const m1 = getMask(a, o.id);
        const m2 = getMask(a, o.id);
        expect(m2).toBe(m1);
        expect(m1.shellCount).toBeGreaterThan(0);
        expect(m1.min[1]).toBe(0); // rests on y = 0
      }
  });

  it("shell and cavity never overlap", () => {
    for (const a of ARCHETYPES)
      for (const o of ORIENTATIONS[a]) {
        const m = getMask(a, o.id);
        const shell = new Set<string>();
        for (let n = 0; n < m.shell.length; n += 3) shell.add(`${m.shell[n]},${m.shell[n + 1]},${m.shell[n + 2]}`);
        for (let n = 0; n < m.cavity.length; n += 3)
          expect(shell.has(`${m.cavity[n]},${m.cavity[n + 1]},${m.cavity[n + 2]}`)).toBe(false);
      }
  });

  it("hollow vessels have cavities; flat plates, sheets and silverware do not", () => {
    expect(getMask("saucepan", "upsideDown").cavityCount).toBeGreaterThan(500);
    expect(getMask("bowl", "upsideDown").cavityCount).toBeGreaterThan(50);
    expect(getMask("mug", "upright").cavityCount).toBeGreaterThan(20);
    expect(getMask("dinnerPlate").cavityCount).toBe(0);
    expect(getMask("bakingSheet", "flat").cavityCount).toBe(0);
    expect(getMask("silverware").cavityCount).toBe(0);
  });

  it("a wall-tipped saucepan is a thin slice compared with lying flat", () => {
    expect(getMask("saucepan", "sideLeft").sizeCm[0]).toBeLessThan(getMask("saucepan", "upsideDown").sizeCm[0] / 2 + 1);
  });

  it("engine has zero Three.js imports", () => {
    const mods = import.meta.glob("../*.ts", { query: "?raw", import: "default", eager: true }) as Record<string, string>;
    expect(Object.keys(mods).length).toBeGreaterThanOrEqual(7);
    for (const [f, src] of Object.entries(mods)) {
      expect(src, f).not.toMatch(/from\s+["'](three|@react-three)/);
      expect(src, f).not.toMatch(/import\s+["'](three|@react-three)/);
    }
  });
});
