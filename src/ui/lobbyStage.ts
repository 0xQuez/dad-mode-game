import { useEffect, useState } from "react";
import { LOBBY_BG } from "./lobbyConfig.ts";

export interface StageBox {
  width: number;
  height: number;
  left: number;
  top: number;
}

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

export function useStageBox(): StageBox {
  const [box, setBox] = useState<StageBox>({ width: 0, height: 0, left: 0, top: 0 });

  useEffect(() => {
    const update = () => {
      const vw = window.visualViewport?.width ?? window.innerWidth;
      const vh = window.visualViewport?.height ?? window.innerHeight;
      setBox(measureStageBox(vw, vh));
    };
    update();
    window.addEventListener("resize", update);
    window.visualViewport?.addEventListener("resize", update);
    return () => {
      window.removeEventListener("resize", update);
      window.visualViewport?.removeEventListener("resize", update);
    };
  }, []);

  return box;
}

/** Screen Y of a background-pixel row on the current stage. */
export function stageY(stage: StageBox, bgY: number): number {
  return stage.top + (bgY / LOBBY_BG.height) * stage.height;
}
