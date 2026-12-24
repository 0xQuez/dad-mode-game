import { useRef } from "react";
import { FOOTPRINTS } from "../engine/grid/index.ts";
import type { DishItem, GridPlacement, RackId } from "../engine/grid/index.ts";
import { DishIcon } from "./DishIcon.tsx";

function dishUnitCount(item: DishItem): number {
  return FOOTPRINTS[item.archetype][0].cells.length;
}

function dishMetaLine(item: DishItem): string {
  const units = dishUnitCount(item);
  if (item.archetype === "saucepan") return `↓ bottom · ${units} units`;
  if (item.archetype === "bowl") return `nest · ${units} units`;
  if (item.archetype === "smallPlate") return `cobalt · ${units} units`;
  if (item.archetype === "utensil") return `mustard · ${units} units`;
  return `${units} units`;
}

/**
 * Full-screen Inventory Intro (phase === "inventory"):
 * Top half = Rectangular stainless-steel sink basin with all 6 Level 1 dishes sitting
 * completely inside the rectangular basin, nothing intersecting (Christian's v5 spec).
 * Bottom half = "Today's dirty dishes" 2x3 grid + "Let's load!" CTA + swipe-down handle.
 */
export function InventoryIntroScreen({
  levelIndex,
  levelName,
  items,
  onStartLoading,
  onOpenSettings,
}: {
  levelIndex: number;
  levelName: string;
  items: readonly DishItem[];
  onStartLoading: () => void;
  onOpenSettings: () => void;
}) {
  const dragStartY = useRef<number | null>(null);

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 25,
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        background: "#c9f5f2",
        overflowY: "auto",
      }}
      className="kitchen-tiles"
    >
      {/* Top bar */}
      <div
        style={{
          width: "100%",
          maxWidth: 440,
          margin: "0 auto",
          padding: "max(14px, env(safe-area-inset-top)) 16px 6px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          zIndex: 2,
        }}
      >
        <div
          className="hud-pill"
          style={{
            padding: "7px 16px",
            fontSize: 15,
            fontWeight: 800,
            color: "#17343a",
          }}
        >
          LEVEL {levelIndex} · {levelName}
        </div>
        <button type="button" className="icon-circle" aria-label="Settings" onClick={onOpenSettings}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="3.2" />
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
          </svg>
        </button>
      </div>

      {/* Top Half: Rectangular Stainless-Steel Sink Basin Box — every dish fully inside, zero overlap */}
      <div
        style={{
          flex: 1,
          minHeight: 96,
          width: "100%",
          maxWidth: 440,
          margin: "0 auto",
          padding: "4px 16px 12px",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          position: "relative",
        }}
      >
        <svg
          viewBox="0 0 360 225"
          style={{ width: "100%", maxHeight: 235, display: "block" }}
          role="img"
          aria-label="Rectangular stainless steel kitchen sink holding all 6 dirty dishes"
        >
          <defs>
            <linearGradient id="sinkRim" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#e5edf2" />
              <stop offset="100%" stopColor="#b5c6d1" />
            </linearGradient>
            <linearGradient id="sinkWall" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#94a8b5" />
              <stop offset="100%" stopColor="#b8c9d4" />
            </linearGradient>
            <linearGradient id="sinkFloor" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#cfdce4" />
              <stop offset="100%" stopColor="#b7c8d3" />
            </linearGradient>
            <linearGradient id="faucetChrome" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#7a8c98" />
              <stop offset="45%" stopColor="#f2f8fb" />
              <stop offset="100%" stopColor="#6c7e8a" />
            </linearGradient>
          </defs>

          {/* Warm wooden counter edges on left & right */}
          <rect x="0" y="34" width="18" height="186" rx="4" fill="#f5deb0" stroke="#dfc188" strokeWidth="2" />
          <rect x="342" y="34" width="18" height="186" rx="4" fill="#f5deb0" stroke="#dfc188" strokeWidth="2" />

          {/* Outer rectangular sink rim */}
          <rect x="16" y="42" width="328" height="176" rx="14" fill="url(#sinkRim)" stroke="#8da0ad" strokeWidth="2.5" />

          {/* Inner rectangular sink basin box (304 x 146) */}
          <rect x="28" y="56" width="304" height="148" rx="8" fill="url(#sinkWall)" stroke="#7c919e" strokeWidth="2" />
          {/* Basin flat floor inset */}
          <rect x="36" y="70" width="288" height="126" rx="6" fill="url(#sinkFloor)" />

          {/* Drain */}
          <circle cx="180" cy="130" r="10" fill="#899ca8" stroke="#6f828f" strokeWidth="2" />
          <circle cx="180" cy="130" r="4" fill="#5e707c" />

          {/* Chrome faucet mounted above center back rim */}
          <ellipse cx="180" cy="48" rx="12" ry="6" fill="#6f818d" />
          <rect x="171" y="6" width="18" height="42" rx="9" fill="url(#faucetChrome)" stroke="#687a86" strokeWidth="1.5" />

          {/* ALL 6 DISHES SITTING FULLY INSIDE THE RECTANGULAR BASIN (x: 36..324, y: 70..196), ZERO INTERSECTIONS */}
          {/* Row 1: 3 Cobalt Small Plates (cx = 82, 152, 222, r = 27 -> clean 16px gaps) */}
          {[82, 152, 222].map((cx, i) => (
            <g key={`p-${i}`}>
              <circle cx={cx} cy={104} r={26} fill="#fcfaf4" stroke="#ccd6dc" strokeWidth="2" />
              <circle cx={cx} cy={104} r={21} fill="none" stroke="#2b62d9" strokeWidth="3.5" />
              <circle cx={cx} cy={104} r={14} fill="#f4eee2" />
            </g>
          ))}

          {/* Mustard Spatula on right side (x: 266..314, y: 80..180) */}
          <g transform="translate(290 132)">
            <rect x="-13" y="-44" width="26" height="32" rx="5" fill="#f6b93b" stroke="#c98617" strokeWidth="2" />
            <line x1="-5" y1="-36" x2="-5" y2="-20" stroke="#c98617" strokeWidth="2" strokeLinecap="round" />
            <line x1="0" y1="-36" x2="0" y2="-20" stroke="#c98617" strokeWidth="2" strokeLinecap="round" />
            <line x1="5" y1="-36" x2="5" y2="-20" stroke="#c98617" strokeWidth="2" strokeLinecap="round" />
            <rect x="-3" y="-12" width="6" height="14" fill="#6f574c" />
            <rect x="-5" y="2" width="10" height="40" rx="5" fill="#46332a" />
          </g>

          {/* Row 2 Left: Steel Saucepan (cx = 86, cy = 162, r = 28 + handle to right x = 114..152) */}
          <g>
            <rect x="112" y="157" width="38" height="10" rx="5" fill="#46332a" />
            <circle cx="86" cy="162" r="28" fill="#c7d4df" stroke="#7c8f9e" strokeWidth="2.5" />
            <circle cx="86" cy="162" r="21" fill="#a8b9c7" />
            <path d="M72 150c6-5 16-6 24-3" stroke="#eef5f9" strokeWidth="2.5" strokeLinecap="round" fill="none" />
          </g>

          {/* Row 2 Center-Right: Cream Bowl (cx = 212, cy = 162, r = 26) */}
          <g>
            <circle cx="212" cy="162" r="26" fill="#fff5e0" stroke="#d8c096" strokeWidth="2.2" />
            <circle cx="212" cy="162" r="17" fill="#f3dfc0" />
            <circle cx="212" cy="162" r="8" fill="#ead0a6" />
          </g>
        </svg>
      </div>

      {/* Bottom Half: Full Inventory Sheet */}
      <div
        onPointerDown={(e) => {
          dragStartY.current = e.clientY;
        }}
        onPointerUp={(e) => {
          if (dragStartY.current !== null && e.clientY - dragStartY.current > 44) {
            onStartLoading();
          }
          dragStartY.current = null;
        }}
        style={{
          width: "100%",
          maxWidth: 440,
          margin: "0 auto",
          background: "linear-gradient(180deg, #218f89 0%, #177872 100%)",
          borderTopLeftRadius: 30,
          borderTopRightRadius: 30,
          padding: "12px 18px max(18px, env(safe-area-inset-bottom))",
          boxShadow: "0 -10px 28px rgba(10, 56, 54, 0.25)",
          color: "#ffffff",
        }}
      >
        <div
          style={{
            width: 48,
            height: 5,
            borderRadius: 999,
            background: "rgba(255,255,255,0.45)",
            margin: "0 auto 10px",
          }}
        />
        <h2 style={{ margin: 0, textAlign: "center", fontSize: 27, fontWeight: 800, lineHeight: 1.1 }}>
          Today&apos;s dirty dishes
        </h2>
        <p
          style={{
            margin: "3px 0 14px",
            textAlign: "center",
            fontSize: 13.5,
            fontWeight: 600,
            color: "rgba(255,255,255,0.85)",
          }}
        >
          {items.length} dishes · plan your load before you start
        </p>

        {/* 2x3 Dish Grid */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(3, 1fr)",
            gap: 10,
            marginBottom: 16,
          }}
        >
          {items.map((item) => {
            const isSet = item.archetype === "smallPlate" && item.variantId === "cobalt";
            return (
              <div
                key={item.id}
                style={{
                  position: "relative",
                  background: "rgba(12, 74, 70, 0.48)",
                  border: "1.5px solid rgba(255,255,255,0.14)",
                  borderRadius: 18,
                  padding: "14px 6px 10px",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  textAlign: "center",
                }}
              >
                {isSet && (
                  <span
                    style={{
                      position: "absolute",
                      top: -7,
                      padding: "2px 7px",
                      borderRadius: 999,
                      background: "#ffffff",
                      color: "#1a56b8",
                      fontSize: 9,
                      fontWeight: 800,
                      letterSpacing: "0.03em",
                      boxShadow: "0 2px 5px rgba(0,0,0,0.15)",
                    }}
                  >
                    MATCHING SET
                  </span>
                )}
                <DishIcon archetype={item.archetype} variantId={item.variantId} size={42} />
                <div style={{ fontSize: 13, fontWeight: 800, lineHeight: 1.15, marginTop: 4 }}>
                  {item.archetype === "smallPlate" ? "Small plate" : item.label.replace("Mustard ", "")}
                </div>
                <div style={{ fontSize: 10.5, fontWeight: 600, color: "rgba(255,255,255,0.78)" }}>
                  {dishMetaLine(item)}
                </div>
              </div>
            );
          })}
        </div>

        <button
          type="button"
          className="btn-3d btn-gold"
          onClick={onStartLoading}
          style={{ width: "100%", padding: "14px 20px", fontSize: 22 }}
        >
          Let&apos;s load!
        </button>
        <div
          style={{
            marginTop: 8,
            textAlign: "center",
            fontSize: 12.5,
            fontWeight: 700,
            color: "rgba(255,255,255,0.8)",
          }}
        >
          ⌄ swipe down to see the dishwasher
        </div>
      </div>
    </div>
  );
}

