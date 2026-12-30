import { useEffect, useRef, useState } from "react";
import * as sfx from "../audio/sfx.ts";
import { GRID_LEVELS } from "../engine/grid/levels.ts";
import type { LevelProgress } from "../state/useGridGame.ts";
import { HOW_TO_PLAY_LABEL } from "./tutorial/tutorialCards.ts";

interface LevelSelectProps {
  progress: Record<string, LevelProgress>;
  onSelectLevel: (levelId: string) => void;
  onBack: () => void;
  onOpenSettings: () => void;
  onOpenHowToPlay: () => void;
}

function StarRow({ stars }: { stars: number }) {
  return (
    <span style={{ display: "inline-flex", gap: 3, alignItems: "center" }} aria-label={`${stars} of 3 stars`}>
      {[1, 2, 3].map((i) => {
        const filled = i <= stars;
        return (
          <svg key={i} width="15" height="15" viewBox="0 0 24 24">
            <path
              d="M12 2.4l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.2l-5.8 3.1 1.1-6.5-4.7-4.6 6.5-.9L12 2.4z"
              fill={filled ? "#fff6cc" : "rgba(255,255,255,0.45)"}
              stroke="#7a4c04"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
          </svg>
        );
      })}
    </span>
  );
}

function LockBadge() {
  return (
    <span
      aria-hidden="true"
      style={{
        position: "absolute",
        top: -10,
        right: 14,
        width: 28,
        height: 28,
        borderRadius: "50%",
        background: "#ffffff",
        boxShadow: "0 3px 8px rgba(15, 58, 56, 0.22)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
        <rect x="5" y="11" width="14" height="10" rx="2.5" fill="#5b6d72" />
        <path
          d="M8.5 11V8a3.5 3.5 0 0 1 7 0v3"
          stroke="#5b6d72"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      </svg>
    </span>
  );
}

export function LevelSelect({
  progress,
  onSelectLevel,
  onBack,
  onOpenSettings,
  onOpenHowToPlay,
}: LevelSelectProps) {
  const [shakingId, setShakingId] = useState<string | null>(null);
  const shakeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (shakeTimerRef.current !== null) window.clearTimeout(shakeTimerRef.current);
    };
  }, []);

  const triggerLockedShake = (id: string) => {
    sfx.playLockedTick();
    setShakingId(null);
    window.requestAnimationFrame(() => {
      setShakingId(id);
      if (shakeTimerRef.current !== null) window.clearTimeout(shakeTimerRef.current);
      shakeTimerRef.current = window.setTimeout(() => {
        setShakingId((cur) => (cur === id ? null : cur));
      }, 320);
    });
  };

  return (
    <section
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 25,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        padding: "max(14px, env(safe-area-inset-top)) 18px max(18px, env(safe-area-inset-bottom))",
        background:
          "radial-gradient(circle at 50% 10%, #2eb5aa 0%, #209e95 54%, #177c75 100%)",
        overflowY: "auto",
      }}
    >
      {/* Top nav row */}
      <div
        style={{
          width: "100%",
          maxWidth: 420,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <button
          type="button"
          className="btn-3d btn-white"
          onClick={onBack}
          aria-label="Back to start"
          style={{
            width: 44,
            height: 44,
            borderRadius: "50%",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 20,
          }}
        >
          ‹
        </button>

        <button
          type="button"
          className="btn-3d btn-white"
          onClick={onOpenSettings}
          aria-label="Settings"
          style={{
            width: 44,
            height: 44,
            borderRadius: "50%",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 19,
          }}
        >
          ⚙
        </button>
      </div>

      {/* Header */}
      <div style={{ textAlign: "center", marginTop: 6, marginBottom: 10 }}>
        <h1
          style={{
            fontSize: 34,
            fontWeight: 800,
            color: "#ffffff",
            textShadow: "0 3px 0 rgba(15, 58, 56, 0.25)",
            letterSpacing: "0.01em",
            lineHeight: 1.08,
          }}
        >
          Choose a Level
        </h1>
        <p
          style={{
            marginTop: 4,
            fontSize: 13.5,
            fontWeight: 700,
            color: "rgba(255, 255, 255, 0.9)",
          }}
        >
          5 levels · pick any load
        </p>
        <button
          type="button"
          data-how-to-play="true"
          onClick={onOpenHowToPlay}
          style={{
            marginTop: 12,
            display: "inline-flex",
            alignItems: "center",
            gap: 8,
            height: 40,
            padding: "0 16px 0 8px",
            borderRadius: 999,
            background: "#fff6de",
            border: "2px solid #fffdf4",
            boxShadow: "0 4px 0 #c98a1c, 0 8px 16px rgba(15, 58, 56, 0.18)",
            color: "#5a3410",
            fontSize: 18,
            fontWeight: 800,
          }}
        >
          <span
            aria-hidden="true"
            style={{
              width: 26,
              height: 26,
              borderRadius: "50%",
              background: "linear-gradient(180deg, #ffd978 0%, #f5b93f 100%)",
              boxShadow: "0 2px 0 #c98a1c",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 16,
              fontWeight: 800,
              color: "#5a3410",
            }}
          >
            ?
          </span>
          {HOW_TO_PLAY_LABEL}
        </button>
      </div>

      {/* 5 identical rectangular level buttons (v5/final/02-level-select.png) */}
      <div
        style={{
          width: "100%",
          maxWidth: 356,
          display: "flex",
          flexDirection: "column",
          gap: 14,
          paddingTop: 18,
        }}
      >
        {GRID_LEVELS.map((lvl) => {
          const locked = Boolean(lvl.comingSoon);
          const p = progress[lvl.id];
          const stars = p?.bestStars ?? 0;
          const isShaking = shakingId === lvl.id;

          if (!locked) {
            return (
              <button
                key={lvl.id}
                type="button"
                data-level-id={lvl.id}
                onClick={() => onSelectLevel(lvl.id)}
                className="btn-3d"
                style={{
                  position: "relative",
                  width: "100%",
                  height: 92,
                  borderRadius: 26,
                  padding: "0 16px",
                  display: "flex",
                  alignItems: "center",
                  gap: 14,
                  textAlign: "left",
                  background: "linear-gradient(180deg, #ffd466 0%, #f5b32e 100%)",
                  boxShadow:
                    "0 7px 0 #c78112, 0 12px 24px rgba(15, 58, 56, 0.25), inset 0 2px 0 rgba(255,255,255,0.55)",
                  color: "#4d2f04",
                  border: "2px solid rgba(255, 245, 210, 0.7)",
                }}
              >
                {/* Cream rounded number tile */}
                <span
                  style={{
                    width: 56,
                    height: 56,
                    borderRadius: 18,
                    background: "rgba(255, 246, 214, 0.85)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: 30,
                    fontWeight: 800,
                    color: "#573404",
                    flexShrink: 0,
                  }}
                >
                  {lvl.index}
                </span>

                {/* Level name + stars + dish count */}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div
                    style={{
                      fontSize: 19,
                      fontWeight: 800,
                      color: "#492b03",
                      lineHeight: 1.12,
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                    }}
                  >
                    {lvl.name}
                  </div>
                  <div
                    style={{
                      marginTop: 5,
                      display: "flex",
                      alignItems: "center",
                      gap: 6,
                      fontSize: 13,
                      fontWeight: 700,
                      color: "#6b4308",
                    }}
                  >
                    <StarRow stars={stars} />
                    <span>· {lvl.items.length} dishes</span>
                  </div>
                </div>

                {/* Mustard PLAY chip */}
                <span
                  style={{
                    flexShrink: 0,
                    background: "linear-gradient(180deg, #f3a61e 0%, #d88609 100%)",
                    color: "#ffffff",
                    fontSize: 14,
                    fontWeight: 800,
                    letterSpacing: "0.04em",
                    padding: "9px 18px",
                    borderRadius: 16,
                    boxShadow: "0 4px 0 #a15e00, inset 0 1px 0 rgba(255,255,255,0.4)",
                  }}
                >
                  PLAY
                </span>
              </button>
            );
          }

          return (
            <button
              key={lvl.id}
              type="button"
              data-level-id={lvl.id}
              data-locked="true"
              data-shaking={isShaking ? "true" : "false"}
              aria-disabled="true"
              onClick={() => triggerLockedShake(lvl.id)}
              style={{
                position: "relative",
                width: "100%",
                height: 92,
                borderRadius: 26,
                padding: "0 16px",
                display: "flex",
                alignItems: "center",
                gap: 14,
                textAlign: "left",
                background: "linear-gradient(180deg, #bccbcd 0%, #a2b4b7 100%)",
                boxShadow:
                  "0 7px 0 #7b8e92, 0 10px 20px rgba(15, 58, 56, 0.16), inset 0 2px 0 rgba(255,255,255,0.42)",
                color: "#526569",
                border: "none",
                opacity: 0.92,
                cursor: "pointer",
                animation: isShaking ? "lockedShake 300ms ease-out" : undefined,
              }}
            >
              <LockBadge />

              {/* Dimmed rounded number tile */}
              <span
                style={{
                  width: 56,
                  height: 56,
                  borderRadius: 18,
                  background: "rgba(255, 255, 255, 0.34)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 30,
                  fontWeight: 800,
                  color: "#5c7074",
                  flexShrink: 0,
                }}
              >
                {lvl.index}
              </span>

              <div style={{ flex: 1, minWidth: 0 }}>
                <div
                  style={{
                    fontSize: 18,
                    fontWeight: 800,
                    color: "#516468",
                    lineHeight: 1.12,
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                  }}
                >
                  {lvl.name}
                </div>
                <div
                  style={{
                    marginTop: 4,
                    fontSize: 13,
                    fontWeight: 700,
                    color: "#677c80",
                  }}
                >
                  Level {lvl.index}
                </div>
              </div>

              <span
                style={{
                  flexShrink: 0,
                  background: "#1b7c74",
                  color: "#ffffff",
                  fontSize: 12,
                  fontWeight: 800,
                  padding: "7px 12px",
                  borderRadius: 14,
                  boxShadow: "0 3px 0 #115852",
                  whiteSpace: "nowrap",
                }}
              >
                Coming soon
              </span>
            </button>
          );
        })}
      </div>

      <p
        style={{
          marginTop: "auto",
          paddingTop: 18,
          fontSize: 13,
          fontWeight: 700,
          color: "rgba(255, 255, 255, 0.85)",
          textAlign: "center",
        }}
      >
        Dad-Approved loads earn 3 stars
      </p>
    </section>
  );
}
