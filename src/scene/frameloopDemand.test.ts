import { describe, expect, it } from "vitest";
import sceneSource from "./GridDishwasherScene.tsx?raw";
import dishSource from "./GridDishMesh.tsx?raw";

/** The props of the main game <Canvas> in GridDishwasherScene (the last <Canvas in the file). */
function mainCanvasProps(source: string): string {
  const start = source.lastIndexOf("<Canvas");
  expect(start).toBeGreaterThan(-1);
  return source.slice(start, source.indexOf(">", start));
}

describe("perf: demand frameloop", () => {
  it("renders the main canvas only on demand", () => {
    expect(mainCanvasProps(sceneSource)).toMatch(/frameloop=["']demand["']/);
  });

  it("keeps animating by requesting follow-up frames with invalidate()", () => {
    // Camera/rack rig, door, spray arm, ghost dish pulse, ghost pad pulse, blocked wobble.
    const calls =
      (sceneSource.match(/\.invalidate\(\)/g) ?? []).length +
      (dishSource.match(/\.invalidate\(\)/g) ?? []).length;
    expect(calls).toBeGreaterThanOrEqual(6);
  });

  it("snaps lerps onto their targets so the loop can go idle", () => {
    expect(sceneSource).toMatch(/function lerpSnap\(/);
    expect(sceneSource).toMatch(/function lerpSnapVec\(/);
  });
});
