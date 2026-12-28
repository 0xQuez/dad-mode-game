import { useEffect, useMemo, useRef, useState } from "react";
import { DAD_LOOP, dadFrameSrc, loopFrameIndex } from "./dadLoop.ts";
import {
  LOBBY_ASSETS,
  LOBBY_BANNER,
  LOBBY_BG,
  LOBBY_DAD,
  LOBBY_DAD_SHADOW,
  LOBBY_PENDANTS,
  bgPct,
} from "./lobbyConfig.ts";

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

async function decodeFrame(src: string): Promise<ImageBitmap | HTMLImageElement | null> {
  const img = await loadImage(src);
  if (!img) return null;
  if (typeof createImageBitmap === "function") {
    try {
      return await createImageBitmap(img);
    } catch {
      return img;
    }
  }
  return img;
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
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const framesRef = useRef<(ImageBitmap | HTMLImageElement | null)[]>([]);
  const [ready, setReady] = useState(false);
  const [loopReady, setLoopReady] = useState(false);
  const [frame, setFrame] = useState(0);

  const draw = (index: number) => {
    const canvas = canvasRef.current;
    const source = framesRef.current[index];
    if (!canvas || !source) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  };

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      loadImage(LOBBY_ASSETS.background),
      loadImage(LOBBY_ASSETS.banner),
      decodeFrame(dadFrameSrc(0)),
    ]).then((results) => {
      if (cancelled) return;
      framesRef.current[0] = results[2];
      setReady(true);
      draw(0);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    const loadRest = async () => {
      const loaded = await Promise.all(
        Array.from({ length: DAD_LOOP.frameCount - 1 }, (_, i) => decodeFrame(dadFrameSrc(i + 1))),
      );
      if (cancelled) {
        for (const item of loaded) {
          if (item && "close" in item) item.close();
        }
        return;
      }
      for (let i = 0; i < loaded.length; i++) framesRef.current[i + 1] = loaded[i];
      if (loaded.every(Boolean)) setLoopReady(true);
    };
    const idle = window.setTimeout(() => {
      void loadRest();
    }, 0);
    return () => {
      cancelled = true;
      window.clearTimeout(idle);
      for (const item of framesRef.current) {
        if (item && "close" in item) item.close();
      }
      framesRef.current = [];
    };
  }, [ready]);

  useEffect(() => {
    if (ready) draw(0);
  }, [ready]);

  useEffect(() => {
    if (!loopReady || reduced) return;
    let raf = 0;
    let origin = performance.now();
    let hiddenAt = 0;
    let last = -1;

    const tick = (now: number) => {
      const next = loopFrameIndex(now - origin);
      if (next !== last) {
        last = next;
        draw(next);
        setFrame(next);
      }
      raf = window.requestAnimationFrame(tick);
    };

    const onVisibility = () => {
      if (document.hidden) {
        hiddenAt = performance.now();
        window.cancelAnimationFrame(raf);
        raf = 0;
      } else if (hiddenAt) {
        origin += performance.now() - hiddenAt;
        hiddenAt = 0;
        raf = window.requestAnimationFrame(tick);
      }
    };

    document.addEventListener("visibilitychange", onVisibility);
    raf = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(raf);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [loopReady, reduced]);

  const beamFaceCenterY = LOBBY_BANNER.topPx + 87;

  return (
    <div
      data-start-lobby="true"
      data-dad-loop={loopReady ? "ready" : "loading"}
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

        <div className="lobby-title" style={{ top: bgPct(beamFaceCenterY, "y") }}>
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
          data-dad-frame={frame}
          style={{
            left: bgPct(LOBBY_DAD.leftPx, "x"),
            top: bgPct(LOBBY_DAD.topPx, "y"),
            width: bgPct(LOBBY_DAD.widthPx, "x"),
            height: bgPct(LOBBY_DAD.heightPx, "y"),
          }}
        >
          <canvas
            ref={canvasRef}
            className="lobby-dad-canvas"
            width={DAD_LOOP.frameWidth}
            height={DAD_LOOP.frameHeight}
          />
        </div>
      </div>
    </div>
  );
}
