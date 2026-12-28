import { useEffect, useMemo, useState } from "react";
import {
  DAD_POSE_TIMELINE,
  poseAt,
  type DadPoseId,
} from "./dadPoseTimeline.ts";
import {
  LOBBY_ASSETS,
  LOBBY_BANNER,
  LOBBY_BG,
  LOBBY_DAD,
  LOBBY_DAD_SHADOW,
  LOBBY_PENDANTS,
  LOBBY_POSE_ASSETS,
  bgPct,
} from "./lobbyConfig.ts";

const POSE_IDS = Object.keys(LOBBY_POSE_ASSETS) as DadPoseId[];

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const decoded = img.decode ? img.decode().then(() => img).catch(() => img) : Promise.resolve(img);
      void decoded.then((ready) => resolve(ready));
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function useStageBox() {
  const [box, setBox] = useState({ width: 0, height: 0, left: 0, top: 0 });

  useEffect(() => {
    const update = () => {
      const vw = window.visualViewport?.width ?? window.innerWidth;
      const vh = window.visualViewport?.height ?? window.innerHeight;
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
      setBox({ width, height, left, top });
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
  const [frames, setFrames] = useState<Partial<Record<DadPoseId, string>>>({});
  const [pose, setPose] = useState<DadPoseId>(reduced ? "sip" : "hold");

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      loadImage(LOBBY_ASSETS.background),
      loadImage(LOBBY_ASSETS.banner),
      ...POSE_IDS.map(async (id) => [id, await loadImage(LOBBY_POSE_ASSETS[id])] as const),
    ]).then((results) => {
      if (cancelled) return;
      const loaded: Partial<Record<DadPoseId, string>> = {};
      for (const entry of results.slice(2) as [DadPoseId, HTMLImageElement | null][]) {
        if (entry[1]) loaded[entry[0]] = LOBBY_POSE_ASSETS[entry[0]];
      }
      setFrames(loaded);
      setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!ready || reduced) return;
    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const next = poseAt(DAD_POSE_TIMELINE, now - start, Boolean(frames.scrollB));
      setPose((prev) => (prev === next ? prev : next));
      raf = window.requestAnimationFrame(tick);
    };
    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [frames.scrollB, ready, reduced]);

  const activePose: DadPoseId = reduced ? "sip" : pose;
  /** Wood face of the beam, above the cups. Logo may overhang; that's fine. */
  const beamFaceCenterY = LOBBY_BANNER.topPx + 87;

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
        <img className="lobby-bg" src={LOBBY_ASSETS.background} alt="" draggable={false} />

        <img
          className="lobby-banner"
          src={LOBBY_ASSETS.banner}
          alt=""
          draggable={false}
          style={{
            top: bgPct(LOBBY_BANNER.topPx, "y"),
            height: bgPct(LOBBY_BANNER.heightPx, "y"),
          }}
        />

        <div
          className="lobby-title"
          style={{ top: bgPct(beamFaceCenterY, "y") }}
        >
          <div className="dad-word" aria-label="DAD MODE">
            DAD
          </div>
          <div className="mode-badge">MODE</div>
        </div>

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

        <span
          className="lobby-dad-shadow"
          style={{
            left: bgPct(LOBBY_DAD_SHADOW.centerX - LOBBY_DAD_SHADOW.widthPx / 2, "x"),
            top: bgPct(LOBBY_DAD_SHADOW.centerY - LOBBY_DAD_SHADOW.heightPx / 2, "y"),
            width: bgPct(LOBBY_DAD_SHADOW.widthPx, "x"),
            height: bgPct(LOBBY_DAD_SHADOW.heightPx, "y"),
          }}
        />

        <div
          className="lobby-dad"
          data-dad-pose={activePose}
          style={{
            left: bgPct(LOBBY_DAD.leftPx, "x"),
            top: bgPct(LOBBY_DAD.topPx, "y"),
            width: bgPct(LOBBY_DAD.widthPx, "x"),
            height: bgPct(LOBBY_DAD.heightPx, "y"),
          }}
        >
          <div className="lobby-dad-rig">
            {POSE_IDS.map((id) =>
              frames[id] ? (
                <img
                  key={id}
                  className={`lobby-dad-frame${activePose === id || (!frames[activePose] && id === "hold") ? " is-current" : ""}`}
                  src={frames[id]}
                  alt=""
                  draggable={false}
                />
              ) : null,
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
