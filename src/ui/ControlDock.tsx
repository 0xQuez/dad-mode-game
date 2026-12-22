import { useState } from "react";
import type { Axis, PlacementResult, RackId, TurnDir } from "../engine";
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
  onRotateAxis: (axis: Axis, dir: TurnDir) => void;
  onCyclePose: (dir: TurnDir) => void;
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
  if (preview.reason === "basketCollision") return { text: "Hits silverware basket", tone: "bad" };
  if (preview.reason === "prongCollision") return { text: "Hits rack prong", tone: "bad" };
  if (preview.reason === "collision") return { text: "Overlap", tone: "bad" };
  if (preview.reason === "outOfBounds") return { text: "Outside rack", tone: "bad" };
  return { text: "Blocked", tone: "bad" };
}

const AXIS_CONTROLS: { axis: Axis; label: string; hint: string; keys: string }[] = [
  { axis: "x", label: "X", hint: "Pitch", keys: "W / S" },
  { axis: "y", label: "Y", hint: "Spin", keys: "A / D" },
  { axis: "z", label: "Z", hint: "Roll", keys: "Z / Shift+Z" },
];

export function ControlDock({
  activeRack,
  selection,
  ghostPreview,
  canUndo,
  placedCount,
  totalItems,
  anySprayBlocked,
  washPhase,
  onRotateAxis,
  onCyclePose,
  onSwitchRack,
  onConfirmPlace,
  onRemove,
  onCancel,
  onUndo,
  onReset,
  onStartWash,
}: ControlDockProps) {
  const [fineTuneOpen, setFineTuneOpen] = useState(false);
  if (selection) {
    const badge = statusBadge(ghostPreview);
    const canPlace = Boolean(ghostPreview?.ok);
    return (
      <div className={"control-dock placing" + (fineTuneOpen ? " fine-tune-open" : "")}>
        <div className="dock-status-row">
          <span className={"status-badge tone-" + badge.tone}>{badge.text}</span>
          <span className="orient-readout">
            {ARCHETYPE_SHORT_LABEL[selection.archetype]} · {shortOrientationLabel(selection.archetype, selection.orientation)}
          </span>
        </div>

        <div className="rotate-row">
          <button
            type="button"
            className="btn-rotate-back"
            onClick={() => onCyclePose(-1)}
            aria-label="Previous pose"
            title="Previous pose (Q / Shift+R / Shift+right-click)"
          >
            ↺
          </button>
          <button
            type="button"
            className="btn-rotate"
            onClick={() => onCyclePose(1)}
            title="Next pose (R / E / right-click)"
          >
            <span className="btn-rotate-icon" aria-hidden="true">↻</span>
            <span>Rotate</span>
            <span className="btn-rotate-keys">R</span>
          </button>
          <button
            type="button"
            className={"btn-finetune" + (fineTuneOpen ? " open" : "")}
            onClick={() => setFineTuneOpen((v) => !v)}
            aria-expanded={fineTuneOpen}
            title="Show the X / Y / Z ±90° controls"
          >
            Fine-tune {fineTuneOpen ? "▴" : "▾"}
          </button>
        </div>

        {fineTuneOpen && (
          <div className="axis-row" role="group" aria-label="Fine-tune: 3-axis rotation around item center">
            {AXIS_CONTROLS.map(({ axis, label, hint, keys }) => (
              <div key={axis} className={"axis-pill axis-" + axis} title={`Rotate ±90° around ${label} (${hint}) · Keys: ${keys}`}>
                <button
                  type="button"
                  className="axis-step"
                  data-axis={axis}
                  data-dir="-1"
                  aria-label={`Rotate ${label} -90°`}
                  onClick={() => onRotateAxis(axis, -1)}
                >
                  −
                </button>
                <span className="axis-tag">
                  <span className="axis-dot" aria-hidden="true" />
                  {label}
                  <span className="axis-sub">{hint}</span>
                </span>
                <button
                  type="button"
                  className="axis-step"
                  data-axis={axis}
                  data-dir="1"
                  aria-label={`Rotate ${label} +90°`}
                  onClick={() => onRotateAxis(axis, 1)}
                >
                  +
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="dock-actions">
          <button
            type="button"
            className="btn-secondary"
            onClick={() => onSwitchRack()}
            title="Switch between Bottom and Top rack (Tab)"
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
          {fineTuneOpen && (
            <button
              type="button"
              className="btn-ghost btn-finetune-done"
              onClick={() => setFineTuneOpen(false)}
              title="Hide the X / Y / Z controls and go back to Rotate"
            >
              ↺ Rotate
            </button>
          )}
          <div className="dock-spacer" />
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
