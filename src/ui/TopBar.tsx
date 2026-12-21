import type { LevelSpec } from "../engine";
import type { CameraPreset } from "../state/useGameState";
import type { LevelProgress } from "../state/storage";

interface TopBarProps {
  level: LevelSpec;
  progress?: LevelProgress;
  cameraPreset: CameraPreset;
  voxelXRay: boolean;
  muted: boolean;
  onOpenLevels: () => void;
  onCameraPreset: (p: CameraPreset) => void;
  onToggleXRay: () => void;
  onToggleMute: () => void;
}

export function TopBar({
  level,
  progress,
  cameraPreset,
  voxelXRay,
  muted,
  onOpenLevels,
  onCameraPreset,
  onToggleXRay,
  onToggleMute,
}: TopBarProps) {
  return (
    <header className="top-bar">
      <div className="top-bar-left">
        <button type="button" className="level-pill" onClick={onOpenLevels} title="Choose level">
          <span className="brand-tag">DAD MODE</span>
          <span className="level-name">
            Lv {level.index}: {level.name}
          </span>
          <span className="caret">▾</span>
        </button>
        {progress && (
          <span className={"best-pill" + (progress.bestRank === "Dad-Approved" ? " is-dad" : "")}>
            Best: {progress.bestDadScore} · {progress.bestMultiplier.toFixed(1)}x
          </span>
        )}
      </div>

      <div className="top-bar-right">
        <div className="segmented" role="group" aria-label="Camera preset">
          {([
            ["threeQuarter", "3/4"],
            ["top", "Top"],
            ["side", "Side"],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={"seg-btn" + (cameraPreset === id ? " active" : "")}
              onClick={() => onCameraPreset(id)}
            >
              {label}
            </button>
          ))}
        </div>

        <button
          type="button"
          className={"icon-pill" + (voxelXRay ? " active" : "")}
          onClick={onToggleXRay}
          title="Toggle 1.25 cm voxel shells & cavities"
        >
          X-Ray
        </button>

        <button
          type="button"
          className="icon-pill"
          onClick={onToggleMute}
          aria-label={muted ? "Unmute sound" : "Mute sound"}
          title={muted ? "Unmute SFX" : "Mute SFX"}
        >
          {muted ? "🔇" : "🔊"}
        </button>
      </div>
    </header>
  );
}