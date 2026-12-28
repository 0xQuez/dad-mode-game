import { describe, expect, it } from "vitest";
import lobbySource from "./StartLobby.tsx?raw";
import configSource from "./lobbyConfig.ts?raw";
import screenSource from "./StartScreen.tsx?raw";

describe("painted start lobby", () => {
  it("uses the illustrated background, banner, and pose frames", () => {
    expect(configSource).toMatch(/bg-kitchen\.webp/);
    expect(configSource).toMatch(/banner\.webp/);
    expect(configSource).toMatch(/pose-sip\.webp/);
    expect(configSource).toMatch(/pose-scroll-b\.webp/);
    expect(lobbySource).toMatch(/lobby-dad-frame/);
    expect(lobbySource).toMatch(/lobby-banner/);
    expect(lobbySource).toMatch(/lobby-dad-shadow/);
    expect(lobbySource).toMatch(/DAD MODE/);
  });

  it("does not mount a WebGL canvas, steam, or the old back-view Dad", () => {
    expect(lobbySource).not.toMatch(/<Canvas/);
    expect(lobbySource).not.toMatch(/@react-three\/fiber/);
    expect(lobbySource).not.toMatch(/lobby-steam/);
    expect(configSource).not.toMatch(/steam\.webp/);
    expect(configSource).not.toMatch(/dad\.webp/);
    expect(screenSource).not.toMatch(/dad-word/);
  });
});
