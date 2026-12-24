import { useEffect, useRef, useState } from "react";
import { DRAG_THRESHOLD_PX, exceededDragThreshold } from "../state/useGridGame.ts";
import type { DishItem, GridPlacement, RackId } from "../engine/grid/types.ts";
import { DishIcon } from "./DishIcon.tsx";
import { groupDirtyDishes } from "./trayModel.ts";
import type { DishGroup } from "./trayModel.ts";

function DishTypeRow({
  group,
  interactive,
  highlighted,
  onPick,
  onPointerDown,
  draggable = false,
}: {
  group: DishGroup;
  interactive: boolean;
  highlighted?: boolean;
  onPick?: () => void;
  onPointerDown?: (e: React.PointerEvent<HTMLButtonElement>) => void;
  draggable?: boolean;
}) {
  const content = (
    <>
      <div
        style={{
          width: 60,
          height: 60,
          borderRadius: 18,
          background: "#e1f5f3",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
          boxShadow: "inset 0 -2px 0 rgba(20, 100, 95, 0.08)",
        }}
      >
        <DishIcon archetype={group.archetype} variantId={group.variantId} size={46} />
      </div>

      <div style={{ flex: 1, minWidth: 0 }}>
        <div
          style={{
            fontSize: 18.5,
            fontWeight: 800,
            color: "#153735",
            lineHeight: 1.08,
          }}
        >
          {group.label}
        </div>
        {group.tag && (
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              marginTop: 4,
              padding: "2px 10px",
              borderRadius: 999,
              background: group.tag.bg,
              color: group.tag.color,
              fontSize: 11.5,
              fontWeight: 800,
              lineHeight: 1.25,
            }}
          >
            {group.tag.text}
          </span>
        )}
        <div
          style={{
            marginTop: group.tag ? 3 : 4,
            fontSize: 12,
            fontWeight: 700,
            color: "#3f6361",
            lineHeight: 1.25,
          }}
        >
          {group.hint}
        </div>
      </div>

      <span
        style={{
          minWidth: 52,
          height: 36,
          padding: "0 12px",
          borderRadius: 999,
          background: "linear-gradient(180deg, #25a79d 0%, #1a8b82 100%)",
          boxShadow: "0 3px 0 #126660",
          color: "#ffffff",
          fontSize: 16,
          fontWeight: 800,
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
        }}
      >
        ×{group.count}
      </span>
    </>
  );

  const rowStyle: React.CSSProperties = {
    width: "100%",
    minHeight: 84,
    padding: "10px 14px",
    borderRadius: 24,
    background: "#fffaf0",
    border: highlighted ? "3px solid #f5b32e" : "2px solid rgba(255, 255, 255, 0.85)",
    boxShadow: highlighted
      ? "0 0 0 3px rgba(245, 179, 46, 0.45), 0 5px 0 #c78112"
      : "0 5px 0 #cfc09f, 0 8px 18px rgba(10, 48, 45, 0.16)",
    display: "flex",
    alignItems: "center",
    gap: 12,
    textAlign: "left",
    transition: "border-color 100ms ease, box-shadow 100ms ease, transform 100ms ease",
  };

  if (!interactive) {
    return (
      <div data-intro-dish-group={group.archetype} style={rowStyle}>
        {content}
      </div>
    );
  }

  return (
    <button
      type="button"
      data-dish-group={group.archetype}
      data-highlighted={highlighted ? "true" : "false"}
      onPointerDown={onPointerDown}
      onClick={onPick}
      style={{
        ...rowStyle,
        cursor: draggable ? "grab" : "pointer",
        touchAction: draggable ? "none" : "manipulation",
      }}
    >
      {content}
    </button>
  );
}

interface InventoryIntroProps {
  levelIndex: number;
  levelName: string;
  items: readonly DishItem[];
  onStartLoading: () => void;
  onOpenSettings: () => void;
}

/**
 * §17.1 "Today's dirty dishes" (v6-01-todays-dishes.png):
 * Full-screen teal sheet with 4 cream rows, read-only preview, note pill, and big mustard "Let's load!" CTA.
 */
