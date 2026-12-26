import { describe, expect, it } from "vitest";
import sceneSource from "./GridDishwasherScene.tsx?raw";

describe("perf: shadow map", () => {
  it("turns off automatic shadow-map redraws and redraws on demand instead", () => {
    expect(sceneSource).toMatch(/shadowMap\.autoUpdate\s*=\s*false/);
    expect(sceneSource).toMatch(/shadowMap\.needsUpdate\s*=\s*true/);
  });

  it("does not cast shadows from the thin rack prongs", () => {
    const prong = sceneSource.match(/<mesh position=\{\[0, p\.h \/ 2, 0\]\}[^>]*>/);
    expect(prong, "prong cylinder mesh").not.toBeNull();
    expect(prong![0]).not.toMatch(/castShadow/);
  });
});
