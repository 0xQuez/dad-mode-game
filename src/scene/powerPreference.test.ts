import { describe, expect, it } from "vitest";
import sceneSource from "./GridDishwasherScene.tsx?raw";

/** The props of the main game <Canvas> in GridDishwasherScene (the last <Canvas in the file). */
function mainCanvasProps(source: string): string {
  const start = source.lastIndexOf("<Canvas");
  expect(start).toBeGreaterThan(-1);
  const end = source.indexOf(">", start);
  return source.slice(start, end);
}

describe("perf: GPU power preference", () => {
  it("asks for the browser default GPU power preference instead of high-performance", () => {
    // react-three-fiber defaults powerPreference to "high-performance" when it is omitted,
    // so the default has to be requested explicitly.
    const props = mainCanvasProps(sceneSource);
    expect(props).not.toMatch(/high-performance/);
    expect(props).toMatch(/powerPreference:\s*["']default["']/);
  });
});
