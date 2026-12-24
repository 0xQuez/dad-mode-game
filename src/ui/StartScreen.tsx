export function StartScreen({
  onStart,
  onOpenSettings,
}: {
  onStart: () => void;
  onOpenSettings: () => void;
}) {
  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 10,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "max(18px, env(safe-area-inset-top)) 20px max(28px, env(safe-area-inset-bottom))",
        pointerEvents: "none",
      }}
    >
      {/* Top bar with settings gear */}
      <div style={{ width: "100%", maxWidth: 420, display: "flex", justifyContent: "flex-end" }}>
        <button
          type="button"
          className="icon-circle"
          aria-label="Settings"
          onClick={onOpenSettings}
          style={{ pointerEvents: "auto" }}
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="3.2" />
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
          </svg>
        </button>
      </div>

      {/* Title lockup — clean A in DAD, NO tagline */}
      <div
        className="anim-pop"
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          marginTop: -12,
        }}
      >
        <div className="dad-word" aria-label="DAD MODE">
          DAD
        </div>
        <div className="mode-badge">MODE</div>
      </div>

      {/* Decorative soap bubbles floating near the dishwasher */}
      <div
        style={{
          position: "relative",
          width: "100%",
          maxWidth: 380,
          flex: 1,
          pointerEvents: "none",
        }}
      >
        <div
          className="anim-bubble"
          style={{
            position: "absolute",
            left: 16,
            top: "42%",
            width: 30,
            height: 30,
            borderRadius: "50%",
            border: "2.5px solid rgba(255,255,255,0.8)",
            background: "radial-gradient(circle at 30% 30%, rgba(255,255,255,0.65), rgba(255,255,255,0.08))",
          }}
        />
        <div
          className="anim-bubble"
          style={{
            position: "absolute",
            right: 20,
            top: "54%",
            width: 22,
            height: 22,
            animationDelay: "1.1s",
            borderRadius: "50%",
            border: "2px solid rgba(255,255,255,0.75)",
            background: "radial-gradient(circle at 30% 30%, rgba(255,255,255,0.65), rgba(255,255,255,0.08))",
          }}
        />
      </div>

      {/* Big chunky golden CTA */}
      <div
        style={{
          width: "100%",
          maxWidth: 330,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 10,
          pointerEvents: "auto",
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
