import { useEffect, useRef, useState } from "react";
import { LONG_PRESS_MS } from "../state/orientationOptions";
import { DRAG_THRESHOLD_PX, exceededDragThreshold } from "../state/useGridGame.ts";
import type { DishItem, GridPlacement, RackId } from "../engine/grid/types.ts";
import { DishIcon } from "./DishIcon.tsx";
import { groupDirtyDishes } from "./trayModel.ts";
import type { DishGroup } from "./trayModel.ts";

interface InventoryIntroProps {
  levelIndex: number;
  levelName: string;
  items: readonly DishItem[];
  onStartLoading: () => void;
  onOpenSettings: () => void;
}

/**
 * Compact floating translucent modal ("Today's dirty dishes") that fades in over the open
 * 3D dishwasher. Sized with 100dvh / 100svh + safe-area insets so the yellow CTA stays
 * completely visible above iOS Safari's bottom toolbar even on shorter mobile viewports.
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
        height: "100dvh",
        maxHeight: "100dvh",
        zIndex: 28,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "space-between",
        padding:
          "max(10px, env(safe-area-inset-top)) 14px max(16px, env(safe-area-inset-bottom))",
        background: "rgba(9, 44, 41, 0.36)",
        backdropFilter: "blur(3px)",
        WebkitBackdropFilter: "blur(3px)",
      }}
    >
      {/* Top row: Level chip + settings gear */}
      <div
        style={{
          width: "100%",
          maxWidth: 380,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexShrink: 0,
        }}
      >
        <div
          className="hud-pill"
          style={{
            padding: "6px 14px",
            fontSize: 13,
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
          style={{ width: 40, height: 40, borderRadius: "50%", fontSize: 18 }}
        >
          ⚙
        </button>
      </div>

      {/* Compact floating translucent modal card */}
      <div
        data-intro-modal="true"
        style={{
          width: "100%",
          maxWidth: 372,
          maxHeight: "calc(100svh - 74px)",
          margin: "auto 0",
          background: "rgba(21, 118, 111, 0.86)",
          backdropFilter: "blur(10px)",
          WebkitBackdropFilter: "blur(10px)",
          border: "2px solid rgba(255, 255, 255, 0.28)",
          borderRadius: 28,
          padding: "14px 12px 12px",
          boxShadow:
            "inset 0 2px 0 rgba(255, 255, 255, 0.22), 0 18px 40px rgba(7, 38, 36, 0.42)",
          display: "flex",
          flexDirection: "column",
          gap: 8,
          animation: "introModalFadeIn 260ms ease-out both",
          overflowY: "auto",
        }}
      >
        <h1
          style={{
            margin: "0 0 2px",
            textAlign: "center",
            fontSize: 23,
            fontWeight: 800,
            color: "#ffffff",
            lineHeight: 1.08,
            textShadow: "0 2px 0 rgba(10, 50, 48, 0.28)",
          }}
        >
          Today&apos;s dirty dishes
        </h1>

        <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
          {groups.map((group) => (
            <div
              key={group.key}
              data-intro-dish-group={group.archetype}
              style={{
                width: "100%",
                minHeight: 50,
                padding: "6px 10px",
                borderRadius: 18,
                background: "#fffaf0",
                border: "2px solid rgba(255, 255, 255, 0.9)",
                boxShadow: "0 4px 0 #cfc09f, 0 6px 12px rgba(10, 48, 45, 0.16)",
                display: "flex",
                alignItems: "center",
                gap: 10,
              }}
            >
              <div
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 13,
                  background: "#e1f5f3",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                  boxShadow: "inset 0 -2px 0 rgba(20, 100, 95, 0.08)",
                }}
              >
                <DishIcon archetype={group.archetype} variantId={group.variantId} size={32} />
              </div>

              <div
                style={{
                  flex: 1,
                  minWidth: 0,
                  display: "flex",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: 6,
                }}
              >
                <span
                  style={{
                    fontSize: 16.5,
                    fontWeight: 800,
                    color: "#153735",
                    lineHeight: 1.1,
                  }}
                >
                  {group.label}
                </span>
                {group.tag && (
                  <span
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      padding: "1px 8px",
                      borderRadius: 999,
                      background: group.tag.bg,
                      color: group.tag.color,
                      fontSize: 11,
                      fontWeight: 800,
                      lineHeight: 1.25,
                      whiteSpace: "nowrap",
                    }}
                  >
                    {group.tag.text}
                  </span>
                )}
              </div>

              <span
                style={{
                  minWidth: 44,
                  height: 30,
                  padding: "0 10px",
                  borderRadius: 999,
                  background: "linear-gradient(180deg, #25a79d 0%, #1a8b82 100%)",
                  boxShadow: "0 3px 0 #126660",
                  color: "#ffffff",
                  fontSize: 14.5,
                  fontWeight: 800,
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}
              >
                ×{group.count}
              </span>
            </div>
          ))}
        </div>

        <button
          type="button"
          className="btn-3d btn-gold"
          onClick={onStartLoading}
          style={{
            marginTop: 4,
            width: "100%",
            height: 48,
            fontSize: 18,
            borderRadius: 999,
            flexShrink: 0,
          }}
        >
          Let&apos;s load!
        </button>
      </div>

      {/* Tiny spacer so modal floats comfortably centered above mobile browser bottom chrome */}
      <div style={{ height: 4, flexShrink: 0 }} />
    </section>
  );
}

