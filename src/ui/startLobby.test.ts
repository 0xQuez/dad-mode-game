import { describe, expect, it } from "vitest";
import lobbySource from "./StartLobby.tsx?raw";
import configSource from "./lobbyConfig.ts?raw";
import screenSource from "./StartScreen.tsx?raw";

describe("painted start lobby", () => {
  it("plays the designer frame loop on a canvas", () => {
    expect(configSource).toMatch(/\/lobby\/\$\{LOBBY_ASSET_VERSION\}\/bg-kitchen\.webp/);
    expect(configSource).toMatch(/LOBBY_ASSET_VERSION = "v9"/);
    expect(configSource).not.toMatch(/\/assets\/lobby\//);
    expect(lobbySource).toMatch(/lobby-dad-canvas/);
    expect(lobbySource).toMatch(/dadFrameSrc/);
    expect(lobbySource).toMatch(/lobby-dad-shadow/);
    expect(lobbySource).toMatch(/DAD MODE/);
  });

  it("does not mount a WebGL canvas, banner, steam, or the old pose crossfade", () => {
    expect(lobbySource).not.toMatch(/<Canvas/);
    expect(lobbySource).not.toMatch(/@react-three\/fiber/);
    expect(lobbySource).not.toMatch(/lobby-steam/);
    expect(lobbySource).not.toMatch(/lobby-banner/);
    expect(lobbySource).not.toMatch(/pose-sip/);
    expect(configSource).not.toMatch(/banner\.webp/);
    expect(configSource).not.toMatch(/steam\.webp/);
    expect(configSource).not.toMatch(/pose-hold/);
    expect(screenSource).not.toMatch(/dad-word/);
  });
});
