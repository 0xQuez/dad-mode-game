import { describe, expect, it } from "vitest";
import lobbySource from "./StartLobby.tsx?raw";
import playerSource from "./dadVideoPlayer.ts?raw";
import configSource from "./lobbyConfig.ts?raw";
import screenSource from "./StartScreen.tsx?raw";
// Vitest runs in Node; the app tsconfig does not include Node types.
// @ts-ignore -- CSS ?raw imports resolve to an empty string in this Vitest setup.
import { readFileSync } from "node:fs";

const cssSource = readFileSync(new URL("../index.css", import.meta.url), "utf8");

describe("painted start lobby", () => {
  it("plays the packed Dad video on a WebGL canvas", () => {
    expect(configSource).toMatch(/\/lobby\/\$\{LOBBY_ASSET_VERSION\}\/bg-kitchen\.webp/);
    expect(configSource).not.toMatch(/\/assets\/lobby\//);
    expect(playerSource).toMatch(/\/lobby\/v11\/dad-packed\.mp4/);
    expect(playerSource).not.toMatch(/\/lobby\/v10\//);
    expect(playerSource).toMatch(/getContext\("webgl"/);
    expect(playerSource).not.toMatch(/getImageData/);
    expect(lobbySource).toMatch(/lobby-dad-canvas/);
    expect(lobbySource).toMatch(/playDadVideo/);
    expect(lobbySource).toMatch(/lobby-dad-shadow/);
    expect(lobbySource).toMatch(/DAD MODE/);
    expect(lobbySource).not.toMatch(/setFrame/);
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

  it("shows either the still or the canvas, never both", () => {
    expect(cssSource).toMatch(/\.lobby-dad\[data-dad-playback="playing"\]\s+\.lobby-dad-poster\s*\{[^}]*display:\s*none/);
    expect(cssSource).toMatch(/\.lobby-dad\[data-dad-playback="still"\]\s+\.lobby-dad-canvas\s*\{[^}]*visibility:\s*hidden/);
    expect(lobbySource).toMatch(/playing && !fallback \? "playing" : "still"/);
    expect(lobbySource).toMatch(/data-dad-playback=\{playback\}/);
    expect(lobbySource).toMatch(/setPlaying\(false\)/);
  });
});