interface PinnedDishTrayProps {
  items: readonly DishItem[];
  unplacedItems: readonly DishItem[];
  placements: readonly GridPlacement[];
  activeRack: RackId;
  draggingItemId: string | null;
  dragSource: "rack" | "inventory" | null;
  dragOverTray: boolean;
  hoverCell: { x: number; z: number } | null;
  onTapPlaceItem: (itemId: string) => void;
  onStartDrag: (itemId: string) => void;
  /** Long-press: select the dish without placing it, to choose its orientation first. */
  onLongPressItem?: (itemId: string) => void;
  /** Dish currently selected for orientation (picked up or long-pressed). */
  selectedItemId?: string | null;
  swappingRack?: boolean;
  onSwapRack: () => void;
  onRequestStartWash: () => void;
  /** Orientation wheel is open over the table: hide the table header so it can't peek out behind the panel. */
  orientationOpen?: boolean;
}

/**
 * True in-game pixel scale for dishes resting on the wooden table (~6.5 px/cm at 390px phone width,
 * matching their actual on-rack proportions: saucepan > smallPlate > bowl ≈ spatula).
 */
function tableDishSizePx(archetype: DishItem["archetype"]): number {
  switch (archetype) {
    case "bakingSheet":
      return 134;
    case "skillet":
      return 128;
    case "saucepan":
      return 124;
    case "dinnerPlate":
      return 118;
    case "smallPlate":
      return 112;
    case "bowl":
      return 88;
    case "utensil":
      return 88;
    case "tallGlass":
    case "mug":
      return 74;
    case "ramekin":
      return 64;
    case "silverware":
      return 62;
    default:
      return 84;
  }
}

/** Visual render of a dish (or stacked plates) resting directly on the wooden table surface. */
function TableDishRender({
  archetype,
  variantId,
  stackCount,
  size,
  dimmed,
}: {
  archetype: DishItem["archetype"];
  variantId?: string;
  stackCount: number;
  size: number;
  dimmed?: boolean;
}) {
  const showStack = Math.min(3, Math.max(1, stackCount));
  return (
    <div
      style={{
        position: "relative",
        width: size + (showStack > 1 ? 14 : 0),
        height: size + (showStack > 1 ? 10 : 0),
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        opacity: dimmed ? 0.52 : 1,
        filter: "drop-shadow(0 8px 6px rgba(24, 10, 3, 0.52))",
        pointerEvents: "none",
      }}
    >
      {Array.from({ length: showStack }).map((_, idx) => (
        <div
          key={idx}
          style={{
            position: showStack > 1 ? "absolute" : "relative",
            transform:
              showStack > 1
                ? `translate(${(idx - (showStack - 1) / 2) * 7}px, ${-(idx * 5)}px)`
                : undefined,
            zIndex: idx + 1,
          }}
        >
          <DishIcon archetype={archetype} variantId={variantId} size={size} />
        </div>
      ))}
    </div>
  );
}

/**
 * Darker realistic wooden table dish inventory pinned at the bottom of overhead play mode.
 * - Raised higher to fill the empty space beneath the 3D rack while keeping 100% of the rack visible.
 * - Renders each dish at its true in-game rack scale with no name pills; count badge appears ONLY when count > 1.
 * - Etched "Dirty dishes" title and etched circular up-triangle pull-up button isolated in CSS classes for Virgil.
 */