export function InventoryIntroScreen({
  levelIndex,
  levelName,
  items,
  onStartLoading,
  onOpenSettings,
}: InventoryIntroProps) {
  const groups = groupDirtyDishes(items);

  return (
    <section
      data-level-inventory-pane="true"
      aria-label="Today's dirty dishes"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 28,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        padding: "max(14px, env(safe-area-inset-top)) 14px max(16px, env(safe-area-inset-bottom))",
        background:
          "radial-gradient(circle at 50% 8%, #2eb5aa 0%, #209e95 54%, #167a73 100%)",
        overflowY: "auto",
      }}
    >
      {/* Top row: Level chip top-left + settings gear top-right */}
      <div
        style={{
          width: "100%",
          maxWidth: 400,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 12,
        }}
      >
        <div
          className="hud-pill"
          style={{
            padding: "8px 16px",
            fontSize: 13.5,
            fontWeight: 800,
            color: "#153a38",
            letterSpacing: "0.01em",
          }}
        >
          LEVEL {levelIndex} · {levelName}
        </div>
        <button
          type="button"
          className="btn-3d btn-white"
          onClick={onOpenSettings}
          aria-label="Settings"
          style={{ width: 44, height: 44, borderRadius: "50%", fontSize: 19 }}
        >
          ⚙
        </button>
      </div>

      {/* Teal sheet container sliding up over 250 ms (§17.1) */}
      <div
        style={{
          width: "100%",
          maxWidth: 400,
          flex: "1 0 auto",
          background: "linear-gradient(180deg, #1b8b83 0%, #146f69 100%)",
          borderRadius: 32,
          padding: "20px 14px 18px",
          boxShadow:
            "inset 0 2px 0 rgba(255, 255, 255, 0.16), 0 14px 36px rgba(8, 44, 42, 0.28)",
          display: "flex",
          flexDirection: "column",
          gap: 11,
          animation: "v6SlideUp 250ms ease-out both",
        }}
      >
        <div style={{ textAlign: "center", marginBottom: 4 }}>
          <h1
            style={{
              fontSize: 28,
              fontWeight: 800,
              color: "#ffffff",
              lineHeight: 1.08,
              textShadow: "0 2px 0 rgba(10, 50, 48, 0.25)",
            }}
          >
            Today&apos;s dirty dishes
          </h1>
          <p
            style={{
              marginTop: 4,
              fontSize: 13.5,
              fontWeight: 700,
              color: "rgba(232, 255, 252, 0.9)",
            }}
          >
            {items.length} dishes · everything to pack in this load
          </p>
        </div>

        {/* 4 cream rows in Level 1 order */}
        <div style={{ display: "flex", flexDirection: "column", gap: 11 }}>
          {groups.map((g) => (
            <DishTypeRow key={g.key} group={g} interactive={false} />
          ))}
        </div>

        {/* Two-line note pill */}
        <div
          style={{
            marginTop: 4,
            padding: "11px 14px",
            borderRadius: 18,
            background: "rgba(10, 62, 59, 0.45)",
            textAlign: "center",
            fontSize: 12.5,
            fontWeight: 700,
            color: "rgba(240, 255, 253, 0.94)",
            lineHeight: 1.4,
          }}
        >
          Tap <span style={{ color: "#ffd466", fontWeight: 800 }}>Dirty dishes</span> during play to
          pick any dish.
          <br />
          The game never picks the next dish for you.
        </div>

        {/* Big mustard "Let's load!" button (330 x 72 px feel) */}
        <button
          type="button"
          data-lets-load-btn="true"
          className="btn-3d"
          onClick={onStartLoading}
          style={{
            marginTop: "auto",
            width: "100%",
            height: 68,
            borderRadius: 24,
            background: "linear-gradient(180deg, #ffd466 0%, #f5b32e 100%)",
            boxShadow:
              "0 6px 0 #c78112, 0 10px 22px rgba(10, 44, 42, 0.25), inset 0 2px 0 rgba(255,255,255,0.5)",
            color: "#4d2f04",
            fontSize: 22,
            fontWeight: 800,
            letterSpacing: "0.01em",
          }}
        >
          Let&apos;s load!
        </button>
      </div>
    </section>
  );
}

interface PinnedDishTrayProps {
  items: readonly DishItem[];
  unplacedItems: readonly DishItem[];
  placements: readonly GridPlacement[];
  activeRack: RackId;
  selectedItemId: string | null;
  draggingItemId: string | null;
  dragSource: "rack" | "inventory" | null;
  dragOverTray: boolean;
  hoverCell: { x: number; z: number } | null;
  onSelectItem: (id: string | null) => void;
  onStartDrag: (id: string) => void;
  onSwapRack: () => void;
  onRequestStartWash: () => void;
}

