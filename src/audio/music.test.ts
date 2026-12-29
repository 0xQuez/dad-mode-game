import { describe, expect, it } from "vitest";
import { isMusicEnabled, isMusicPlaying, setMusicEnabled } from "./music.ts";

describe("lobby music toggle", () => {
  it("defaults to enabled and can be muted without starting playback", () => {
    expect(isMusicEnabled()).toBe(true);
    setMusicEnabled(false);
    expect(isMusicEnabled()).toBe(false);
    expect(isMusicPlaying()).toBe(false);
    setMusicEnabled(true);
    expect(isMusicEnabled()).toBe(true);
  });
});
