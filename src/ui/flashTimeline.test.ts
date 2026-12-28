import { describe, expect, it } from "vitest";
import {
  FLASH_IN_MS,
  FLASH_TOTAL_MS,
  flashFinished,
  flashOpacity,
  flashReachedPeak,
} from "./flashTimeline.ts";

describe("start flash timeline", () => {
  it("eases in to full white, holds, then eases out", () => {
    expect(flashOpacity(0)).toBe(0);
    expect(flashOpacity(FLASH_IN_MS / 2)).toBeGreaterThan(0);
    expect(flashOpacity(FLASH_IN_MS / 2)).toBeLessThan(1);
    expect(flashOpacity(FLASH_IN_MS)).toBe(1);
    expect(flashReachedPeak(FLASH_IN_MS)).toBe(true);
    expect(flashOpacity(FLASH_TOTAL_MS)).toBe(0);
    expect(flashFinished(FLASH_TOTAL_MS)).toBe(true);
  });
});
