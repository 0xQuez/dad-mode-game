import type { PlacementResult, RackId } from "../engine";
import type { ActiveSelection, WashPhase } from "../state/useGameState";
import { ARCHETYPE_SHORT_LABEL, shortOrientationLabel } from "../state/orientations";

interface ControlDockProps {
  activeRack: RackId;
  selection: ActiveSelection | null;
  ghostPreview: PlacementResult | null;
  canUndo: boolean;
  placedCount: number;
  totalItems: number;
  anySprayBlocked: boolean;
  washPhase: WashPhase;
  onRotate: () => void;
  onTilt: () => void;
  onSwitchRack: (r?: RackId) => void;
  onConfirmPlace: () => void;
  onRemove: () => void;
  onCancel: () => void;
  onUndo: () => void;
  onReset: () => void;
  onStartWash: () => void;
}

function statusBadge(preview: PlacementResult | null): { text: string; tone: "ok" | "warn" | "bad" } {
  if (!preview) return { text: "Drag on rack", tone: "ok" };
  if (preview.ok) {
    if (preview.sprayWandBlocked) return { text: "Blocks spray wand!", tone: "warn" };
    if (preview.nestedIn || preview.hosts.length > 0) return { text: "Valid · Hollow Nest!", tone: "ok" };
    return { text: "Valid", tone: "ok" };
  }
  if (preview.reason === "collision") return { text: "Overlap", tone: "bad" };
  if (preview.reason === "outOfBounds") return { text: "Outside rack", tone: "bad" };
  return { text: "Blocked", tone: "bad" };
}

export function ControlDock({
  activeRack,
  selection,
  ghostPreview,
  canUndo,
  placedCount,
  totalItems,
  anySprayBlocked,
  washPhase,
  onRotate,
  onTilt,
  onSwitchRack,
  onConfirmPlace,
  onRemove,
  onCancel,
  onUndo,
  onReset,
  onStartWash,
}: ControlDockProps) {
  if (selection) {
    const badge = statusBadge(ghostPreview);
    const canPlace = Boolean(ghostPreview?.ok);
    return (
      <div className="control-dock placing">
        <div className="dock-status-row">
          <span className={"status-badge tone-" + badge.tone}>{badge.text}</span>
          <span className="orient-readout">
            {ARCHETYPE_SHORT_LABEL[selection.archetype]} · {shortOrientationLabel(selection.orientation)}
          </span>
        </div>

        <div className="dock-actions">
          <button type="button" className="btn-secondary" onClick={onRotate} title="Rotate 90° (R)">
            ↻ Rotate
          </button>
          <button type="button" className="btn-secondary" onClick={onTilt} title="Tilt / Flip (F)">
            ⤾ Tilt / Flip
          </button>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => onSwitchRack()}
            title="Switch between Bottom and Top rack"
          >
            {selection.rack === "bottom" ? "↑ Top Rack" : "↓ Bottom Rack"}
          </button>
          {selection.wasPlaced ? (
            <button type="button" className="btn-ghost" onClick={onRemove} title="Remove item (Backspace)">
              Remove
            </button>
          ) : (
            <button type="button" className="btn-ghost" onClick={onCancel} title="Cancel (Esc)">
              Cancel
            </button>
          )}
          <button
            type="button"
            className={"btn-primary" + (ghostPreview?.sprayWandBlocked ? " btn-warn" : "")}
            onClick={onConfirmPlace}
            disabled={!canPlace}
            title="Confirm placement (Enter / Space)"
          >
            Place
          </button>
        </div>
      </div>
    );
  }

  const allPlaced = placedCount === totalItems && totalItems > 0;
  const remaining = totalItems - placedCount;

  return (
    <div className="control-dock idle">
      <div className="dock-actions">
        <div className="segmented" role="group" aria-label="Active rack">
          <button
            type="button"
            className={"seg-btn" + (activeRack === "bottom" ? " active" : "")}
            onClick={() => onSwitchRack("bottom")}
          >
            Bottom Rack
          </button>
          <button
            type="button"
            className={"seg-btn" + (activeRack === "top" ? " active" : "")}
            onClick={() => onSwitchRack("top")}
          >
            Top Rack
          </button>
        </div>

        <div className="dock-spacer" />

        <button type="button" className="btn-ghost" onClick={onUndo} disabled={!canUndo || washPhase === "washing"}>
          Undo
        </button>
        <button
          type="button"
          className="btn-ghost"
          onClick={onReset}
          disabled={placedCount === 0 || washPhase === "washing"}
        >
          Reset
        </button>

        <button
          type="button"
          className={"btn-primary btn-wash" + (anySprayBlocked && allPlaced ? " btn-warn" : "")}
          onClick={onStartWash}
          disabled={washPhase === "washing" || !allPlaced}
          title={allPlaced ? "Slide racks in and run the wash" : "Load " + remaining + " more item(s) first"}
        >
          {washPhase === "washing"
            ? "Washing…"
            : !allPlaced
              ? "Load " + remaining + " more"
              : anySprayBlocked
                ? "Start Wash ⚠"
                : "Start Wash ▶"}
        </button>
      </div>
    </div>
  );
}