/**
 * Permanently visible overhead bottom dock ("crummy kitchen sink"):
 * - Slim control row directly above the tray: Top/Bottom rack swap + Start Wash
 * - Permanently open grouped dish tray showing all remaining dirty dishes with ×N counts
 * - Nothing auto-selected: press-and-drag straight onto the rack (primary) or tap-to-select (fallback)
 * - Dragging a placed dish back onto the tray returns it to the sink
 */
export function PinnedDishTray({
  items,
  unplacedItems,
  placements,
  activeRack,
  selectedItemId,
  draggingItemId,
  dragSource,
  dragOverTray,
  hoverCell,
  onSelectItem,
  onStartDrag,
  onSwapRack,
  onRequestStartWash,
}: PinnedDishTrayProps) {
  const groups = groupDirtyDishes(unplacedItems, activeRack);
  const allLoaded = unplacedItems.length === 0;
  const placedCount = placements.length;
  const leftover = unplacedItems.length;
  const isRackReturning = dragOverTray && dragSource === "rack";

  const [dragPointer, setDragPointer] = useState<{ x: number; y: number } | null>(null);
  const pendingDragRef = useRef<{
    itemId: string;
    startX: number;
    startY: number;
    triggered: boolean;
  } | null>(null);
  const suppressClickRef = useRef(false);

  const draggingItem = draggingItemId
    ? items.find((i) => i.id === draggingItemId) ?? null
    : null;

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (draggingItemId) {
        setDragPointer({ x: e.clientX, y: e.clientY });
      }
      const pending = pendingDragRef.current;
      if (!pending || pending.triggered) return;
      if (exceededDragThreshold(pending.startX, pending.startY, e.clientX, e.clientY, DRAG_THRESHOLD_PX)) {
        pending.triggered = true;
        suppressClickRef.current = true;
        setDragPointer({ x: e.clientX, y: e.clientY });
        onStartDrag(pending.itemId);
      }
    };
    const onUp = () => {
      const pending = pendingDragRef.current;
      pendingDragRef.current = null;
      setDragPointer(null);
      if (pending?.triggered) {
        window.setTimeout(() => {
          suppressClickRef.current = false;
        }, 80);
      }
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, [draggingItemId, onStartDrag]);

  const handleCardPointerDown = (group: DishGroup, e: React.PointerEvent<HTMLButtonElement>) => {
    const nextItem = group.dirtyItems[0];
    if (!nextItem) return;
    pendingDragRef.current = {
      itemId: nextItem.id,
      startX: e.clientX,
      startY: e.clientY,
      triggered: false,
    };
  };

  const handleCardClick = (group: DishGroup) => {
    if (suppressClickRef.current) return;
    const isGroupSelected = Boolean(
      selectedItemId && group.dirtyItems.some((it) => it.id === selectedItemId),
    );
    if (isGroupSelected) {
      onSelectItem(null);
    } else if (group.dirtyItems[0]) {
      onSelectItem(group.dirtyItems[0].id);
    }
  };

  return (
    <>
      {/* Floating drag follower while dragging out of the sink tray (before entering the 3D rack) */}
      {draggingItem && !hoverCell && dragPointer && (
        <div
          data-drag-follower="true"
          style={{
            position: "fixed",
            left: dragPointer.x,
            top: dragPointer.y - 38,
            transform: "translate(-50%, -50%)",
            zIndex: 45,
            pointerEvents: "none",
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            padding: "6px 12px 6px 8px",
            borderRadius: 999,
            background: "#FFFDF5",
            border: "2.5px solid #F2B33D",
            boxShadow: "0 6px 18px rgba(10, 40, 38, 0.28)",
          }}
        >
          <DishIcon archetype={draggingItem.archetype} variantId={draggingItem.variantId} size={30} />
          <span style={{ fontSize: 12.5, fontWeight: 800, color: "#4D2F04", whiteSpace: "nowrap" }}>
            {isRackReturning ? "Return to sink" : draggingItem.label.replace(/\s+#?\d+$/, "")}
          </span>
        </div>
      )}

      {/* Permanent bottom dock: Slim Action Row + Sink Inventory Tray */}
      <div
        style={{
          position: "fixed",
          left: 0,
          right: 0,
          bottom: 0,
          zIndex: 22,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          pointerEvents: "none",
        }}
      >
        {/* Slim Action Row between rack and sink tray: Top/Bottom Swap + Start Wash */}
        <div
          data-overhead-controls="true"
          style={{
            width: "100%",
            maxWidth: 460,
            padding: "0 12px 8px",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            pointerEvents: "none",
          }}
        >
          <button
            type="button"
            className="btn-3d btn-gold"
            onClick={onSwapRack}
            style={{
              pointerEvents: "auto",
              padding: "8px 16px",
              fontSize: 15,
              minWidth: placedCount > 0 ? 114 : 148,
              borderRadius: 999,
            }}
          >
            {activeRack === "top" ? "↓ Bottom" : "↑ Top"}
          </button>

          {placedCount > 0 && (
            <button
              type="button"
              data-start-wash-all-loaded={allLoaded ? "true" : undefined}
              className="btn-3d btn-green"
              onClick={onRequestStartWash}
              style={{
                pointerEvents: "auto",
                flex: allLoaded ? 1 : undefined,
                padding: allLoaded ? "9px 20px" : "8px 15px",
                fontSize: allLoaded ? 16.5 : 15,
                borderRadius: 999,
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 6,
                whiteSpace: "nowrap",
              }}
            >
              <span>▶</span>
              <span>Start Wash</span>
              {!allLoaded && (
                <span
                  style={{
                    marginLeft: 2,
                    padding: "1px 7px",
                    borderRadius: 999,
                    background: "rgba(18, 56, 22, 0.25)",
                    fontSize: 11.5,
                    fontWeight: 800,
                  }}
                >
                  {leftover} left
                </span>
              )}
            </button>
          )}
        </div>

        {/* Permanently visible Sink Inventory Tray */}
        <section
          data-sink-tray="true"
          data-drag-over-tray={isRackReturning ? "true" : "false"}
          aria-label="Dirty dishes tray"
          style={{
            width: "100%",
            maxWidth: 460,
            pointerEvents: "auto",
            background: isRackReturning
              ? "linear-gradient(180deg, #FFF7DC 0%, #FDEBB8 100%)"
              : "linear-gradient(180deg, #FFFDF7 0%, #F3ECE0 100%)",
            borderTop: isRackReturning ? "3px solid #F2B33D" : "2px solid #DFD5C2",
            borderLeft: "1px solid rgba(255, 255, 255, 0.7)",
            borderRight: "1px solid rgba(255, 255, 255, 0.7)",
            borderRadius: "20px 20px 0 0",
            boxShadow: isRackReturning
              ? "0 -8px 24px rgba(242, 179, 61, 0.34)"
              : "0 -6px 20px rgba(8, 44, 42, 0.18)",
            padding: "8px 10px max(10px, env(safe-area-inset-bottom))",
            transition: "background 120ms ease, border-color 120ms ease, box-shadow 120ms ease",
          }}
        >
          {/* Compact tray header */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "0 4px 6px",
              gap: 8,
            }}
          >
            <span
              style={{
                fontSize: 12,
                fontWeight: 800,
                color: isRackReturning ? "#7A4B00" : allLoaded ? "#2F7D27" : "#1B4643",
                letterSpacing: "0.01em",
              }}
            >
              {isRackReturning
                ? "↩ Drop here to return to sink"
                : allLoaded
                  ? "✓ All loaded!"
                  : `Dirty dishes · ${leftover} left`}
            </span>
            {!allLoaded && !isRackReturning && (
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  color: "#5C7572",
                }}
              >
                Drag onto rack or tap
              </span>
            )}
          </div>

          {/* All-loaded empty state OR grouped dish cards */}
          {allLoaded ? (
            <div
              data-tray-all-loaded="true"
              style={{
                minHeight: 92,
                borderRadius: 16,
                background: "linear-gradient(180deg, #E8F8E2 0%, #D9F2CF 100%)",
                border: "2px solid #78C868",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                gap: 3,
                padding: "10px 14px",
                textAlign: "center",
              }}
            >
              <div style={{ fontSize: 16, fontWeight: 800, color: "#25631E" }}>
                ✓ All loaded!
              </div>
              <div style={{ fontSize: 12, fontWeight: 700, color: "#3A7A32" }}>
                Every dish is in the rack — tap Start Wash above
              </div>
            </div>
          ) : (
            <div
              data-tray-grid="true"
              style={
                groups.length <= 4
                  ? {
                      display: "flex",
                      justifyContent: "center",
                      gap: 7,
                    }
                  : {
                      display: "flex",
                      gap: 7,
                      overflowX: "auto",
                      paddingBottom: 2,
                    }
              }
            >
              {groups.map((group) => {
                const isSelected = Boolean(
                  selectedItemId &&
                    !draggingItemId &&
                    group.dirtyItems.some((it) => it.id === selectedItemId),
                );
                const isBeingDragged = Boolean(
                  draggingItemId &&
                    group.dirtyItems.some((it) => it.id === draggingItemId),
                );

                return (
                  <button
                    key={group.key}
                    type="button"
                    data-tray-group={group.archetype}
                    data-tray-count={group.count}
                    data-selected={isSelected ? "true" : "false"}
                    data-wrong-rack={group.wrongRack ? "true" : "false"}
                    onPointerDown={(e) => handleCardPointerDown(group, e)}
                    onClick={() => handleCardClick(group)}
                    aria-label={`${group.label}, ${group.count} left${group.rackTag ? `, ${group.rackTag}` : ""}`}
                    style={{
                      position: "relative",
                      minHeight: 96,
                      minWidth: groups.length > 4 ? 84 : 0,
                      flex: groups.length > 4 ? "0 0 84px" : "1 1 0px",
                      maxWidth: groups.length <= 4 ? 104 : undefined,
                      padding: "8px 4px 7px",
                      borderRadius: 15,
                      background: isSelected ? "#FFF6D6" : "#FFFFFF",
                      border: isSelected
                        ? "2.5px solid #F2B33D"
                        : "1.5px solid #E4DCCB",
                      boxShadow: isSelected
                        ? "0 0 0 3px rgba(242, 179, 61, 0.28), 0 3px 0 #C98A1E"
                        : "0 3px 0 #D8CEBA",
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 2,
                      cursor: "grab",
                      touchAction: "none",
                      userSelect: "none",
                      opacity: isBeingDragged ? 0.45 : group.wrongRack ? 0.56 : 1,
                      transform: isSelected ? "translateY(-2px)" : "none",
                      transition: "transform 100ms ease, opacity 120ms ease, border-color 100ms ease, background 100ms ease",
                    }}
                  >
                    {/* Top-right ×N count pill */}
                    <span
                      data-tray-badge={group.archetype}
                      style={{
                        position: "absolute",
                        top: 4,
                        right: 4,
                        minWidth: 24,
                        height: 18,
                        padding: "0 5px",
                        borderRadius: 999,
                        background: "#1A8B82",
                        color: "#FFFFFF",
                        fontSize: 11,
                        fontWeight: 800,
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        lineHeight: 1,
                        boxShadow: "0 1px 0 #11625C",
                      }}
                    >
                      ×{group.count}
                    </span>

                    {/* Dish icon */}
                    <div
                      style={{
                        height: 46,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        marginTop: 2,
                      }}
                    >
                      <DishIcon archetype={group.archetype} variantId={group.variantId} size={44} />
                    </div>

                    {/* Dish label */}
                    <div
                      style={{
                        fontSize: 11.5,
                        fontWeight: 800,
                        color: "#153735",
                        lineHeight: 1.1,
                        textAlign: "center",
                        whiteSpace: "nowrap",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        maxWidth: "100%",
                      }}
                    >
                      {group.label}
                    </div>

                    {/* Optional compact rack-restriction tag */}
                    {group.rackTag ? (
                      <span
                        style={{
                          padding: "1px 5px",
                          borderRadius: 999,
                          background: group.wrongRack ? "#F5B32E" : "#E5F3F1",
                          color: group.wrongRack ? "#4D2F04" : "#1B5E58",
                          fontSize: 9.5,
                          fontWeight: 800,
                          lineHeight: 1.25,
                          whiteSpace: "nowrap",
                        }}
                      >
                        {group.rackTag}
                      </span>
                    ) : (
                      <span style={{ height: 13 }} aria-hidden="true" />
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </>
  );
}
