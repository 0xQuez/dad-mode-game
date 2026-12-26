import { describe, expect, it } from "vitest";
import sceneSource from "./GridDishwasherScene.tsx?raw";

/** The props of the main game <Canvas> in GridDishwasherScene (the last <Canvas in the file). */
function mainCanvasProps(source: string): string {
  const start = source.lastIndexOf("<Canvas");
  expect(start).toBeGreaterThan(-1);
  const end = source.indexOf(">", start);
  return source.slice(start, end);
}

describe("perf: device pixel ratio cap", () => {
  it("caps the main canvas dpr at 1.5 so HiDPI screens do not render 4x the pixels", () => {
    const props = mainCanvasProps(sceneSource);
    const m = props.match(/dpr=\{\[\s*([\d.]+)\s*,\s*([\d.]+)\s*\]\}/);
    expect(m, "main <Canvas> should set dpr={[min, max]}").not.toBeNull();
    expect(Number(m![2])).toBeLessThanOrEqual(1.5);
    expect(Number(m![1])).toBeGreaterThanOrEqual(1);
  });
});
