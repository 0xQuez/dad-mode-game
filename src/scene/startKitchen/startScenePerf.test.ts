import { describe, expect, it } from "vitest";
import sceneSource from "../StartKitchenScene.tsx?raw";

describe("perf: start kitchen canvas", () => {
  it("caps dpr at 1.5 and asks for the default GPU power preference", () => {
    expect(sceneSource).toMatch(/dpr=\{\[\s*1\s*,\s*1\.5\s*\]\}/);
    expect(sceneSource).toMatch(/powerPreference:\s*["']default["']/);
    expect(sceneSource).not.toMatch(/high-performance/);
  });

  it("does not enable real-time shadows on the lobby canvas", () => {
    expect(sceneSource).toMatch(/shadows=\{false\}/);
  });
});
