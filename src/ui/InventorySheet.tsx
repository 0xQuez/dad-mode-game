import { useEffect, useRef, useState } from "react";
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
  onSwapRack: () => void;
  onRequestStartWash: () => void;
}

/** Visual render of a dish (or stacked plates) resting directly on the wooden table surface. */
function TableDishRender({
  archetype,
  variantId,
  stackCount,
  size = 58,
  dimmed,
}: {
  archetype: DishItem["archetype"];
  variantId?: string;
  stackCount: number;
  size?: number;
  dimmed?: boolean;
}) {
  const showStack = Math.min(3, Math.max(1, stackCount));
  return (
    <div
      style={{
        position: "relative",
        width: size + (showStack > 1 ? 10 : 0),
        height: size + (showStack > 1 ? 6 : 0),
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        opacity: dimmed ? 0.55 : 1,
        filter: "drop-shadow(0 6px 4px rgba(68, 35, 10, 0.42))",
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
                ? `translate(${(idx - (showStack - 1) / 2) * 5}px, ${-(idx * 4)}px)`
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
 * Nintendo-style Wooden Table dish inventory pinned at the bottom of overhead play mode.
 * - Shows actual dish renders resting directly on warm cartoon wood planks with hovering
 *   name/count badges above each dish (no white square card boxes).
 * - Supports tap-to-hop onto the rack and hold-and-drag directly from the table.
 * - Dragging UP on the wooden table (or tapping the pull-up handle) expands the table
 *   in perspective to reveal all remaining individual dirty dishes spread across the tabletop.
 */
export function PinnedDishTray({
  unplacedItems,
  activeRack,
  draggingItemId,
  dragSource,
  dragOverTray,
  hoverCell,
  onTapPlaceItem,
  onStartDrag,
  onRequestStartWash,
}: PinnedDishTrayProps) {
  const groups = groupDirtyDishes(unplacedItems, activeRack);
  const leftover = unplacedItems.length;
  const allLoaded = leftover === 0;

  const [tableExpanded, setTableExpanded] = useState(false);

  const pendingDragRef = useRef<{
    itemId: string;
    startX: number;
    startY: number;
    triggered: boolean;
  } | null>(null);
  const tableSwipeRef = useRef<{ startY: number; handled: boolean } | null>(null);
  const suppressNextClickRef = useRef(false);
  const [floatingPos, setFloatingPos] = useState<{ x: number; y: number } | null>(null);

  const draggedItem =
    dragSource === "inventory" && draggingItemId
      ? unplacedItems.find((i) => i.id === draggingItemId) ?? null
      : null;

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const p = pendingDragRef.current;
      if (p) {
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
    const onEnd = () => {
      pendingDragRef.current = null;
      tableSwipeRef.current = null;
      setFloatingPos(null);
      window.setTimeout(() => {
        suppressNextClickRef.current = false;
      }, 60);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerup", onEnd);
    window.addEventListener("pointercancel", onEnd);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onEnd);
      window.removeEventListener("pointercancel", onEnd);
    };
  }, [onStartDrag]);

  const handleDishPointerDown = (itemId: string, e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    pendingDragRef.current = {
      itemId,
      startX: e.clientX,
      startY: e.clientY,
      triggered: false,
    };
  };

  const handleDishClick = (itemId: string) => {
    if (suppressNextClickRef.current) return;
    onTapPlaceItem(itemId);
  };

  const isRackReturning = dragSource === "rack" && dragOverTray;

  // Individual dish display items for the expanded perspective wooden tabletop view
  const expandedDishes: Array<{
    item: DishItem;
    label: string;
    wrongRack: boolean;
    indexInGroup: number;
    groupCount: number;
  }> = [];
  for (const g of groups) {
    const wrongRack = g.wrongRack;
    g.dirtyItems.forEach((it, idx) => {
      expandedDishes.push({
        item: it,
        label: g.label,
        wrongRack,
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
        }}
      >
        {/* Wooden Table Surface */}
        <section
          data-sink-tray="true"
          data-wooden-table="true"
          data-table-expanded={tableExpanded ? "true" : "false"}
          data-drag-over-tray={isRackReturning ? "true" : "false"}
          aria-label="Dirty dishes wooden table"
          className="wooden-table-surface"
          onPointerDown={(e) => {
            if ((e.target as HTMLElement).closest("button[data-tray-group], button[data-table-dish]")) return;
            tableSwipeRef.current = { startY: e.clientY, handled: false };
          }}
          style={{
            width: "100%",
            maxWidth: 460,
            pointerEvents: "auto",
            borderTop: isRackReturning ? "4px solid #f6b93b" : "4px solid #ebbf82",
            borderLeft: "2px solid #9e642d",
            borderRight: "2px solid #9e642d",
            borderRadius: "24px 24px 0 0",
            boxShadow: isRackReturning
              ? "inset 0 2px 0 rgba(255,244,218,0.6), 0 -10px 28px rgba(246, 185, 59, 0.42)"
              : "inset 0 2px 0 rgba(255,244,218,0.55), 0 -10px 24px rgba(8, 38, 36, 0.34)",
            padding: "6px 10px max(12px, env(safe-area-inset-bottom))",
            transition: "max-height 220ms cubic-bezier(0.2, 0.8, 0.2, 1), min-height 220ms ease",
            minHeight: tableExpanded ? 268 : 132,
            maxHeight: tableExpanded ? "52dvh" : 158,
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
                height: 68,
                background: "linear-gradient(180deg, rgba(74, 38, 10, 0.34) 0%, rgba(74, 38, 10, 0) 100%)",
                pointerEvents: "none",
              }}
            />
          )}

          {/* Pull-up wooden grip handle & compact status */}
          <div
            style={{
              position: "relative",
              zIndex: 2,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "0 4px 4px",
              gap: 8,
            }}
          >
            <span
              style={{
                fontSize: 12,
                fontWeight: 800,
                color: isRackReturning ? "#fff6d6" : "#fff7e6",
                textShadow: "0 1.5px 0 rgba(78, 40, 10, 0.65)",
                letterSpacing: "0.01em",
              }}
            >
              {isRackReturning
                ? "↩ Drop on table"
                : allLoaded
                  ? "✓ Table clear!"
                  : `Dirty dishes · ${leftover} left`}
            </span>

            {/* Center pull-up / collapse handle pill */}
            {!allLoaded && (
              <button
                type="button"
                data-table-handle="true"
                aria-label={tableExpanded ? "Collapse wooden table" : "Expand wooden table"}
                onClick={() => setTableExpanded((v) => !v)}
                style={{
                  padding: "2px 12px",
                  borderRadius: 999,
                  background: "rgba(92, 48, 14, 0.45)",
                  border: "1.5px solid rgba(255, 232, 194, 0.42)",
                  color: "#fff4dd",
                  fontSize: 11,
                  fontWeight: 800,
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 4,
                  boxShadow: "inset 0 1px 0 rgba(255,255,255,0.2)",
                }}
              >
                <span>{tableExpanded ? "▼ Less table" : "▲ Pull up table"}</span>
              </button>
            )}
          </div>

          {/* All-loaded empty wooden table state */}
          {allLoaded ? (
            <div
              style={{
                flex: 1,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 10,
                padding: "10px 6px",
              }}
            >
              <span
                style={{
                  padding: "6px 14px",
                  borderRadius: 999,
                  background: "rgba(255, 250, 240, 0.92)",
                  color: "#226720",
                  fontSize: 14,
                  fontWeight: 800,
                  boxShadow: "0 3px 0 rgba(88, 48, 14, 0.35)",
                }}
              >
                Every dish is loaded!
              </span>
              <button
                type="button"
                className="btn-3d btn-green"
                onClick={onRequestStartWash}
                style={{ padding: "8px 18px", fontSize: 15 }}
              >
                ▶ Start Wash
              </button>
            </div>
          ) : tableExpanded ? (
            /* Expanded perspective wooden tabletop: all remaining individual dirty dishes spread out */
            <div
              data-table-expanded-grid="true"
              style={{
                position: "relative",
                zIndex: 2,
                flex: 1,
                overflowY: "auto",
                display: "grid",
                gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
                gap: "12px 8px",
                padding: "6px 6px 8px",
                alignItems: "end",
              }}
            >
              {expandedDishes.map(({ item, label, wrongRack, indexInGroup, groupCount }) => {
                const isDraggingThis = dragSource === "inventory" && draggingItemId === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-table-dish={item.id}
                    data-tray-group={item.archetype}
                    data-wrong-rack={wrongRack ? "true" : "false"}
                    aria-label={`${label}${groupCount > 1 ? ` ${indexInGroup} of ${groupCount}` : ""}${wrongRack ? ", Bottom only" : ""}`}
                    onPointerDown={(e) => handleDishPointerDown(item.id, e)}
                    onClick={() => handleDishClick(item.id)}
                    style={{
                      background: "transparent",
                      padding: "2px 2px 4px",
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      justifyContent: "flex-end",
                      gap: 4,
                      cursor: "grab",
                      touchAction: "none",
                      opacity: isDraggingThis ? 0.35 : 1,
                      transform: isDraggingThis ? "scale(0.92)" : "scale(1)",
                      transition: "transform 110ms ease, opacity 110ms ease",
                    }}
                  >
                    {/* Floating name badge above the dish */}
                    <span
                      style={{
                        padding: "2px 8px",
                        borderRadius: 999,
                        background: wrongRack ? "#fff2cf" : "#fffaf0",
                        border: wrongRack ? "1.5px solid #e6a229" : "1.5px solid #dfd2b8",
                        boxShadow: "0 2px 0 rgba(78, 40, 10, 0.32)",
                        fontSize: 11,
                        fontWeight: 800,
                        color: wrongRack ? "#7a4b00" : "#1a3b38",
                        whiteSpace: "nowrap",
                        lineHeight: 1.2,
                      }}
                    >
                      {label}
                      {wrongRack ? " · ↓" : ""}
                    </span>
                    <TableDishRender
                      archetype={item.archetype}
                      variantId={item.variantId}
                      stackCount={1}
                      size={56}
                      dimmed={wrongRack}
                    />
                  </button>
                );
              })}
            </div>
          ) : (
            /* Default wooden tabletop row: actual dish renders sitting on planks with hovering badges */
            <div
              style={{
                position: "relative",
                zIndex: 2,
                display: "flex",
                alignItems: "flex-end",
                justifyContent: "space-around",
                gap: 6,
                padding: "4px 2px 2px",
                flex: 1,
              }}
            >
              {groups.map((group: DishGroup) => {
                const nextItem = group.dirtyItems[0];
                const isDraggingThis =
                  dragSource === "inventory" && Boolean(draggingItemId) && group.dirtyItems.some((it) => it.id === draggingItemId);
                const wrongRack = group.wrongRack;

                return (
                  <button
                    key={group.key}
                    type="button"
                    data-tray-group={group.archetype}
                    data-tray-count={group.count}
                    data-wrong-rack={wrongRack ? "true" : "false"}
                    aria-label={`${group.label}, ${group.count} left${wrongRack ? ", Bottom only" : ""}`}
                    onPointerDown={(e) => handleDishPointerDown(nextItem.id, e)}
                    onClick={() => handleDishClick(nextItem.id)}
                    style={{
                      flex: "1 1 0",
                      minWidth: 0,
                      background: "transparent",
                      padding: "2px 2px 0",
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      justifyContent: "flex-end",
                      gap: 5,
                      cursor: "grab",
                      touchAction: "none",
                      opacity: isDraggingThis && group.count === 1 ? 0.35 : 1,
                      transform: isDraggingThis ? "translateY(-4px) scale(0.96)" : "translateY(0)",
                      transition: "transform 110ms ease, opacity 110ms ease",
                    }}
                  >
                    {/* Hovering cartoon badge above the dish */}
                    <div
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        gap: 2,
                      }}
                    >
                      <span
                        style={{
                          padding: "2px 8px",
                          borderRadius: 999,
                          background: "#fffaf0",
                          border: "1.5px solid #dfd2b8",
                          boxShadow: "0 2.5px 0 rgba(78, 40, 10, 0.36)",
                          fontSize: 11.5,
                          fontWeight: 800,
                          color: "#153735",
                          whiteSpace: "nowrap",
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 4,
                          lineHeight: 1.2,
                        }}
                      >
                        <span>{group.label}</span>
                        <span
                          style={{
                            padding: "0 5px",
                            borderRadius: 999,
                            background: "#1a8b82",
                            color: "#ffffff",
                            fontSize: 10.5,
                            fontWeight: 800,
                          }}
                        >
                          ×{group.count}
                        </span>
                      </span>
                      {wrongRack && (
                        <span
                          style={{
                            padding: "1px 6px",
                            borderRadius: 999,
                            background: "#f6b93b",
                            color: "#4a2b05",
                            fontSize: 9.5,
                            fontWeight: 800,
                            lineHeight: 1.2,
                            boxShadow: "0 1.5px 0 rgba(78, 40, 10, 0.35)",
                            whiteSpace: "nowrap",
                          }}
                        >
                          ↓ Bottom only
                        </span>
                      )}
                    </div>

                    {/* Actual dish render resting directly on the wooden table planks */}
                    <TableDishRender
                      archetype={group.archetype}
                      variantId={group.variantId}
                      stackCount={group.count}
                      size={56}
                      dimmed={wrongRack}
                    />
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
            transform: "translate(-50%, -62%) scale(1.12)",
            zIndex: 60,
            pointerEvents: "none",
            filter: "drop-shadow(0 12px 16px rgba(10, 44, 42, 0.38))",
          }}
        >
          <DishIcon archetype={draggedItem.archetype} variantId={draggedItem.variantId} size={64} />
        </div>
      )}
    </>
  );
}
