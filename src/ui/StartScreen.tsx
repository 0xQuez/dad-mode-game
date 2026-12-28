import { stageY, useStageBox } from "./lobbyStage.ts";

/** Bottom 15% of the painting, y 1632..1920. */
const START_ZONE_TOP_PX = 1632;

export function StartScreen({
  onStart,
  onOpenSettings,
}: {
  onStart: () => void;
  onOpenSettings: () => void;
}) {
  const stage = useStageBox();
  const zoneTop = stage.height ? stageY(stage, START_ZONE_TOP_PX) + 4 : undefined;

  return (
    <div
      data-start-screen="true"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 10,
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          position: "absolute",
          top: "max(14px, env(safe-area-inset-top))",
          right: 20,
          pointerEvents: "auto",
        }}
      >
        <button
          type="button"
          className="icon-circle"
          aria-label="Settings"
          onClick={onOpenSettings}
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="3.2" />
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
          </svg>
        </button>
      </div>

      <div
        style={{
          position: "absolute",
          left: "50%",
          top: zoneTop ?? "auto",
          bottom: zoneTop == null ? "max(22px, env(safe-area-inset-bottom))" : undefined,
          width: "min(330px, calc(100% - 40px))",
          transform: "translateX(-50%)",
          pointerEvents: "auto",
          display: "flex",
          justifyContent: "center",
        }}
      >
        <button
          type="button"
          className="btn-3d btn-gold anim-pulse-gold"
          onClick={onStart}
          style={{
            width: "100%",
            padding: "16px 28px",
            fontSize: 25,
          }}
        >
          Tap to start
        </button>
      </div>
    </div>
  );
}
