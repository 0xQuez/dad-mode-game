import { describe, expect, it } from "vitest";
import { dadFrameSrc, loopFrameIndex } from "./dadLoop.ts";

describe("dad frame loop", () => {
  it("holds frame 0 at the start and advances at 12 fps", () => {
    expect(loopFrameIndex(0)).toBe(0);
    expect(loopFrameIndex(83)).toBe(0);
    expect(loopFrameIndex(84)).toBe(1);
    expect(loopFrameIndex(1000)).toBe(12);
  });

  it("wraps from frame 119 back to frame 0", () => {
    expect(loopFrameIndex(9917)).toBe(119);
    expect(loopFrameIndex(10000)).toBe(0);
  });

  it("names frames dad_000 through dad_119", () => {
    expect(dadFrameSrc(0)).toBe("/assets/lobby/dad/dad_000.webp");
    expect(dadFrameSrc(119)).toBe("/assets/lobby/dad/dad_119.webp");
  });
});
