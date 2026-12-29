import { useEffect, useMemo, useRef, useState } from "react";
import { DAD_VIDEO, playDadVideo } from "./dadVideoPlayer.ts";
import {
  LOBBY_ASSETS,
  LOBBY_DAD,
  LOBBY_DAD_SHADOW,
  bgPct,
} from "./lobbyConfig.ts";
import { useLobbyLayout } from "./lobbyStage.ts";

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

export function StartLobby() {
  const stage = useLobbyLayout();
  const reduced = useMemo(() => prefersReducedMotion(), []);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dadRef = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [fallback, setFallback] = useState(reduced);

  useEffect(() => {
    let cancelled = false;
    loadImage(LOBBY_ASSETS.background).then(() => {
      if (!cancelled) setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = dadRef.current;
    if (!ready || !canvas || !host || reduced) return;
    let handle: ReturnType<typeof playDadVideo> | undefined;
    handle = playDadVideo(canvas, {
      reduced,
      onReady: () => {
        host.dataset.dadPlayback = "playing";
        setPlaying(true);
      },
      onFallback: () => {
        handle?.stop();
        host.dataset.dadPlayback = "still";
        setPlaying(false);
        setFallback(true);
      },
    });
    return () => handle?.stop();
  }, [ready, reduced]);

  const logoCenterY = stage.logoCenterPx;
  const showPoster = fallback || !playing;
  const playback = playing && !fallback ? "playing" : "still";

  return (
    <div
      data-start-lobby="true"
      data-dad-loop={playing ? "ready" : fallback ? "still" : "loading"}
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

        <span
          className="lobby-dad-shadow"
          style={{
            left: bgPct(LOBBY_DAD_SHADOW.centerX - LOBBY_DAD_SHADOW.radiusX, "x"),
            top: bgPct(LOBBY_DAD_SHADOW.centerY - LOBBY_DAD_SHADOW.radiusY, "y"),
            width: bgPct(LOBBY_DAD_SHADOW.radiusX * 2, "x"),
            height: bgPct(LOBBY_DAD_SHADOW.radiusY * 2, "y"),
          }}
        />

        <div
          ref={dadRef}
          className="lobby-dad"
          data-dad-playback={playback}
          style={{
            left: bgPct(LOBBY_DAD.leftPx, "x"),
            top: bgPct(LOBBY_DAD.topPx, "y"),
            width: bgPct(LOBBY_DAD.widthPx, "x"),
            height: bgPct(LOBBY_DAD.heightPx, "y"),
          }}
        >
          <canvas ref={canvasRef} className="lobby-dad-canvas" />
          <img
            className="lobby-dad-poster"
            src={DAD_VIDEO.poster}
            alt=""
            draggable={false}
            hidden={!showPoster}
          />
        </div>

        <div className="lobby-title" style={{ top: bgPct(logoCenterY, "y") }}>
          <div className="dad-word" aria-label="DAD MODE">
            DAD
          </div>
          <div className="mode-badge">MODE</div>
        </div>
      </div>
    </div>
  );
}
