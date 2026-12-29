import { describe, expect, it } from "vitest";
import { LOBBY_BG, LOBBY_DAD_SHADOW } from "./lobbyConfig.ts";
import { LOBBY_LOGO_METRICS, LOBBY_START_BUTTON, layoutLobby, stageY } from "./lobbyStage.ts";

function shadowBottom(layout: ReturnType<typeof layoutLobby>): number {
  return stageY(layout, LOBBY_DAD_SHADOW.centerY + LOBBY_DAD_SHADOW.radiusY);
}

describe("lobby framing", () => {
  it.each([
    [390, 664],
    [390, 844],
  ])("keeps Dad's boots above Tap to start at %ix%i", (vw, vh) => {
    const layout = layoutLobby(vw, vh);
    expect(shadowBottom(layout) + LOBBY_START_BUTTON.bootClearancePx).toBeLessThanOrEqual(layout.buttonTop + 0.5);
    expect(layout.buttonTop + layout.buttonHeight).toBeLessThanOrEqual(vh - LOBBY_START_BUTTON.bottomGapPx + 0.5);
  });

  it.each([
    [390, 664],
    [390, 844],
  ])("keeps DAD below the top edge at %ix%i", (vw, vh) => {
    const layout = layoutLobby(vw, vh);
    const logoTop = stageY(layout, layout.logoCenterPx) - LOBBY_LOGO_METRICS.halfHeightPx;
    expect(logoTop).toBeGreaterThanOrEqual(LOBBY_LOGO_METRICS.minTopPadPx - 0.5);
    expect(layout.logoCenterPx).toBeGreaterThan(0);
    expect(layout.logoCenterPx).toBeLessThan(LOBBY_BG.height);
  });
});
