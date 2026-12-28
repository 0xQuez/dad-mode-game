import { describe, expect, it } from "vitest";
import lobbySource from "./StartLobby.tsx?raw";
import configSource from "./lobbyConfig.ts?raw";

describe("painted start lobby", () => {
  it("uses the illustrated background and layered Dad assets", () => {
    expect(configSource).toMatch(/bg-kitchen\.webp/);
    expect(configSource).toMatch(/dad-head\.webp/);
    expect(configSource).toMatch(/dad-body\.webp/);
    expect(lobbySource).toMatch(/lobby-dad-head/);
    expect(lobbySource).toMatch(/lobby-dad-body/);
  });

  it("does not mount a WebGL canvas on the start screen", () => {
    expect(lobbySource).not.toMatch(/<Canvas/);
    expect(lobbySource).not.toMatch(/@react-three\/fiber/);
  });
});
