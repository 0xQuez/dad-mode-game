import { describe, expect, it } from "vitest";
import { GRID_LEVELS } from "../engine/grid/index.ts";
import { groupDirtyDishes } from "./trayModel.ts";

describe("groupDirtyDishes (sink inventory tray model)", () => {
  const level1 = GRID_LEVELS[0];

  it("groups Level 1's 6 dishes into 4 ordered types with exact counts", () => {
    const groups = groupDirtyDishes(level1.items, "top");
    expect(groups.map((g) => ({ label: g.label, count: g.count }))).toEqual([
      { label: "Small plate", count: 3 },
      { label: "Saucepan", count: 1 },
      { label: "Bowl", count: 1 },
      { label: "Spatula", count: 1 },
    ]);
  });

  it("drops count as dishes are placed and removes a group when its count reaches 0", () => {
    const afterOnePlate = level1.items.filter((i) => i.id !== "s1");
    const g1 = groupDirtyDishes(afterOnePlate, "top");
    expect(g1.find((g) => g.archetype === "smallPlate")?.count).toBe(2);
    expect(g1).toHaveLength(4);

    const afterAllPlates = level1.items.filter((i) => i.archetype !== "smallPlate");
    const g2 = groupDirtyDishes(afterAllPlates, "top");
    expect(g2.find((g) => g.archetype === "smallPlate")).toBeUndefined();
    expect(g2.map((g) => g.label)).toEqual(["Saucepan", "Bowl", "Spatula"]);
  });

  it("flags rack-restricted dishes as wrongRack when viewing an incompatible rack", () => {
    const onTop = groupDirtyDishes(level1.items, "top");
    const panOnTop = onTop.find((g) => g.archetype === "saucepan")!;
    expect(panOnTop.rackTag).toBe("Bottom only");
    expect(panOnTop.wrongRack).toBe(true);

    const onBottom = groupDirtyDishes(level1.items, "bottom");
    const panOnBottom = onBottom.find((g) => g.archetype === "saucepan")!;
    expect(panOnBottom.rackTag).toBe("Bottom only");
    expect(panOnBottom.wrongRack).toBe(false);

    const plateOnTop = onTop.find((g) => g.archetype === "smallPlate")!;
    expect(plateOnTop.rackTag).toBeNull();
    expect(plateOnTop.wrongRack).toBe(false);
  });

  it("returns an empty list when all dishes are loaded", () => {
    expect(groupDirtyDishes([], "top")).toEqual([]);
  });
});
