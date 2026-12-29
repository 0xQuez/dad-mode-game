import type { GridGameSettings, OverheadAngle } from "../state/useGridGame.ts";

export function SettingsModal({
  settings,
  onUpdate,
  onClose,
}: {
  settings: GridGameSettings;
  onUpdate: (patch: Partial<GridGameSettings>) => void;
  onClose: () => void;
}) {
  const angles: OverheadAngle[] = [80, 70];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Settings"
      onClick={onClose}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 60,
        background: "rgba(12, 46, 48, 0.5)",
        display: "flex",
        alignItems: "flex-end",
        justifyContent: "center",
        padding: "16px 12px max(16px, env(safe-area-inset-bottom))",
      }}
    >
      <div
        className="anim-pop"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "100%",
          maxWidth: 400,
          background: "#ffffff",
          borderRadius: 28,
          padding: "14px 22px 22px",
          boxShadow: "0 16px 40px rgba(10, 42, 44, 0.35)",
        }}
      >
        <div
          style={{
            width: 44,
            height: 5,
            borderRadius: 999,
            background: "#d5e2e5",
            margin: "0 auto 12px",
          }}
        />
        <h2 style={{ margin: "0 0 18px", textAlign: "center", fontSize: 26, fontWeight: 800, color: "#17343a" }}>
          Settings
        </h2>

        {/* Overhead Angle Setting */}
        <div style={{ paddingBottom: 14, borderBottom: "1px solid #e6eff1" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
            <div style={{ fontSize: 17, fontWeight: 800, color: "#17343a" }}>Overhead angle</div>
            <div
              style={{
                display: "inline-flex",
                background: "#edf4f6",
                padding: 4,
                borderRadius: 14,
                gap: 4,
              }}
            >
              {angles.map((ang) => {
                const active = settings.overheadAngle === ang;
                return (
                  <button
                    key={ang}
                    type="button"
                    onClick={() => onUpdate({ overheadAngle: ang })}
                    style={{
                      padding: "6px 16px",
                      borderRadius: 11,
                      fontSize: 15,
                      fontWeight: 800,
                      background: active ? "linear-gradient(180deg, #ffcf5c 0%, #f6b93b 100%)" : "transparent",
                      color: active ? "#4a2b05" : "#4b6970",
                      boxShadow: active ? "0 2px 0 #c98617" : "none",
                    }}
                  >
                    {ang}°
                  </button>
                );
              })}
            </div>
          </div>
          <p style={{ margin: "8px 0 0", fontSize: 13, fontWeight: 600, color: "#5f7d84", lineHeight: 1.35 }}>
            80° is nearly straight down · 70° shows a little more of the dish sides
          </p>
        </div>

        {/* Music */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "14px 0",
            borderBottom: "1px solid #e6eff1",
          }}
        >
          <span style={{ fontSize: 17, fontWeight: 800, color: "#17343a" }}>Music</span>
          <button
            type="button"
            role="switch"
            aria-checked={settings.musicEnabled}
            aria-label="Music"
            onClick={() => onUpdate({ musicEnabled: !settings.musicEnabled })}
            style={{
              width: 56,
              height: 32,
              borderRadius: 999,
              padding: 3,
              background: settings.musicEnabled ? "#58c459" : "#c6d6da",
              display: "flex",
              justifyContent: settings.musicEnabled ? "flex-end" : "flex-start",
              transition: "background 150ms ease",
            }}
          >
            <span
              style={{
                width: 26,
                height: 26,
                borderRadius: "50%",
                background: "#ffffff",
                boxShadow: "0 2px 4px rgba(0,0,0,0.18)",
              }}
            />
          </button>
        </div>

        {/* Sound Effects */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "14px 0",
            borderBottom: "1px solid #e6eff1",
          }}
        >
          <span style={{ fontSize: 17, fontWeight: 800, color: "#17343a" }}>Sound effects</span>
          <button
            type="button"
            role="switch"
            aria-checked={settings.soundEnabled}
            onClick={() => onUpdate({ soundEnabled: !settings.soundEnabled })}
            style={{
              width: 56,
              height: 32,
              borderRadius: 999,
              padding: 3,
              background: settings.soundEnabled ? "#58c459" : "#c6d6da",
              display: "flex",
              justifyContent: settings.soundEnabled ? "flex-end" : "flex-start",
              transition: "background 150ms ease",
            }}
          >
            <span
              style={{
                width: 26,
                height: 26,
                borderRadius: "50%",
                background: "#ffffff",
                boxShadow: "0 2px 4px rgba(0,0,0,0.18)",
              }}
            />
          </button>
        </div>

        {/* Haptics */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "14px 0 20px",
          }}
        >
          <span style={{ fontSize: 17, fontWeight: 800, color: "#17343a" }}>Haptics</span>
          <button
            type="button"
            role="switch"
            aria-checked={settings.hapticsEnabled}
            onClick={() => onUpdate({ hapticsEnabled: !settings.hapticsEnabled })}
            style={{
              width: 56,
              height: 32,
              borderRadius: 999,
              padding: 3,
              background: settings.hapticsEnabled ? "#58c459" : "#c6d6da",
              display: "flex",
              justifyContent: settings.hapticsEnabled ? "flex-end" : "flex-start",
              transition: "background 150ms ease",
            }}
          >
            <span
              style={{
                width: 26,
                height: 26,
                borderRadius: "50%",
                background: "#ffffff",
                boxShadow: "0 2px 4px rgba(0,0,0,0.18)",
              }}
            />
          </button>
        </div>

        <button
          type="button"
          className="btn-3d btn-green"
          onClick={onClose}
          style={{ width: "100%", padding: "13px 20px", fontSize: 19 }}
        >
          Done
        </button>
      </div>
    </div>
  );
}
