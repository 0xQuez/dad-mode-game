import { useEffect, useState } from "react";
import { LOBBY_BG, LOBBY_DAD_SHADOW, LOBBY_LOGO } from "./lobbyConfig.ts";

export interface StageBox {
  width: number;
  height: number;
  left: number;
  top: number;
}

export interface LobbyLayout extends StageBox {
  /** Logo center, in stage pixels from the top of the painting. */
  logoCenterPx: number;
  buttonTop: number;
  buttonHeight: number;
}

export interface SafeArea {
  top: number;
  bottom: number;
}

/** Slim start pill, including the 5px gold lip. */
export const LOBBY_START_BUTTON = {
  heightPx: 56,
  bottomGapPx: 12,
  bootClearancePx: 22,
} as const;

export const LOBBY_LOGO_METRICS = {
  halfHeightPx: 64,
  minTopPadPx: 22,
} as const;

export function measureStageBox(vw: number, vh: number): StageBox {
  const bgAspect = LOBBY_BG.width / LOBBY_BG.height;
  const viewAspect = vw / Math.max(1, vh);
  const cover = viewAspect < 0.72;
  let width: number;
  let height: number;
  if (cover) {
    if (viewAspect > bgAspect) {
      width = vw;
      height = vw / bgAspect;
    } else {
      height = vh;
      width = vh * bgAspect;
    }
  } else {
    height = vh;
    width = vh * bgAspect;
    if (width > vw) {
      width = vw;
      height = vw / bgAspect;
    }
  }
  const left = (vw - width) / 2;
  const top = cover ? (vh - height) * 0.42 : (vh - height) / 2;
  return { width, height, left, top };
}

function shadowBottomPx(stage: StageBox): number {
  const shadowBottomBg = LOBBY_DAD_SHADOW.centerY + LOBBY_DAD_SHADOW.radiusY;
  return stage.top + (shadowBottomBg / LOBBY_BG.height) * stage.height;
}

/**
 * Cover-fit the painting, then lift it just enough that Dad's boots and
 * contact shadow sit above the start button. The logo is then clamped so
 * DAD stays below the top edge and the iOS status bar.
 */
export function layoutLobby(vw: number, vh: number, safe: SafeArea = { top: 0, bottom: 0 }): LobbyLayout {
  const stage = measureStageBox(vw, vh);
  const buttonBottomGap = Math.max(LOBBY_START_BUTTON.bottomGapPx, safe.bottom + 8);
  const buttonTop = vh - buttonBottomGap - LOBBY_START_BUTTON.heightPx;
  const clearLine = buttonTop - LOBBY_START_BUTTON.bootClearancePx;
  const lift = Math.max(0, shadowBottomPx(stage) - clearLine);
  const top = stage.top - lift;

  const preferredCenter = (LOBBY_LOGO.zoneTopPx + LOBBY_LOGO.zoneBottomPx) / 2;
  const preferredScreen = top + (preferredCenter / LOBBY_BG.height) * stage.height;
  const minScreen =
    Math.max(LOBBY_LOGO_METRICS.minTopPadPx, safe.top + 10) + LOBBY_LOGO_METRICS.halfHeightPx;
  const logoScreen = Math.max(preferredScreen, minScreen);
  const logoCenterPx = ((logoScreen - top) / Math.max(1, stage.height)) * LOBBY_BG.height;

  return {
    width: stage.width,
    height: stage.height,
    left: stage.left,
    top,
    logoCenterPx,
    buttonTop,
    buttonHeight: LOBBY_START_BUTTON.heightPx,
  };
}

function readSafeArea(): SafeArea {
  if (typeof document === "undefined") return { top: 0, bottom: 0 };
  const styles = getComputedStyle(document.documentElement);
  return {
    top: Number.parseFloat(styles.getPropertyValue("--safe-top")) || 0,
    bottom: Number.parseFloat(styles.getPropertyValue("--safe-bottom")) || 0,
  };
}

export function useLobbyLayout(): LobbyLayout {
  const [layout, setLayout] = useState<LobbyLayout>({
    width: 0,
    height: 0,
    left: 0,
    top: 0,
    logoCenterPx: (LOBBY_LOGO.zoneTopPx + LOBBY_LOGO.zoneBottomPx) / 2,
    buttonTop: 0,
    buttonHeight: LOBBY_START_BUTTON.heightPx,
  });

  useEffect(() => {
    const update = () => {
      const vw = window.visualViewport?.width ?? window.innerWidth;
      const vh = window.visualViewport?.height ?? window.innerHeight;
      setLayout(layoutLobby(vw, vh, readSafeArea()));
    };
    update();
    window.addEventListener("resize", update);
    window.visualViewport?.addEventListener("resize", update);
    return () => {
      window.removeEventListener("resize", update);
      window.visualViewport?.removeEventListener("resize", update);
    };
  }, []);

  return layout;
}

/** Screen Y of a background-pixel row on the current stage. */
export function stageY(stage: StageBox, bgY: number): number {
  return stage.top + (bgY / LOBBY_BG.height) * stage.height;
}
