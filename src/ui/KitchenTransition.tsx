import { useEffect, useRef, useState } from "react";
import * as sfx from "../audio/sfx.ts";
import { GRID_LEVELS } from "../engine/grid/levels.ts";
import {
  sampleTransition,
  type TransitionSample,
} from "../scene/transitionTimeline.ts";

interface KitchenTransitionProps {
  levelIndex: number;
  levelName: string;
  onSample: (sample: TransitionSample) => void;
  onComplete: () => void;
  onSkip: () => void;
}

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function KitchenTransition({
  levelIndex,
  levelName,
  onSample,
  onComplete,
  onSkip,
}: KitchenTransitionProps) {
  const [reduced] = useState<boolean>(() => prefersReducedMotion());
  const [sample, setSample] = useState<TransitionSample>(() =>
    sampleTransition(0, reduced),
  );
  const doorSfxFiredRef = useRef(false);
  const diveSfxFiredRef = useRef(false);
  const completedRef = useRef(false);

  useEffect(() => {
    const startTime = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const next = sampleTransition(elapsed, reduced);
      setSample(next);
      onSample(next);

      if (!reduced) {
        if (!doorSfxFiredRef.current && elapsed >= 640) {
          doorSfxFiredRef.current = true;
          sfx.playDoorCreak();
        }
        if (!diveSfxFiredRef.current && elapsed >= 1100) {
          diveSfxFiredRef.current = true;
          sfx.playWhoosh();
        }
      }

      if (next.done) {
        if (!completedRef.current) {
          completedRef.current = true;
          onComplete();
        }
        return;
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [onSample, onComplete, reduced]);

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label="Skip level transition"
      data-transition-stage={sample.stage}
      data-transition-reduced={reduced ? "true" : "false"}
      onClick={onSkip}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") onSkip();
      }}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 40,
        cursor: "pointer",
        pointerEvents: "auto",
        overflow: "hidden",
      }}
    >
      {/* Reduced-motion fallback: clean 200 ms cross-fade */}
      {reduced && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: "radial-gradient(circle at 50% 10%, #2eb5aa 0%, #209e95 54%, #177c75 100%)",
            opacity: sample.othersOpacity,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: "#ffffff",
            fontSize: 28,
            fontWeight: 800,
          }}
        >
          Level {levelIndex} · {levelName}
        </div>
      )}

      {/* Stage 1 & 2 (0..520 ms): Level Select press & zoom-to-fill */}
      {!reduced && sample.showLevelOverlay && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            background:
              "radial-gradient(circle at 50% 10%, #2eb5aa 0%, #209e95 54%, #177c75 100%)",
            opacity: sample.elapsedMs < 520 ? 1 : 0,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            padding: "max(14px, env(safe-area-inset-top)) 18px 18px",
          }}
        >
          {/* Fading & blurring header + locked buttons */}
          <div
            style={{
              width: "100%",
              maxWidth: 356,
              opacity: sample.othersOpacity,
              filter: `blur(${sample.othersBlurPx.toFixed(1)}px)`,
              textAlign: "center",
              marginTop: 50,
              marginBottom: 16,
            }}
          >
            <div style={{ fontSize: 34, fontWeight: 800, color: "#fff" }}>Choose a Level</div>
            <div style={{ fontSize: 13.5, fontWeight: 700, color: "rgba(255,255,255,0.9)", marginTop: 4 }}>
              Level 1 is ready · more coming soon
            </div>
          </div>

          <div
            style={{
              width: "100%",
              maxWidth: 356,
              display: "flex",
              flexDirection: "column",
              gap: 14,
              position: "relative",
            }}
          >
            {/* Active Level 1 button pressing & zooming to fill screen */}
            <div
              style={{
                position: "relative",
                zIndex: 5,
                width: "100%",
                height: 92,
                borderRadius: sample.buttonRadiusPx,
                padding: "0 16px",
                display: "flex",
                alignItems: "center",
                justifyContent: sample.zoomFillProgress > 0.35 ? "center" : "flex-start",
                flexDirection: sample.zoomFillProgress > 0.35 ? "column" : "row",
                gap: sample.zoomFillProgress > 0.35 ? 10 : 14,
                background: "linear-gradient(180deg, #ffd466 0%, #f5b32e 100%)",
                boxShadow: `0 ${sample.buttonShadowPx.toFixed(1)}px 0 #c78112, 0 12px 24px rgba(15,58,56,0.25)`,
                transform: `translateY(${sample.buttonTranslateY.toFixed(1)}px) scale(${sample.buttonScale.toFixed(3)})`,
                transformOrigin: "50% 38%",
                willChange: "transform, border-radius",
              }}
            >
              {/* Expanding white tap ripple (0..220 ms) */}
              {sample.rippleOpacity > 0.01 && (
                <span
                  aria-hidden="true"
                  style={{
                    position: "absolute",
                    right: 36,
                    top: "50%",
                    width: 64,
                    height: 64,
                    marginTop: -32,
                    borderRadius: "50%",
                    border: "4px solid rgba(255,255,255,0.92)",
                    background: "rgba(255,255,255,0.25)",
                    transform: `scale(${sample.rippleScale.toFixed(3)})`,
                    opacity: sample.rippleOpacity,
                    pointerEvents: "none",
                  }}
                />
              )}

              <span
                style={{
                  width: 56,
                  height: 56,
                  borderRadius: 18,
                  background: "rgba(255, 246, 214, 0.88)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 30,
                  fontWeight: 800,
                  color: "#573404",
                  flexShrink: 0,
                }}
              >
                {levelIndex}
              </span>

              <div
                style={{
                  textAlign: sample.zoomFillProgress > 0.35 ? "center" : "left",
                  flex: sample.zoomFillProgress > 0.35 ? undefined : 1,
                }}
              >
                <div style={{ fontSize: 19, fontWeight: 800, color: "#492b03", lineHeight: 1.1 }}>
                  {levelName}
                </div>
                {sample.chipOpacity > 0.02 && (
                  <div
                    style={{
                      marginTop: 4,
                      fontSize: 13,
                      fontWeight: 700,
                      color: "#6b4308",
                      opacity: sample.chipOpacity,
                    }}
                  >
                    ☆☆☆ · 6 dishes
                  </div>
                )}
              </div>

              {sample.chipOpacity > 0.02 && (
                <span
                  style={{
                    background: "linear-gradient(180deg, #f3a61e 0%, #d88609 100%)",
                    color: "#ffffff",
                    fontSize: 14,
                    fontWeight: 800,
                    padding: "9px 18px",
                    borderRadius: 16,
                    opacity: sample.chipOpacity,
                  }}
                >
                  PLAY
                </span>
              )}
            </div>

            {/* Locked levels fading out behind the zooming button */}
            {GRID_LEVELS.slice(1).map((lvl) => (
              <div
                key={lvl.id}
                style={{
                  width: "100%",
                  height: 92,
                  borderRadius: 26,
                  padding: "0 16px",
                  display: "flex",
                  alignItems: "center",
                  gap: 14,
                  background: "linear-gradient(180deg, #bccbcd 0%, #a2b4b7 100%)",
                  opacity: sample.othersOpacity * 0.9,
                  filter: `blur(${sample.othersBlurPx.toFixed(1)}px)`,
                }}
              >
                <span
                  style={{
                    width: 56,
                    height: 56,
                    borderRadius: 18,
                    background: "rgba(255,255,255,0.34)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: 30,
                    fontWeight: 800,
                    color: "#5c7074",
                  }}
                >
                  {lvl.index}
                </span>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 18, fontWeight: 800, color: "#516468" }}>{lvl.name}</div>
                  <div style={{ fontSize: 13, fontWeight: 700, color: "#677c80" }}>Level {lvl.index}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Stage 3 (520..640 ms): Mustard match-cut cross-fade revealing closed 3D dishwasher door */}
      {!reduced && sample.mustardOverlayOpacity > 0.01 && sample.elapsedMs >= 460 && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: "linear-gradient(180deg, #ffd466 0%, #f5b32e 100%)",
            opacity: sample.mustardOverlayOpacity,
            pointerEvents: "none",
          }}
        />
      )}

      {/* 1-frame 20% mustard flash on match cut */}
      {!reduced && sample.mustardFlashOpacity > 0 && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: "#f5b32e",
            opacity: sample.mustardFlashOpacity,
            pointerEvents: "none",
          }}
        />
      )}
    </div>
  );
}