/**
 * Pinned Dirty Dishes Tray that persists on Front & Overhead screens:
 * - Collapsed: Tetris-style next-3 strip + "+N more" badge
 * - Expanded: Full 6-dish sheet showing loaded checkmarks and allowing tap to select or pick up
 * - Supports swipe up/down on the handle AND drag-from-tray onto the 3D rack!
 */
export function PinnedDishTray({
  items,
  unplacedItems,
  placements,
  selectedItemId,
  expanded,
  canDrag,
  onToggleExpanded,
  onSelectItem,
  onPickupItem,
  onStartDrag,
}: {
  items: readonly DishItem[];
  unplacedItems: readonly DishItem[];
  placements: readonly GridPlacement[];
  selectedItemId: string | null;
  expanded: boolean;
  canDrag: boolean;
  onToggleExpanded: (next: boolean) => void;
  onSelectItem: (itemId: string) => void;
  onPickupItem: (itemId: string) => void;
  onStartDrag: (itemId: string) => void;
}) {
  const sheetDragY = useRef<number | null>(null);
  const cardDragRef = useRef<{ itemId: string; startX: number; startY: number; started: boolean } | null>(null);

  const placementById = new Map<string, RackId>();
  for (const p of placements) placementById.set(p.itemId, p.rack);

  // Order the Next-3 strip so the selected unplaced dish is visible first if any
  const orderedUnplaced = [...unplacedItems];
  if (selectedItemId) {
    const idx = orderedUnplaced.findIndex((i) => i.id === selectedItemId);
    if (idx > 2) {
      const [picked] = orderedUnplaced.splice(idx, 1);
      orderedUnplaced.unshift(picked);
    }
  }
  const nextThree = orderedUnplaced.slice(0, 3);
  const extraCount = Math.max(0, orderedUnplaced.length - 3);

  const handleCardPointerDown = (itemId: string, e: React.PointerEvent) => {
    if (!canDrag) return;
    cardDragRef.current = { itemId, startX: e.clientX, startY: e.clientY, started: false };
  };

  const handleCardPointerMove = (e: React.PointerEvent) => {
    const d = cardDragRef.current;
    if (!d || d.started) return;
    const dy = d.startY - e.clientY;
    const dist = Math.hypot(e.clientX - d.startX, dy);
    if (dist > 10 && dy > 6) {
      d.started = true;
      onSelectItem(d.itemId);
      onStartDrag(d.itemId);
    }
  };

  const handleCardPointerUp = () => {
    cardDragRef.current = null;
  };

  return (
    <div
      style={{
        position: "fixed",
        left: "50%",
        bottom: 0,
        transform: "translateX(-50%)",
        width: "100%",
        maxWidth: 440,
        zIndex: 30,
        background: "linear-gradient(180deg, #1f8e88 0%, #15746f 100%)",
        borderTopLeftRadius: 26,
        borderTopRightRadius: 26,
        padding: "8px 14px max(12px, env(safe-area-inset-bottom))",
        boxShadow: "0 -8px 26px rgba(10, 52, 50, 0.28)",
        borderTop: "2px solid rgba(255,255,255,0.22)",
        color: "#ffffff",
      }}
    >
      {/* Swipe Handle & Header */}
      <div
        role="button"
        tabIndex={0}
        aria-label={expanded ? "Collapse dish tray" : "Expand all dishes"}
        onClick={() => onToggleExpanded(!expanded)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") onToggleExpanded(!expanded);
        }}
        onPointerDown={(e) => {
          sheetDragY.current = e.clientY;
        }}
        onPointerUp={(e) => {
          if (sheetDragY.current !== null) {
            const dy = e.clientY - sheetDragY.current;
            if (dy < -24 && !expanded) onToggleExpanded(true);
            else if (dy > 24 && expanded) onToggleExpanded(false);
          }
          sheetDragY.current = null;
        }}
        style={{ cursor: "pointer", touchAction: "none", paddingBottom: 8 }}
      >
        <div
          style={{
            width: 44,
            height: 5,
            borderRadius: 999,
            background: "rgba(255,255,255,0.45)",
            margin: "0 auto 7px",
          }}
        />
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
          <div style={{ display: "flex", alignItems: "baseline", gap: 6 }}>
            <span style={{ fontSize: 16, fontWeight: 800 }}>
              {expanded ? `All dishes · ${placements.length} of ${items.length} loaded` : "Next up"}
            </span>
            {!expanded && (
              <span style={{ fontSize: 11.5, fontWeight: 600, color: "rgba(255,255,255,0.78)" }}>
                · swipe up for all dishes
              </span>
            )}
          </div>
          {unplacedItems.length === 0 ? (
            <span
              style={{
                padding: "3px 11px",
                borderRadius: 999,
                background: "#58c459",
                color: "#ffffff",
                fontSize: 12,
                fontWeight: 800,
              }}
            >
              All loaded!
            </span>
          ) : (
            <span
              style={{
                padding: "3px 11px",
                borderRadius: 999,
                background: "#f6b93b",
                color: "#4a2b05",
                fontSize: 12,
                fontWeight: 800,
              }}
            >
              {unplacedItems.length} left
            </span>
          )}
        </div>
      </div>

      {/* Expanded 2x3 full inventory view */}
      {expanded ? (
        <div>
          <p style={{ margin: "0 0 10px", fontSize: 12, fontWeight: 600, color: "rgba(255,255,255,0.8)" }}>
            Tap an unplaced dish to select · tap a loaded dish to pick it back up
          </p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 9, marginBottom: 10 }}>
            {items.map((item) => {
              const placedRack = placementById.get(item.id);
              const isSelected = !placedRack && selectedItemId === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (placedRack) {
                      onPickupItem(item.id);
                    } else {
                      onSelectItem(item.id);
                      onToggleExpanded(false);
                    }
                  }}
                  style={{
                    position: "relative",
                    borderRadius: 16,
                    padding: "10px 6px 8px",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    textAlign: "center",
                    background: isSelected ? "#fff8e7" : "rgba(11, 70, 66, 0.52)",
                    color: isSelected ? "#4a2b05" : "#ffffff",
                    border: isSelected ? "2.5px solid #f6b93b" : "1.5px solid rgba(255,255,255,0.14)",
                    opacity: placedRack ? 0.72 : 1,
                  }}
                >
                  {placedRack && (
                    <span
                      style={{
                        position: "absolute",
                        top: 6,
                        right: 6,
                        width: 20,
                        height: 20,
                        borderRadius: "50%",
                        background: "#58c459",
                        color: "#ffffff",
                        fontSize: 12,
                        fontWeight: 800,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      ✓
                    </span>
                  )}
                  <DishIcon archetype={item.archetype} variantId={item.variantId} size={36} />
                  <div style={{ fontSize: 12.5, fontWeight: 800, lineHeight: 1.15, marginTop: 3 }}>
                    {item.archetype === "smallPlate" ? "Small plate" : item.label.replace("Mustard ", "")}
                  </div>
                  <div
                    style={{
                      fontSize: 10.5,
                      fontWeight: 600,
                      color: isSelected ? "#8a5a14" : "rgba(255,255,255,0.75)",
                    }}
                  >
                    {placedRack ? `loaded · ${placedRack}` : dishMetaLine(item)}
                  </div>
                </button>
              );
            })}
          </div>
          <div style={{ textAlign: "center", fontSize: 12, fontWeight: 700, color: "rgba(255,255,255,0.75)" }}>
            ⌄ swipe down for the compact strip
          </div>
        </div>
      ) : (
        /* Collapsed Tetris-style Next-3 Strip */
        <div
          style={{
            display: "flex",
            gap: 8,
            alignItems: "stretch",
            minHeight: 82,
          }}
        >
          {nextThree.length === 0 ? (
            <div
              style={{
                flex: 1,
                borderRadius: 16,
                background: "rgba(11, 70, 66, 0.42)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 14,
                fontWeight: 700,
                color: "rgba(255,255,255,0.88)",
              }}
            >
              Every dish is loaded — press Start Wash!
            </div>
          ) : (
            <>
              {nextThree.map((item, idx) => {
                const isSelected = selectedItemId === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectItem(item.id)}
                    onPointerDown={(e) => handleCardPointerDown(item.id, e)}
                    onPointerMove={handleCardPointerMove}
                    onPointerUp={handleCardPointerUp}
                    style={{
                      position: "relative",
                      flex: 1,
                      minWidth: 0,
                      borderRadius: 16,
                      padding: "10px 6px 7px",
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      justifyContent: "center",
                      textAlign: "center",
                      touchAction: "none",
                      background: isSelected ? "#fff8e7" : "rgba(11, 70, 66, 0.48)",
                      color: isSelected ? "#4a2b05" : "#ffffff",
                      border: isSelected ? "2.5px solid #f6b93b" : "1.5px solid rgba(255,255,255,0.14)",
                      boxShadow: isSelected ? "0 4px 12px rgba(0,0,0,0.18)" : "none",
                    }}
                  >
                    {idx === 0 && (
                      <span
                        style={{
                          position: "absolute",
                          top: -8,
                          padding: "1px 8px",
                          borderRadius: 999,
                          background: "#f6b93b",
                          color: "#4a2b05",
                          fontSize: 9.5,
                          fontWeight: 800,
                        }}
                      >
                        NEXT
                      </span>
                    )}
                    {item.archetype === "saucepan" && (
                      <span
                        style={{
                          position: "absolute",
                          top: 4,
                          right: 4,
                          padding: "1px 5px",
                          borderRadius: 999,
                          background: "#ffffff",
                          color: "#15746f",
                          fontSize: 8.5,
                          fontWeight: 800,
                        }}
                      >
                        ↓ Bottom
                      </span>
                    )}
                    <DishIcon archetype={item.archetype} variantId={item.variantId} size={34} />
                    <div
                      style={{
                        fontSize: 12,
                        fontWeight: 800,
                        lineHeight: 1.1,
                        marginTop: 2,
                        whiteSpace: "nowrap",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        maxWidth: "100%",
                      }}
                    >
                      {item.archetype === "smallPlate" ? "Small plate" : item.label.replace("Mustard ", "")}
                    </div>
                    <div
                      style={{
                        fontSize: 10,
                        fontWeight: 600,
                        color: isSelected ? "#8a5a14" : "rgba(255,255,255,0.78)",
                      }}
                    >
                      {isSelected ? `selected · ${dishUnitCount(item)}u` : `${dishUnitCount(item)} units`}
                    </div>
                  </button>
                );
              })}

              {extraCount > 0 && (
                <button
                  type="button"
                  onClick={() => onToggleExpanded(true)}
                  style={{
                    width: 60,
                    flexShrink: 0,
                    borderRadius: 16,
                    background: "rgba(11, 70, 66, 0.56)",
                    border: "1.5px solid rgba(255,255,255,0.16)",
                    color: "#ffffff",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <span style={{ fontSize: 18, fontWeight: 800, lineHeight: 1 }}>+{extraCount}</span>
                  <span style={{ fontSize: 10.5, fontWeight: 600, opacity: 0.85 }}>more</span>
                </button>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
