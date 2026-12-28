import { describe, expect, it } from "vitest";
import { dadFrameSrc, loopFrameIndex } from "./dadLoop.ts";

describe("dad frame loop", () => {
  it("holds frame 0 at the start and advances at 15 fps", () => {
    expect(loopFrameIndex(0)).toBe(0);
    expect(loopFrameIndex(66)).toBe(0);
    expect(loopFrameIndex(67)).toBe(1);
    expect(loopFrameIndex(1000)).toBe(15);
  });

  it("wraps from frame 149 back to frame 0", () => {
    expect(loopFrameIndex(9934)).toBe(149);
    expect(loopFrameIndex(10000)).toBe(0);
  });

  it("names frames dad_000 through dad_149", () => {
    expect(dadFrameSrc(0)).toBe("/assets/lobby/dad/dad_000.webp");
    expect(dadFrameSrc(149)).toBe("/assets/lobby/dad/dad_149.webp");
  });
});
