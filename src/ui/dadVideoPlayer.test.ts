import { describe, expect, it } from "vitest";
import { DAD_VIDEO } from "./dadVideoPlayer.ts";
import playerSource from "./dadVideoPlayer.ts?raw";

describe("packed dad video", () => {
  it("loads the versioned packed loop and still", () => {
    expect(DAD_VIDEO.src).toBe("/lobby/v11/dad-packed.mp4");
    expect(DAD_VIDEO.poster).toBe("/lobby/v11/dad-still.webp");
    expect(DAD_VIDEO.contentWidth).toBe(520);
    expect(DAD_VIDEO.contentHeight).toBe(1047);
  });

  it("does not time the loop from a hardcoded frame rate", () => {
    expect(playerSource).not.toMatch(/fps:\s*24/);
    expect(playerSource).not.toMatch(/DAD_VIDEO\.fps/);
    expect(playerSource).toMatch(/video\.ended/);
  });

  it("composites straight color and does not un-premultiply it", () => {
    expect(playerSource).toMatch(/straight \* alpha/);
    expect(playerSource).not.toMatch(/premul \/ alpha/);
    expect(playerSource).not.toMatch(/getImageData/);
  });
});
