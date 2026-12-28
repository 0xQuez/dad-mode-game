import { useEffect, useMemo, useState } from "react";
import {
  LOBBY_ASSETS,
  LOBBY_BG,
  LOBBY_DAD,
  LOBBY_PENDANTS,
  LOBBY_STEAM,
  bgPct,
  dadWidthPx,
} from "./lobbyConfig.ts";

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function useStageBox() {
  const [box, setBox] = useState({ width: 0, height: 0, left: 0, top: 0, scale: 1, cover: true });

  useEffect(() => {
    const update = () => {
      const vw = window.visualViewport?.width ?? window.innerWidth;
      const vh = window.visualViewport?.height ?? window.innerHeight;
      const bgAspect = LOBBY_BG.width / LOBBY_BG.height;
      const viewAspect = vw / Math.max(1, vh);
      // Portrait phones: cover, anchored so the sink / Dad band stays centered.
      // Wider screens: letterbox the 9:16 painting over a blurred fill.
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
      // Cover crop: bias slightly downward so the sink and Dad stay in frame
      // and the plain wall still holds the logo.
      const top = cover ? (vh - height) * 0.42 : (vh - height) / 2;
      setBox({ width, height, left, top, scale: width / LOBBY_BG.width, cover });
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

export function StartLobby() {
  const stage = useStageBox();
  const reduced = useMemo(() => prefersReducedMotion(), []);
  const [ready, setReady] = useState(false);
  const [hmm, setHmm] = useState(false);
  const layered = Boolean(LOBBY_ASSETS.dadHead && LOBBY_ASSETS.dadBody);

  useEffect(() => {
    let cancelled = false;
    const urls = [LOBBY_ASSETS.background, LOBBY_ASSETS.dadHead, LOBBY_ASSETS.dadBody, LOBBY_ASSETS.steam];
    Promise.all(
      urls.map(
        (src) =>
          new Promise<void>((resolve) => {
            const img = new Image();
            img.onload = () => resolve();
            img.onerror = () => resolve();
            img.src = src;
          }),
      ),
    ).then(() => {
      if (!cancelled) setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (reduced || !layered) return;
    let alive = true;
    let timer = 0;
    const schedule = () => {
      const wait = 6000 + Math.random() * 2000;
      timer = window.setTimeout(() => {
        if (!alive) return;
        setHmm(true);
        timer = window.setTimeout(() => {
          if (!alive) return;
          setHmm(false);
          schedule();
        }, 600);
      }, wait);
    };
    schedule();
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [layered, reduced]);

  const dadW = dadWidthPx();
  const pivotX = `${((LOBBY_DAD.headPivotX / LOBBY_DAD.frameW) * 100).toFixed(2)}%`;
  const pivotY = `${((LOBBY_DAD.headPivotY / LOBBY_DAD.frameH) * 100).toFixed(2)}%`;

  return (
    <div
      data-start-lobby="true"
      className={`lobby-root${ready ? " is-ready" : ""}${reduced ? " is-reduced" : ""}`}
    >
      <div
        className="lobby-blur"
        style={{ backgroundImage: `url(${LOBBY_ASSETS.background})` }}
        aria-hidden="true"
      />
      <div
        className="lobby-stage"
        style={{
          width: stage.width || "100%",
          height: stage.height || "100%",
          left: stage.left,
          top: stage.top,
        }}
      >
        <img
          className="lobby-bg"
          src={LOBBY_ASSETS.background}
          alt=""
          draggable={false}
        />

        {LOBBY_PENDANTS.map((p) => (
          <span
            key={`${p.x}-${p.y}`}
            className="lobby-pendant-glow"
            style={{
              left: bgPct(p.x, "x"),
              top: bgPct(p.y, "y"),
              width: bgPct(p.sizePx, "x"),
              height: bgPct(p.sizePx, "x"),
            }}
          />
        ))}

        <img
          className="lobby-steam"
          src={LOBBY_ASSETS.steam}
          alt=""
          draggable={false}
          style={{
            width: bgPct(LOBBY_STEAM.widthPx, "x"),
            left: bgPct(LOBBY_STEAM.anchorX - LOBBY_STEAM.widthPx * LOBBY_STEAM.tailXRatio, "x"),
            top: bgPct(LOBBY_STEAM.anchorY - LOBBY_STEAM.heightPx, "y"),
            ["--steam-rise" as string]: `${-LOBBY_STEAM.risePx * (stage.scale || 1)}px`,
          }}
        />

        <div
          className={`lobby-dad${hmm ? " is-hmm" : ""}`}
          style={{
            left: bgPct(LOBBY_DAD.leftPx, "x"),
            top: bgPct(LOBBY_DAD.topPx, "y"),
            width: bgPct(dadW, "x"),
            height: bgPct(LOBBY_DAD.heightPx, "y"),
          }}
        >
          <div className="lobby-dad-rig">
            {layered ? (
              <>
                <img
                  className="lobby-dad-head"
                  src={LOBBY_ASSETS.dadHead}
                  alt=""
                  draggable={false}
                  style={{ transformOrigin: `${pivotX} ${pivotY}` }}
                />
                <img className="lobby-dad-body" src={LOBBY_ASSETS.dadBody} alt="" draggable={false} />
              </>
            ) : (
              <img className="lobby-dad-full" src={LOBBY_ASSETS.dad} alt="" draggable={false} />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
