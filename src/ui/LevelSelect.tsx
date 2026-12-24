import { GRID_LEVELS } from "../engine/grid/index.ts";
import type { LevelProgress } from "../state/useGridGame.ts";

const LEVEL_SUBTITLES: Record<number, string> = {
  1: "Sunday Basics",
  2: "Weeknight Load",
  3: "Big Dinner",
  4: "Brunch Rush",
  5: "Holiday Chaos",
};

function StarRow({ earned }: { earned: number }) {
  return (
    <div style={{ display: "inline-flex", gap: 4, alignItems: "center" }} aria-label={`${earned} of 3 stars`}>
      {[1, 2, 3].map((n) => (
        <svg key={n} width="18" height="18" viewBox="0 0 24 24">
          <path
            d="M12 2.4l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.2l-5.8 3.1 1.1-6.5-4.7-4.6 6.5-.9L12 2.4z"
            fill={n <= earned ? "#ffde59" : "rgba(255,255,255,0.65)"}
            stroke="#5a3606"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
        </svg>
      ))}
    </div>
  );
}

export function LevelSelect({
  progress,
  onSelectLevel,
  onBack,
  onOpenSettings,
}: {
  progress: Record<string, LevelProgress>;
  onSelectLevel: (levelId: string) => void;
  onBack: () => void;
  onOpenSettings: () => void;
}) {
  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 20,
        background: "linear-gradient(180deg, #25a59d 0%, #17867f 100%)",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        padding: "max(16px, env(safe-area-inset-top)) 18px max(22px, env(safe-area-inset-bottom))",
      }}
    >
      {/* Top Bar */}
      <div
        style={{
          width: "100%",
          maxWidth: 420,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <button type="button" className="icon-circle" aria-label="Back" onClick={onBack}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            <path d="M15 18l-6-6 6-6" />
          </svg>
        </button>
        <button type="button" className="icon-circle" aria-label="Settings" onClick={onOpenSettings}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="3.2" />
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
          </svg>
        </button>
      </div>

      {/* Header */}
      <div style={{ textAlign: "center", marginTop: 6, marginBottom: 18 }}>
        <h1
          style={{
            margin: 0,
            fontSize: 34,
            fontWeight: 800,
            color: "#ffffff",
            textShadow: "0 3px 0 rgba(12, 78, 74, 0.45)",
          }}
        >
          Choose a Level
        </h1>
        <p style={{ margin: "2px 0 0", fontSize: 14, fontWeight: 700, color: "rgba(255,255,255,0.88)" }}>
          Level 1 is ready · more coming soon
        </p>
      </div>

      {/* Vertical stack of identical rectangular level buttons (Christian's v5 spec) */}
      <div
        className="scroll-clean"
        style={{
          width: "100%",
          maxWidth: 380,
          display: "flex",
          flexDirection: "column",
          gap: 13,
          flex: 1,
          paddingBottom: 12,
        }}
      >
        {GRID_LEVELS.map((lvl) => {
          const locked = Boolean(lvl.comingSoon);
          const prog = progress[lvl.id];
          const displayName = LEVEL_SUBTITLES[lvl.index] ?? lvl.name;

          return (
            <button
              key={lvl.id}
              type="button"
              disabled={locked}
              onClick={() => onSelectLevel(lvl.id)}
              style={{
                width: "100%",
                height: 82,
                flexShrink: 0,
                borderRadius: 20,
                padding: "0 18px",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                textAlign: "left",
                background: locked
                  ? "linear-gradient(180deg, #bcc8cb 0%, #a5b5b9 100%)"
                  : "linear-gradient(180deg, #ffd166 0%, #f5b32e 100%)",
                boxShadow: locked
                  ? "0 5px 0 #7f9196, 0 8px 16px rgba(10, 56, 54, 0.18)"
                  : "0 5px 0 #c68012, 0 10px 20px rgba(10, 56, 54, 0.25)",
                border: locked ? "2px solid rgba(255,255,255,0.35)" : "2.5px solid #fff3c4",
                opacity: locked ? 0.92 : 1,
                transition: "transform 110ms ease",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                <div
                  style={{
                    width: 46,
                    height: 46,
                    borderRadius: 14,
                    background: locked ? "rgba(255,255,255,0.35)" : "rgba(74, 43, 5, 0.12)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: 26,
                    fontWeight: 800,
                    color: locked ? "#5a6e73" : "#4a2b05",
                  }}
                >
                  {lvl.index}
                </div>
                <div>
                  <div
                    style={{
                      fontSize: 20,
                      fontWeight: 800,
                      lineHeight: 1.1,
                      color: locked ? "#495d62" : "#4a2b05",
                    }}
                  >
                    {displayName}
                  </div>
                  <div style={{ marginTop: 3 }}>
                    {locked ? (
                      <span style={{ fontSize: 12, fontWeight: 700, color: "#5c7075" }}>
                        Locked
                      </span>
                    ) : (
                      <StarRow earned={prog?.bestStars ?? 0} />
                    )}
                  </div>
                </div>
              </div>

              {locked ? (
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <span
                    style={{
                      padding: "5px 12px",
                      borderRadius: 999,
                      background: "#166f6a",
                      color: "#e8fbfa",
                      fontSize: 12,
                      fontWeight: 800,
                    }}
                  >
                    Coming soon
                  </span>
                </div>
              ) : (
                <span
                  style={{
                    padding: "7px 18px",
                    borderRadius: 999,
                    background: "linear-gradient(180deg, #ff7062 0%, #e5493b 100%)",
                    color: "#ffffff",
                    fontSize: 15,
                    fontWeight: 800,
                    boxShadow: "0 3px 0 #b12c20",
                  }}
                >
                  PLAY
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div style={{ fontSize: 13, fontWeight: 700, color: "rgba(255,255,255,0.85)" }}>
        Dad-Approved loads earn 3 stars
      </div>
    </div>
  );
}
