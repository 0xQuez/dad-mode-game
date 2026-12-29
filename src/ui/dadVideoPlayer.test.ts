import { describe, expect, it } from "vitest";
import { DAD_VIDEO } from "./dadVideoPlayer.ts";
import playerSource from "./dadVideoPlayer.ts?raw";

describe("packed dad video", () => {
  it("loads the versioned 24 fps loop and still", () => {
    expect(DAD_VIDEO.src).toBe("/lobby/v10/dad-packed.mp4");
    expect(DAD_VIDEO.poster).toBe("/lobby/v10/dad-still.webp");
    expect(DAD_VIDEO.fps).toBe(24);
    expect(DAD_VIDEO.contentWidth).toBe(520);
    expect(DAD_VIDEO.contentHeight).toBe(1047);
  });

  it("composites straight color and does not un-premultiply it", () => {
    expect(playerSource).toMatch(/straight \* alpha/);
    expect(playerSource).not.toMatch(/premul \/ alpha/);
    expect(playerSource).not.toMatch(/getImageData/);
  });
});
