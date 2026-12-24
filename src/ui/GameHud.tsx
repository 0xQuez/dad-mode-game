import { FOOTPRINTS } from "../engine/grid/index.ts";
import type { DishItem, DropErrorCode, MatchingSetAward, RackId, ValidAnchor } from "../engine/grid/index.ts";
import type { BlockedFeedback, GamePhase, OverheadAngle } from "../state/useGridGame.ts";
import type { ProjectedRacks } from "../scene/rackProjection.ts";
import { DishIcon } from "./DishIcon.tsx";

export function GameHud({
  phase,
  levelIndex,
  levelName,
  totalItems,
  placedCount,
  unplacedItems,
  activeRack,
  overheadAngle,
  selectedItem,
  validAnchors,
  canUndo,
  blockedFeedback,
  draggingItemId,
  dragSource,
  hoverCell,
  liveDragReason,
  liveMatchingSets,
  liveNestCount,
  liveCreviceIds,
  earlyWashConfirmOpen,
  projectedRacks,
  onBack,
  onUndo,
  onOpenSettings,
  onOpenRack,
  onSwapRack,
  onCycleOrientation,
  onRequestStartWash,
  onCancelEarlyWash,
  onConfirmStartWash,
}: {
  phase: GamePhase;
  levelIndex: number;
  levelName: string;
  totalItems: number;
  placedCount: number;
  unplacedItems: readonly DishItem[];
  activeRack: RackId;
  overheadAngle: OverheadAngle;
  selectedItem: DishItem | null;
  validAnchors: readonly ValidAnchor[];
  canUndo: boolean;
  blockedFeedback: BlockedFeedback | null;
  draggingItemId: string | null;
  dragSource: "rack" | "inventory" | null;
  hoverCell: { x: number; z: number } | null;
  liveDragReason: { code: DropErrorCode; reason: string } | null;
  liveMatchingSets: readonly MatchingSetAward[];
  liveNestCount: number;
  liveCreviceIds: readonly string[];
  earlyWashConfirmOpen: boolean;
  projectedRacks: ProjectedRacks | null;
  onBack: () => void;
  onUndo: () => void;
  onOpenSettings: () => void;
  onOpenRack: (rack: RackId) => void;
  onSwapRack: () => void;
  onCycleOrientation: () => void;
  onRequestStartWash: () => void;
  onCancelEarlyWash: () => void;
  onConfirmStartWash: () => void;
}) {
  const isFront = phase === "front";
  const isOverhead = phase === "overhead";
  const isWashing = phase === "washing";
  const allLoaded = unplacedItems.length === 0;
  const leftover = unplacedItems.length;
  const canRotate = selectedItem ? FOOTPRINTS[selectedItem.archetype].length > 1 : false;
  const hasNestOption = validAnchors.some((a) => a.hostItemId);
  const hasCreviceOption = validAnchors.some((a) => a.isCrevice);

  return (
    <>
      {/* Top HUD Bar */}
      {(isFront || isOverhead) && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: "50%",
            transform: "translateX(-50%)",
            width: "100%",
            maxWidth: 440,
            zIndex: 20,
            padding: "max(12px, env(safe-area-inset-top)) 12px 0",
            pointerEvents: "none",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <button
              type="button"
              className="icon-circle"
              aria-label="Back"
              onClick={onBack}
              style={{ pointerEvents: "auto", flexShrink: 0 }}
            >
              <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                <path d="M15 18l-6-6 6-6" />
              </svg>
            </button>

            <div
              className="hud-pill"
              style={{
                flex: 1,
                minWidth: 0,
                height: 44,
                padding: "0 10px",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 6,
                pointerEvents: "auto",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 7, minWidth: 0 }}>
                <span
                  style={{
                    padding: "2px 8px",
                    borderRadius: 999,
                    background: "#f6b93b",
                    color: "#4a2b05",
                    fontSize: 12,
                    fontWeight: 800,
                    flexShrink: 0,
                  }}
                >
                  LV {levelIndex}
                </span>
                <span
                  style={{
                    fontSize: 13.5,
                    fontWeight: 800,
                    color: "#17343a",
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                  }}
                >
                  {levelName}
                </span>
              </div>
              {/* Progress Dots */}
              <div style={{ display: "flex", gap: 3, flexShrink: 0 }} aria-label={`${placedCount} of ${totalItems} dishes loaded`}>
                {Array.from({ length: totalItems }).map((_, i) => (
                  <span
                    key={i}
                    style={{
                      width: 7.5,
                      height: 7.5,
                      borderRadius: "50%",
                      background: i < placedCount ? "#58c459" : "#cfdbe0",
                      border: i < placedCount ? "1.5px solid #359337" : "none",
                    }}
                  />
                ))}
              </div>
            </div>

            {isOverhead && (
              <button
                type="button"
                className="icon-circle"
                aria-label="Undo"
                disabled={!canUndo}
                onClick={onUndo}
                style={{ pointerEvents: "auto", flexShrink: 0 }}
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M9 14L4 9l5-5" />
                  <path d="M20 20v-7a4 4 0 0 0-4-4H4" />
                </svg>
              </button>
            )}

            <button
              type="button"
              className="icon-circle"
              aria-label="Settings"
              onClick={onOpenSettings}
              style={{ pointerEvents: "auto", flexShrink: 0 }}
            >
              <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="3.2" />
                <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
              </svg>
            </button>
          </div>

          {/* Sub-bar in Front View: Compact instruction pill clear of both racks */}
          {isFront && (
            <div style={{ marginTop: 8, display: "flex", justifyContent: "center" }}>
              <div
                className="hud-pill"
                style={{
                  padding: "4px 14px",
                  fontSize: 12.5,
                  fontWeight: 800,
                  color: "#156d67",
                }}
              >
                Tap a rack to start loading
              </div>
            </div>
          )}

          {/* Sub-bar in Overhead View: Active Rack + Angle pill, Rotate button, Live Bonuses */}
          {isOverhead && (
            <div style={{ marginTop: 10, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
              <div
                className="hud-pill"
                style={{
                  padding: "5px 13px",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 7,
                  fontSize: 13.5,
                  fontWeight: 800,
                  color: "#17343a",
                  pointerEvents: "auto",
                }}
              >
                <span style={{ width: 9, height: 9, borderRadius: 3, background: "#f6b93b" }} />
                {activeRack === "top" ? "Top rack" : "Bottom rack"} · {overheadAngle}°
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: 6, pointerEvents: "auto" }}>
                {canRotate && (
                  <button
                    type="button"
                    className="btn-3d btn-white"
                    onClick={onCycleOrientation}
                    style={{ padding: "5px 13px", fontSize: 13.5 }}
                  >
                    ↻ Rotate
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Live Bonus & Nesting Badges */}
          {isOverhead && (
            <div
              style={{
                marginTop: 8,
                display: "flex",
                flexWrap: "wrap",
                gap: 6,
                justifyContent: "center",
              }}
            >
              {hasNestOption && (
                <div className="bonus-pill-purple anim-pop">
                  <span>◎</span> Nest +50 · 0 extra units
                </div>
              )}
              {hasCreviceOption && (
                <div className="bonus-pill-gold anim-pop">
                  <span>◆</span> Tight Fit +40
                </div>
              )}
              {liveMatchingSets.map((s, idx) => (
                <div key={`ms-${idx}`} className="bonus-pill-gold anim-pop">
                  <span>★</span> {s.itemIds.length}× Match! +{s.points}
                </div>
              ))}
              {liveNestCount > 0 && !hasNestOption && (
                <div className="bonus-pill-purple anim-pop">
                  <span>◎</span> Nested! +{liveNestCount * 50}
                </div>
              )}
              {liveCreviceIds.length > 0 && !hasCreviceOption && (
                <div className="bonus-pill-gold anim-pop">
                  <span>◆</span> Crevice! +{liveCreviceIds.length * 40}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Live Drag Invalid Reason Pill (while dragging over an invalid cell) */}
      {isOverhead && draggingItemId && liveDragReason && !blockedFeedback && (
        <div
          data-live-drag-reason="true"
          role="status"
          style={{
            position: "fixed",
            top: "17%",
            left: "50%",
            transform: "translateX(-50%)",
            zIndex: 32,
            pointerEvents: "none",
            display: "inline-flex",
            alignItems: "center",
            gap: 8,
            padding: "8px 16px",
            borderRadius: 999,
            background: "#EA5B45",
            color: "#ffffff",
            fontWeight: 800,
            fontSize: 14,
            boxShadow: "0 4px 0 #B83C2B, 0 8px 18px rgba(10, 34, 34, 0.28)",
          }}
        >
          <span
            style={{
              width: 20,
              height: 20,
              borderRadius: "50%",
              background: "rgba(255,255,255,0.22)",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              fontWeight: 800,
              fontSize: 12,
            }}
          >
            ✕
          </span>
          {liveDragReason.reason}
        </div>
      )}

      {/* Off-Rack Return-to-Dirty-Dishes Hint Pill (when dragging a placed dish off the rack) */}
      {isOverhead && draggingItemId && dragSource === "rack" && !hoverCell && (
        <div
          data-drag-off-rack-pill="true"
          role="status"
          style={{
            position: "fixed",
            top: "17%",
            left: "50%",
            transform: "translateX(-50%)",
            zIndex: 32,
            pointerEvents: "none",
            display: "inline-flex",
            alignItems: "center",
            gap: 7,
            padding: "8px 16px",
            borderRadius: 999,
            background: "#FFF8E3",
            border: "2.5px solid #F2B33D",
            color: "#5A3A05",
            fontWeight: 800,
            fontSize: 13.5,
            boxShadow: "0 4px 0 #C98A1E, 0 8px 18px rgba(10, 34, 34, 0.24)",
          }}
        >
          ↩ Release to return to dirty dishes
        </div>
      )}

      {/* Blocked Drop Reason Pill (centered over rack with wobble) */}
      {isOverhead && blockedFeedback && (
        <div
          key={blockedFeedback.ts}
          className="anim-wobble"
          role="alert"
          style={{
            position: "fixed",
            top: "42%",
            left: "50%",
            transform: "translateX(-50%)",
            zIndex: 35,
            pointerEvents: "none",
          }}
        >
          <div className="reason-pill">
            <span
              style={{
                width: 22,
                height: 22,
                borderRadius: "50%",
                background: "#ffffff",
                color: "#dd3d31",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                fontWeight: 800,
                fontSize: 13,
              }}
            >
              ✕
            </span>
            {blockedFeedback.reason}
          </div>
        </div>
      )}

      {/* Front View: 3D-Projected Perspective Rack Outlines + Attached Label Pills */}
      {isFront && projectedRacks && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 15,
            pointerEvents: "none",
          }}
        >
          <svg
            width="100%"
            height="100%"
            style={{ position: "absolute", inset: 0, overflow: "visible", pointerEvents: "none" }}
          >
            {(["top", "bottom"] as const).map((rackId) => {
              const outline = projectedRacks[rackId];
              const pts = outline.hull.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
              return (
                <polygon
                  key={rackId}
                  points={pts}
                  role="button"
                  tabIndex={0}
                  aria-label={rackId === "top" ? "Open Top rack" : "Open Bottom rack"}
                  onClick={() => onOpenRack(rackId)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") onOpenRack(rackId);
                  }}
                  style={{
                    fill: "rgba(246, 185, 59, 0.09)",
                    stroke: "#f6b93b",
                    strokeWidth: 3.5,
                    strokeDasharray: "10 7",
                    strokeLinejoin: "round",
                    pointerEvents: "all",
                    cursor: "pointer",
                  }}
                />
              );
            })}
          </svg>

          {(["top", "bottom"] as const).map((rackId) => {
            const outline = projectedRacks[rackId];
            return (
              <button
                key={`pill-${rackId}`}
                type="button"
                onClick={() => onOpenRack(rackId)}
                style={{
                  position: "fixed",
                  left: outline.labelX,
                  top: outline.labelY,
                  transform: "translate(-50%, -50%)",
                  pointerEvents: "auto",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 7,
                  padding: "5px 13px 5px 7px",
                  borderRadius: 999,
                  background: "#136863",
                  color: "#ffffff",
                  fontSize: 14,
                  fontWeight: 800,
                  boxShadow: "0 4px 12px rgba(0,0,0,0.28)",
                  border: "2px solid rgba(255,255,255,0.28)",
                  whiteSpace: "nowrap",
                }}
              >
                <span
                  style={{
                    width: 22,
                    height: 22,
                    borderRadius: "50%",
                    background: "#f6b93b",
                    color: "#4a2b05",
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: 13,
                  }}
                >
                  {rackId === "top" ? "1" : "2"}
                </span>
                {rackId === "top" ? "Top rack" : "Bottom rack"}
              </button>
            );
          })}
        </div>
      )}

      {/* Overhead View Bottom Controls: Swap Rack + Start Wash */}
      {isOverhead && (
        <div
          style={{
            position: "fixed",
            left: "50%",
            bottom: 92,
            transform: "translateX(-50%)",
            width: "100%",
            maxWidth: 420,
            padding: "0 14px",
            zIndex: 25,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 8,
            pointerEvents: "none",
          }}
        >
          {/* Early-wash live warning pills when partially loaded */}
          {placedCount > 0 && !allLoaded && (
            <div style={{ width: "100%", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
              <span
                style={{
                  padding: "3px 10px",
                  borderRadius: 999,
                  background: "rgba(18, 66, 68, 0.85)",
                  color: "#e6faf8",
                  fontSize: 11.5,
                  fontWeight: 700,
                }}
              >
                3 stars need a full load
              </span>
              <span
                style={{
                  padding: "4px 11px",
                  borderRadius: 999,
                  background: "#e5483b",
                  color: "#ffffff",
                  fontSize: 12,
                  fontWeight: 800,
                  boxShadow: "0 3px 0 #a9281e",
                }}
              >
                −150 pts × {leftover} leftover
              </span>
            </div>
          )}

          <div
            style={{
              width: "100%",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 10,
              pointerEvents: "auto",
            }}
          >
            <button
              type="button"
              className="btn-3d btn-gold"
              onClick={onSwapRack}
              style={{
                padding: "11px 22px",
                fontSize: 18,
                minWidth: placedCount > 0 ? 124 : 168,
              }}
            >
              {activeRack === "top" ? "↓ Bottom" : "↑ Top"}
            </button>

            {placedCount > 0 && !allLoaded && (
              <button
                type="button"
                className={`btn-3d ${allLoaded ? "btn-green anim-pulse-gold" : "btn-white"}`}
                onClick={onRequestStartWash}
                style={{
                  flex: 1,
                  padding: "11px 18px",
                  fontSize: 18,
                  color: allLoaded ? "#ffffff" : "#156d67",
                }}
              >
                Start Wash
                {!allLoaded && (
                  <span style={{ fontSize: 13, fontWeight: 800, color: "#dd3d31" }}>
                    · {leftover} left
                  </span>
                )}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Early Wash Confirmation Modal */}
      {earlyWashConfirmOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Early wash confirmation"
          onClick={onCancelEarlyWash}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 60,
            background: "rgba(10, 44, 46, 0.56)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 18,
          }}
        >
          <div
            className="anim-pop"
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: 350,
              background: "#ffffff",
              borderRadius: 28,
              padding: "24px 20px 20px",
              textAlign: "center",
              boxShadow: "0 18px 44px rgba(10, 40, 42, 0.38)",
            }}
          >
            <h2 style={{ margin: "0 0 12px", fontSize: 24, fontWeight: 800, color: "#17343a" }}>
              {leftover} {leftover === 1 ? "dish" : "dishes"} left behind
            </h2>

            <div style={{ display: "flex", justifyContent: "center", flexWrap: "wrap", gap: 8, marginBottom: 14 }}>
              {unplacedItems.map((it) => (
                <div
                  key={it.id}
                  style={{
                    width: 54,
                    height: 54,
                    borderRadius: 14,
                    background: "#eef8f9",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <DishIcon archetype={it.archetype} variantId={it.variantId} size={38} />
                </div>
              ))}
            </div>

            <div
              style={{
                display: "inline-block",
                padding: "5px 14px",
                borderRadius: 999,
                background: "#fde8e6",
                color: "#c82d22",
                fontSize: 13.5,
                fontWeight: 800,
                marginBottom: 10,
              }}
            >
              −150 pts each · −{leftover * 150} pts total
            </div>

            <p style={{ margin: "0 0 18px", fontSize: 14.5, fontWeight: 600, color: "#4e6d73", lineHeight: 1.35 }}>
              3 stars need every dish loaded.
              <br />
              Wash anyway?
            </p>

            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <button
                type="button"
                className="btn-3d btn-green"
                onClick={onCancelEarlyWash}
                style={{ width: "100%", padding: "13px 18px", fontSize: 18 }}
              >
                Keep loading
              </button>
              <button
                type="button"
                className="btn-3d btn-white"
                onClick={onConfirmStartWash}
                style={{ width: "100%", padding: "12px 18px", fontSize: 17, color: "#156d67" }}
              >
                Wash anyway
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Washing Animation Overlay */}
      {isWashing && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 45,
            pointerEvents: "none",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "flex-end",
            paddingBottom: "max(54px, env(safe-area-inset-bottom))",
          }}
        >
          <div
            className="hud-pill anim-pop"
            style={{
              padding: "12px 26px",
              display: "inline-flex",
              alignItems: "center",
              gap: 10,
              fontSize: 20,
              fontWeight: 800,
              color: "#156d67",
            }}
          >
            <span className="anim-bubble" style={{ fontSize: 22 }}>
              🫧
            </span>
            Running wash cycle…
          </div>
        </div>
      )}
    </>
  );
}