export function PinnedDishTray({
  unplacedItems,
  activeRack,
  draggingItemId,
  dragSource,
  dragOverTray,
  hoverCell,
  swappingRack = false,
  onTapPlaceItem,
  onStartDrag,
  onLongPressItem,
  onSwapRack,
  onRequestStartWash,
  orientationOpen = false,
}: PinnedDishTrayProps) {
  const groups = groupDirtyDishes(unplacedItems, activeRack);
  const leftover = unplacedItems.length;
  const allLoaded = leftover === 0;

  const [tableExpanded, setTableExpanded] = useState(false);

  const longPressRef = useRef<{ itemId: string; timer: number } | null>(null);
  const cancelLongPress = () => {
    if (longPressRef.current) {
      window.clearTimeout(longPressRef.current.timer);
      longPressRef.current = null;
    }
  };
  const onLongPressItemRef = useRef(onLongPressItem);
  useEffect(() => {
    onLongPressItemRef.current = onLongPressItem;
  }, [onLongPressItem]);
  const pendingDragRef = useRef<{
    itemId: string;
    startX: number;
    startY: number;
    downAt: number;
    triggered: boolean;
    longPressed: boolean;
  } | null>(null);
  const tableSwipeRef = useRef<{ startY: number; handled: boolean } | null>(null);
  const suppressNextClickRef = useRef(false);
  const suppressResetTimerRef = useRef<number | null>(null);
  const [floatingPos, setFloatingPos] = useState<{ x: number; y: number } | null>(null);

  const draggedItem =
    dragSource === "inventory" && draggingItemId
      ? unplacedItems.find((i) => i.id === draggingItemId) ?? null
      : null;

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const p = pendingDragRef.current;
      if (p) {
        if (
          !p.triggered &&
          longPressRef.current &&
          exceededDragThreshold(p.startX, p.startY, e.clientX, e.clientY, DRAG_THRESHOLD_PX)
        ) {
          // Moved past the drag threshold before the hold matured: this is a drag, not a long-press.
          cancelLongPress();
        }
        if (!p.triggered && exceededDragThreshold(p.startX, p.startY, e.clientX, e.clientY, DRAG_THRESHOLD_PX)) {
          p.triggered = true;
          suppressNextClickRef.current = true;
          setFloatingPos({ x: e.clientX, y: e.clientY });
          onStartDrag(p.itemId);
          return;
        }
        if (p.triggered) {
          setFloatingPos({ x: e.clientX, y: e.clientY });
          return;
        }
      }
      const sw = tableSwipeRef.current;
      if (sw && !sw.handled) {
        const dy = e.clientY - sw.startY;
        if (dy <= -28) {
          sw.handled = true;
          setTableExpanded(true);
        } else if (dy >= 28) {
          sw.handled = true;
          setTableExpanded(false);
        }
      }
    };
    const onEnd = (e: PointerEvent) => {
      const p = pendingDragRef.current;
      cancelLongPress();
      pendingDragRef.current = null;
      tableSwipeRef.current = null;
      setFloatingPos(null);
      if (p && !p.triggered && !p.longPressed && performance.now() - p.downAt >= LONG_PRESS_MS) {
        // Under heavy main-thread load (e.g. WebGL rendering), pointerup can arrive
        // before the overdue setTimeout callback fires. Treat any hold >= LONG_PRESS_MS
        // as a long-press so releasing it never falls through to tap-to-place.
        p.longPressed = true;
        suppressNextClickRef.current = true;
        if (e.type === "pointerup") {
          onLongPressItemRef.current?.(p.itemId);
        }
      }
      if (suppressNextClickRef.current) {
        if (suppressResetTimerRef.current !== null) {
          window.clearTimeout(suppressResetTimerRef.current);
        }
        suppressResetTimerRef.current = window.setTimeout(() => {
          suppressNextClickRef.current = false;
          suppressResetTimerRef.current = null;
        }, 500);
      }
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerup", onEnd);
    window.addEventListener("pointercancel", onEnd);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onEnd);
      window.removeEventListener("pointercancel", onEnd);
      if (suppressResetTimerRef.current !== null) {
        window.clearTimeout(suppressResetTimerRef.current);
        suppressResetTimerRef.current = null;
      }
    };
  }, [onStartDrag]);

  const handleDishPointerDown = (itemId: string, e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    cancelLongPress();
    if (suppressResetTimerRef.current !== null) {
      window.clearTimeout(suppressResetTimerRef.current);
      suppressResetTimerRef.current = null;
    }
    suppressNextClickRef.current = false;
    const downAt = performance.now();
    if (onLongPressItem) {
      const timer = window.setTimeout(() => {
        longPressRef.current = null;
        const p = pendingDragRef.current;
        if (!p || p.triggered || p.longPressed || p.itemId !== itemId) return;
        // Held still long enough: select without placing. Swallow the click that follows release.
        // Keep the pending press so that if the finger then moves past the drag
        // threshold, it still turns into a normal drag.
        p.longPressed = true;
        suppressNextClickRef.current = true;
        onLongPressItemRef.current?.(itemId);
      }, LONG_PRESS_MS);
      longPressRef.current = { itemId, timer };
    }
    pendingDragRef.current = {
      itemId,
      startX: e.clientX,
      startY: e.clientY,
      downAt,
      triggered: false,
      longPressed: false,
    };
  };

  const handleDishClick = (itemId: string) => {
    if (suppressNextClickRef.current) {
      suppressNextClickRef.current = false;
      if (suppressResetTimerRef.current !== null) {
        window.clearTimeout(suppressResetTimerRef.current);
        suppressResetTimerRef.current = null;
      }
      return;
    }
    onTapPlaceItem(itemId);
  };

  const isRackReturning = dragSource === "rack" && dragOverTray;

  // Individual remaining dirty dishes for the expanded perspective wooden tabletop view
  const expandedDishes: Array<{
    item: DishItem;
    label: string;
    wrongRack: boolean;
    indexInGroup: number;
    groupCount: number;
  }> = [];
  for (const g of groups) {
    g.dirtyItems.forEach((it, idx) => {
      expandedDishes.push({
        item: it,
        label: g.label,
        wrongRack: g.wrongRack,
        indexInGroup: idx + 1,
        groupCount: g.count,
      });
    });
  }

  return (
    <>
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
          animation: "tableSlideUp 280ms cubic-bezier(0.2, 0.8, 0.2, 1) both",
        }}
      >
        {/* Dead-center Top/Bottom rack switch button between the rack and wooden table */}
        <div
          style={{
            marginBottom: 14,
            display: "flex",
            justifyContent: "center",
            pointerEvents: "none",
          }}
        >
          <button
            type="button"
            data-rack-toggle="true"
            className="btn-3d btn-gold"
            disabled={swappingRack}
            onClick={onSwapRack}
            style={{
              pointerEvents: swappingRack ? "none" : "auto",
              padding: "6px 18px",
              fontSize: 14.5,
              minWidth: 126,
              borderRadius: 999,
              opacity: swappingRack ? 0.6 : 1,
              whiteSpace: "nowrap",
            }}
          >
            {activeRack === "top" ? "↓ Bottom" : "↑ Top"}
          </button>
        </div>

        {/* Darker Realistic Wooden Table Surface */}
        <section
          data-sink-tray="true"
          data-wooden-table="true"
          data-table-expanded={tableExpanded ? "true" : "false"}
          data-drag-over-tray={isRackReturning ? "true" : "false"}
          aria-label="Dirty dishes wooden table"
          className="wooden-table-surface"
          onPointerDown={(e) => {
            if ((e.target as HTMLElement).closest("button[data-tray-group], button[data-table-dish], button[data-table-handle]")) return;
            tableSwipeRef.current = { startY: e.clientY, handled: false };
          }}
          style={{
            width: "100%",
            maxWidth: 460,
            pointerEvents: swappingRack ? "none" : "auto",
            padding: tableExpanded
              ? "10px 12px max(18px, calc(env(safe-area-inset-bottom) + 12px))"
              : "10px 10px max(20px, calc(env(safe-area-inset-bottom) + 16px))",
            transition: "height 220ms cubic-bezier(0.2, 0.8, 0.2, 1)",
            height: tableExpanded
              ? "min(490px, 64svh)"
              : "clamp(192px, calc(100svh - 472px), 258px)",
            display: "flex",
            flexDirection: "column",
            position: "relative",
            overflow: "hidden",
          }}
        >
          {/* Perspective back-of-table depth shading when expanded */}
          {tableExpanded && (
            <div
              aria-hidden="true"
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                right: 0,
                height: 76,
                background: "linear-gradient(180deg, rgba(26, 11, 3, 0.42) 0%, rgba(26, 11, 3, 0) 100%)",
                pointerEvents: "none",
              }}
            />
          )}

          {/* Header row: larger etched "Dirty dishes" title + etched circular up-triangle button */}
          <div
            data-table-header="true"
            aria-hidden={orientationOpen ? "true" : undefined}
            style={{
              visibility: orientationOpen ? "hidden" : undefined,
              position: "relative",
              zIndex: 2,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "0 4px 6px",
              gap: 10,
              flexShrink: 0,
            }}
          >
            <h2 className="wooden-table-title">
              {isRackReturning
                ? "Drop on table"
                : allLoaded
                  ? "Table clear!"
                  : "Dirty dishes"}
            </h2>

            {!allLoaded && (
              <button
                type="button"
                className="wooden-table-handle"
                data-table-handle="true"
                data-expanded={tableExpanded ? "true" : "false"}
                aria-label={tableExpanded ? "Collapse wooden table" : "Expand wooden table"}
                aria-expanded={tableExpanded}
                onClick={() => setTableExpanded((v) => !v)}
              >
                <img
                  className="pull-icon"
                  src={tableExpanded ? "/assets/pull-down-etched.svg" : "/assets/pull-up-etched.svg"}
                  alt=""
                />
              </button>
            )}
          </div>

          {/* All-loaded empty wooden table state */}
          {allLoaded ? (
            <div
              style={{
                flex: 1,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                gap: 12,
                padding: "10px 6px",
              }}
            >
              <span
                style={{
                  padding: "7px 16px",
                  borderRadius: 999,
                  background: "rgba(255, 250, 240, 0.94)",
                  color: "#226720",
                  fontSize: 15,
                  fontWeight: 800,
                  boxShadow: "0 3px 0 rgba(36, 16, 5, 0.45)",
                }}
              >
                Every dish is loaded!
              </span>
              <button
                type="button"
                className="btn-3d btn-green"
                onClick={onRequestStartWash}
                style={{ padding: "10px 22px", fontSize: 16 }}
              >
                ▶ Start Wash
              </button>
            </div>
          ) : tableExpanded ? (
            /* Expanded perspective wooden tabletop: all individual remaining dishes at true in-game size */
            <div
              data-table-expanded-grid="true"
              style={{
                position: "relative",
                zIndex: 2,
                flex: 1,
                overflowY: "auto",
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "space-evenly",
                alignContent: "flex-start",
                gap: "12px 10px",
                padding: "6px 4px 10px",
              }}
            >
              {expandedDishes.map(({ item, label, wrongRack, indexInGroup, groupCount }) => {
                const isDraggingThis = dragSource === "inventory" && draggingItemId === item.id;
                const dishSize = tableDishSizePx(item.archetype);
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-table-dish={item.id}
                    data-tray-group={item.archetype}
                    data-wrong-rack={wrongRack ? "true" : "false"}
                    aria-label={`${label}${groupCount > 1 ? ` ${indexInGroup} of ${groupCount}` : ""}${wrongRack ? ", Bottom only" : ""}`}
                    onContextMenu={(e) => e.preventDefault()}
                    className="table-dish-btn"
                    onPointerDown={(e) => handleDishPointerDown(item.id, e)}
                    onClick={() => handleDishClick(item.id)}
                    style={{
                      position: "relative",
                      background: "transparent",
                      padding: 2,
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      justifyContent: "center",
                      cursor: "grab",
                      touchAction: "none",
                      opacity: isDraggingThis ? 0.32 : 1,
                      transform: isDraggingThis ? "scale(0.92)" : "scale(1)",
                      transition: "transform 110ms ease, opacity 110ms ease",
                    }}
                  >
                    <TableDishRender
                      archetype={item.archetype}
                      variantId={item.variantId}
                      stackCount={1}
                      size={dishSize}
                      dimmed={wrongRack}
                    />
                    {wrongRack && (
                      <span
                        style={{
                          marginTop: -6,
                          padding: "1px 7px",
                          borderRadius: 999,
                          background: "rgba(246, 185, 59, 0.94)",
                          color: "#4a2b05",
                          fontSize: 10,
                          fontWeight: 800,
                          boxShadow: "0 2px 0 rgba(36, 16, 5, 0.45)",
                          whiteSpace: "nowrap",
                        }}
                      >
                        ↓ Bottom only
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ) : (
            /* Default raised wooden tabletop: single row keeping true relative in-game proportions,
               uniformly scaled so ALL 4 Level 1 dish groups fit cleanly above iOS Safari's floating bottom toolbar */
            <div
              data-table-collapsed-row="true"
              style={{
                position: "relative",
                zIndex: 2,
                flex: 1,
                display: "flex",
                flexWrap: "nowrap",
                alignItems: "center",
                justifyContent: groups.length <= 4 ? "space-around" : "flex-start",
                gap: 4,
                padding: "2px 2px 4px",
                overflowX: "auto",
                overflowY: "visible",
              }}
            >
              {groups.map((group: DishGroup) => {
                const nextItem = group.dirtyItems[0];
                const isDraggingThis =
                  dragSource === "inventory" &&
                  Boolean(draggingItemId) &&
                  group.dirtyItems.some((it) => it.id === draggingItemId);
                const wrongRack = group.wrongRack;
                const collapsedScale = groups.length >= 4 ? 0.74 : groups.length === 3 ? 0.86 : 1.0;
                const dishSize = Math.round(tableDishSizePx(group.archetype) * collapsedScale);

                return (
                  <button
                    key={group.key}
                    type="button"
                    data-tray-group={group.archetype}
                    data-tray-count={group.count}
                    data-wrong-rack={wrongRack ? "true" : "false"}
                    aria-label={`${group.label}, ${group.count} left${wrongRack ? ", Bottom only" : ""}`}
                    onContextMenu={(e) => e.preventDefault()}
                    className="table-dish-btn"
                    onPointerDown={(e) => handleDishPointerDown(nextItem.id, e)}
                    onClick={() => handleDishClick(nextItem.id)}
                    style={{
                      position: "relative",
                      background: "transparent",
                      padding: 2,
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      justifyContent: "center",
                      cursor: "grab",
                      touchAction: "none",
                      opacity: isDraggingThis && group.count === 1 ? 0.32 : 1,
                      transform: isDraggingThis ? "translateY(-4px) scale(0.96)" : "translateY(0)",
                      transition: "transform 110ms ease, opacity 110ms ease",
                    }}
                  >
                    {/* Count badge ONLY when count > 1 (single items get NO badge and NO name pill) */}
                    {group.count > 1 && (
                      <span
                        className="wooden-table-count-badge"
                        data-count-badge="true"
                        style={{
                          position: "absolute",
                          top: 0,
                          right: 0,
                          zIndex: 5,
                        }}
                      >
                        ×{group.count}
                      </span>
                    )}

                    {/* Actual in-game scale dish render resting directly on the wooden planks */}
                    <TableDishRender
                      archetype={group.archetype}
                      variantId={group.variantId}
                      stackCount={group.count}
                      size={dishSize}
                      dimmed={wrongRack}
                    />

                    {/* Subtle "↓ Bottom only" hint ONLY when viewing the wrong rack */}
                    {wrongRack && (
                      <span
                        style={{
                          marginTop: -8,
                          padding: "1px 7px",
                          borderRadius: 999,
                          background: "rgba(246, 185, 59, 0.94)",
                          color: "#4a2b05",
                          fontSize: 10,
                          fontWeight: 800,
                          boxShadow: "0 2px 0 rgba(36, 16, 5, 0.45)",
                          whiteSpace: "nowrap",
                        }}
                      >
                        ↓ Bottom only
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Floating drag chip following finger while lifting a dish off the wooden table */}
      {draggedItem && floatingPos && !hoverCell && (
        <div
          aria-hidden="true"
          style={{
            position: "fixed",
            left: floatingPos.x,
            top: floatingPos.y,
            transform: "translate(-50%, -62%) scale(1.06)",
            zIndex: 60,
            pointerEvents: "none",
            filter: "drop-shadow(0 12px 16px rgba(10, 44, 42, 0.42))",
          }}
        >
          <DishIcon
            archetype={draggedItem.archetype}
            variantId={draggedItem.variantId}
            size={tableDishSizePx(draggedItem.archetype)}
          />
        </div>
      )}
    </>
  );
}
