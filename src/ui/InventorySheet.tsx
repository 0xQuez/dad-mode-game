import { useEffect, useRef, useState } from "react";
import { DRAG_THRESHOLD_PX, exceededDragThreshold } from "../state/useGridGame.ts";
import type { ArchetypeId, DishItem, GridPlacement } from "../engine/grid/types.ts";
import { DishIcon } from "./DishIcon.tsx";

interface DishGroupMeta {
  readonly order: number;
  readonly displayName: string;
  readonly tag?: { readonly text: string; readonly bg: string; readonly color: string };
  readonly hint: string;
}

const V6_DISH_META: Partial<Record<ArchetypeId, DishGroupMeta>> = {
  smallPlate: {
    order: 0,
    displayName: "Small plate",
    tag: { text: "★ Matching set", bg: "#f5b32e", color: "#4d2f04" },
    hint: "4 units · top rack · upright in slots",
  },
  saucepan: {
    order: 1,
    displayName: "Saucepan",
    tag: { text: "↓ Bottom only", bg: "#f5b32e", color: "#4d2f04" },
    hint: "24 units · upside down · bowl can nest inside",
  },
  bowl: {
    order: 2,
    displayName: "Bowl",
    tag: { text: "Nest", bg: "#d9c4ff", color: "#43227a" },
    hint: "5 units · nests in the saucepan",
  },
  utensil: {
    order: 3,
    displayName: "Spatula",
    hint: "3 units · fits a narrow gap · Tight Fit +40",
  },
};

interface DishGroup {
  key: string;
  label: string;
  archetype: DishItem["archetype"];
  variantId?: string;
  tag?: { readonly text: string; readonly bg: string; readonly color: string };
  hint: string;
  order: number;
  dirtyItems: DishItem[];
}

function groupDirtyDishes(unplacedItems: readonly DishItem[]): DishGroup[] {
  const map = new Map<string, DishGroup>();
  for (const item of unplacedItems) {
    const key = `${item.archetype}::${item.variantId ?? ""}`;
    const existing = map.get(key);
    if (existing) {
      existing.dirtyItems.push(item);
    } else {
      const meta = V6_DISH_META[item.archetype];
      map.set(key, {
        key,
        label: meta?.displayName ?? item.label.replace(/\s+#?\d+$/, ""),
        archetype: item.archetype,
        variantId: item.variantId,
        tag: meta?.tag,
        hint: meta?.hint ?? "Tap a glowing slot to place",
        order: meta?.order ?? 99,
        dirtyItems: [item],
      });
    }
  }
  return Array.from(map.values()).sort((a, b) => a.order - b.order);
}

/** Crisp 28px dirty-plate SVG icon (plate + grime marks + soap bubbles) for the 54px floating button. */
function DirtyPlateFabIcon({ allLoaded }: { allLoaded: boolean }) {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" fill="none" aria-hidden="true">
      {/* Outer ceramic plate */}
      <circle cx="14" cy="14.5" r="11" fill="#FFFDF5" stroke="#4D2F04" strokeWidth="2.2" />
      {/* Inner rim */}
      <circle cx="14" cy="14.5" r="7.2" fill="#F3E3C3" stroke="#C98A1E" strokeWidth="1.3" />
      {allLoaded ? (
        /* Sparkle shine when all loaded */
        <path
          d="M14 9.5L15.1 12.9L18.5 14L15.1 15.1L14 18.5L12.9 15.1L9.5 14L12.9 12.9L14 9.5Z"
          fill="#47933B"
        />
      ) : (
        <>
          {/* Subtle grime smudge marks */}
          <ellipse cx="11.5" cy="13.2" rx="2.1" ry="1.2" transform="rotate(-18 11.5 13.2)" fill="#C98A1E" opacity="0.72" />
          <circle cx="16.2" cy="16.5" r="1.45" fill="#B83C2B" opacity="0.58" />
          <circle cx="13.8" cy="17.2" r="0.85" fill="#C98A1E" opacity="0.65" />
          {/* Two little soap/water bubbles */}
          <circle cx="19.8" cy="8.2" r="2.1" fill="#8FD1EA" stroke="#2B3A42" strokeWidth="1.2" />
          <circle cx="22.8" cy="11.4" r="1.25" fill="#DDF5FF" stroke="#2B3A42" strokeWidth="1.0" />
        </>
      )}
    </svg>
  );
}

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
      {/* 3D dish icon tile */}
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

      {/* Type name, optional tag pill, hint line */}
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

      {/* Teal ×N count pill */}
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
        ×{group.dirtyItems.length}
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
  selectedItemId: string | null;
  expanded: boolean;
  canDrag: boolean;
  isFrontView?: boolean;
  onToggleExpanded: (expanded: boolean) => void;
  onSelectItem: (itemId: string) => void;
  onPickupItem: (itemId: string) => void;
  onStartDrag: (itemId: string) => void;
  onRequestStartWash: () => void;
}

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
  onRequestStartWash,
}: PinnedDishTrayProps) {
  const dirtyGroups = groupDirtyDishes(unplacedItems);
  const selectedItem = selectedItemId
    ? unplacedItems.find((i) => i.id === selectedItemId) ?? null
    : null;
  const remainingOfSelectedType = selectedItem
    ? unplacedItems.filter(
        (i) =>
          i.archetype === selectedItem.archetype &&
          (i.variantId ?? null) === (selectedItem.variantId ?? null),
      ).length
    : 0;
  const selectedDisplayName = selectedItem
    ? V6_DISH_META[selectedItem.archetype]?.displayName ??
      selectedItem.label.replace(/\s+#?\d+$/, "")
    : "";

  const allLoaded = unplacedItems.length === 0;
  const [highlightedKey, setHighlightedKey] = useState<string | null>(null);
  const [closing, setClosing] = useState(false);
  const touchStartYRef = useRef<number | null>(null);
  const pendingTrayDragRef = useRef<{
    itemId: string;
    startX: number;
    startY: number;
    triggered: boolean;
  } | null>(null);
  const suppressTrayClickRef = useRef(false);

  const beginPendingTrayDrag = (itemId: string, e: React.PointerEvent) => {
    if (!canDrag) return;
    pendingTrayDragRef.current = {
      itemId,
      startX: e.clientX,
      startY: e.clientY,
      triggered: false,
    };
  };

  useEffect(() => {
    if (!canDrag) {
      pendingTrayDragRef.current = null;
      return;
    }
    const onMove = (e: PointerEvent) => {
      const pending = pendingTrayDragRef.current;
      if (!pending || pending.triggered) return;
      if (exceededDragThreshold(pending.startX, pending.startY, e.clientX, e.clientY, DRAG_THRESHOLD_PX)) {
        pending.triggered = true;
        suppressTrayClickRef.current = true;
        setClosing(false);
        setHighlightedKey(null);
        onStartDrag(pending.itemId);
      }
    };
    const onUp = () => {
      const pending = pendingTrayDragRef.current;
      pendingTrayDragRef.current = null;
      if (pending?.triggered) {
        window.setTimeout(() => {
          suppressTrayClickRef.current = false;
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
  }, [canDrag, onStartDrag]);

  const closeSheetSmoothly = () => {
    if (closing) return;
    setClosing(true);
    window.setTimeout(() => {
      setClosing(false);
      setHighlightedKey(null);
      onToggleExpanded(false);
    }, 220);
  };

  const handlePickGroup = (group: DishGroup) => {
    if (suppressTrayClickRef.current) return;
    const nextItem = group.dirtyItems[0];
    if (!nextItem) return;
    setHighlightedKey(group.key);
    onSelectItem(nextItem.id);
    // Highlight row with mustard outline for 120 ms, then slide down over 220 ms (§17.3)
    window.setTimeout(() => {
      closeSheetSmoothly();
    }, 120);
  };

  return (
    <>
      {/* Bottom bar: compact selected-dish / Start Wash on left + discreet 54px circular Dirty dishes FAB on bottom-right */}
      <div
        style={{
          position: "fixed",
          left: 0,
          right: 0,
          bottom: 0,
          zIndex: 22,
          padding: "8px 14px max(14px, env(safe-area-inset-bottom))",
          display: "flex",
          justifyContent: "center",
          pointerEvents: "none",
        }}
      >
        <div
          style={{
            width: "100%",
            maxWidth: 420,
            display: "flex",
            alignItems: "center",
            justifyContent: allLoaded || selectedItem ? "space-between" : "flex-end",
            gap: 10,
            pointerEvents: "none",
          }}
        >
          {/* Left slot: Start Wash when all loaded, or compact STILL SELECTED chip when a dish is active */}
          {allLoaded ? (
            <button
              type="button"
              data-start-wash-all-loaded="true"
              className="btn-3d btn-green"
              onClick={onRequestStartWash}
              style={{
                flex: 1,
                height: 54,
                borderRadius: 24,
                fontSize: 18,
                fontWeight: 800,
                pointerEvents: "auto",
              }}
            >
              Start Wash
            </button>
          ) : selectedItem ? (
            <button
              type="button"
              data-selected-dish-pill="true"
              data-selected-item-id={selectedItem.id}
              onPointerDown={(e) => beginPendingTrayDrag(selectedItem.id, e)}
              onClick={() => {
                if (suppressTrayClickRef.current) return;
                onToggleExpanded(true);
              }}
              style={{
                position: "relative",
                flex: 1,
                minWidth: 0,
                maxWidth: 290,
                height: 54,
                borderRadius: 22,
                padding: "3px 12px 0",
                background: "#fffaf0",
                border: "2.5px solid #F2B33D",
                boxShadow: "0 4px 0 #C98A1E, 0 8px 18px rgba(15, 58, 56, 0.2)",
                display: "flex",
                alignItems: "center",
                gap: 8,
                textAlign: "left",
                cursor: canDrag ? "grab" : "pointer",
                touchAction: canDrag ? "none" : "manipulation",
                pointerEvents: "auto",
              }}
            >
              <span
                style={{
                  position: "absolute",
                  top: -9,
                  left: 16,
                  padding: "1px 8px",
                  borderRadius: 999,
                  background: "#F2B33D",
                  color: "#4d2f04",
                  fontSize: 9,
                  fontWeight: 800,
                  letterSpacing: "0.04em",
                  whiteSpace: "nowrap",
                  boxShadow: "0 2px 4px rgba(0,0,0,0.14)",
                }}
              >
                STILL SELECTED
              </span>
              <DishIcon
                archetype={selectedItem.archetype}
                variantId={selectedItem.variantId}
                size={30}
              />
              <div style={{ minWidth: 0, flex: 1 }}>
                <div
                  style={{
                    fontSize: 13,
                    fontWeight: 800,
                    color: "#153a38",
                    lineHeight: 1.12,
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                  }}
                >
                  {selectedDisplayName} ×{remainingOfSelectedType} left
                </div>
                <div style={{ fontSize: 10.5, fontWeight: 700, color: "#7a5310" }}>
                  {canDrag ? "drag or tap a slot" : "tap a slot to place"}
                </div>
              </div>
            </button>
          ) : null}

          {/* Discreet 54px circular floating Dirty dishes button in bottom-right corner */}
          <button
            type="button"
            data-dirty-dishes-btn="true"
            aria-label={
              allLoaded
                ? "All dishes loaded — open dish list"
                : `Dirty dishes (${unplacedItems.length} left)`
            }
            className="btn-3d"
            onClick={() => onToggleExpanded(true)}
            style={{
              position: "relative",
              width: 54,
              height: 54,
              minWidth: 54,
              borderRadius: "50%",
              padding: 0,
              background: allLoaded
                ? "linear-gradient(180deg, #7FD06C 0%, #6BBF59 100%)"
                : "linear-gradient(180deg, #FFD466 0%, #F2B33D 100%)",
              boxShadow: allLoaded
                ? "0 4px 0 #47933B, 0 8px 18px rgba(10, 44, 42, 0.26), inset 0 2px 0 rgba(255,255,255,0.45)"
                : "0 4px 0 #C98A1E, 0 8px 18px rgba(10, 44, 42, 0.26), inset 0 2px 0 rgba(255,255,255,0.5)",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
              pointerEvents: "auto",
            }}
          >
            <DirtyPlateFabIcon allLoaded={allLoaded} />
            {allLoaded ? (
              <span
                data-all-loaded-badge="true"
                style={{
                  position: "absolute",
                  top: -5,
                  right: -5,
                  width: 22,
                  height: 22,
                  borderRadius: "50%",
                  background: "#47933B",
                  border: "2px solid #ffffff",
                  boxShadow: "0 2px 6px rgba(0,0,0,0.24)",
                  color: "#ffffff",
                  fontSize: 12,
                  fontWeight: 800,
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  lineHeight: 1,
                }}
              >
                ✓
              </span>
            ) : (
              <span
                data-dirty-count={unplacedItems.length}
                style={{
                  position: "absolute",
                  top: -5,
                  right: -5,
                  minWidth: 22,
                  height: 22,
                  padding: "0 5px",
                  borderRadius: 999,
                  background: "#EA5B45",
                  border: "2px solid #ffffff",
                  boxShadow: "0 2px 6px rgba(0,0,0,0.24)",
                  color: "#ffffff",
                  fontSize: 12,
                  fontWeight: 800,
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  lineHeight: 1,
                }}
              >
                {unplacedItems.length}
              </span>
            )}
          </button>
        </div>
      </div>
      {/* §17.3 Opened "Dirty dishes" teal bottom sheet (v6-03-dirty-dishes-open.png) */}
      {expanded && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Dirty dishes"
          data-dirty-dishes-pane="true"
          onClick={closeSheetSmoothly}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 35,
            background: "rgba(10, 40, 40, 0.45)",
            display: "flex",
            flexDirection: "column",
            justifyContent: "flex-end",
            alignItems: "center",
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            onTouchStart={(e) => {
              touchStartYRef.current = e.touches[0]?.clientY ?? null;
            }}
            onTouchEnd={(e) => {
              const startY = touchStartYRef.current;
              const endY = e.changedTouches[0]?.clientY ?? null;
              touchStartYRef.current = null;
              if (startY !== null && endY !== null && endY - startY > 60) {
                closeSheetSmoothly();
              }
            }}
            style={{
              width: "100%",
              maxWidth: 440,
              maxHeight: "84vh",
              background: "linear-gradient(180deg, #1f9b92 0%, #157770 100%)",
              borderTopLeftRadius: 30,
              borderTopRightRadius: 30,
              padding: "10px 16px max(20px, env(safe-area-inset-bottom))",
              boxShadow: "0 -12px 38px rgba(8, 36, 35, 0.36)",
              display: "flex",
              flexDirection: "column",
              gap: 11,
              overflowY: "auto",
              animation: closing ? "v6SheetOut 220ms ease-in forwards" : "v6SheetIn 220ms ease-out",
            }}
          >
            {/* Drag handle */}
            <div
              style={{
                width: 44,
                height: 5,
                borderRadius: 999,
                background: "rgba(255, 255, 255, 0.38)",
                margin: "0 auto 2px",
              }}
            />

            {/* Sheet header: "Dirty dishes · N left" + subtitle + × close button */}
            <div style={{ position: "relative", textAlign: "center", paddingRight: 36, paddingLeft: 36 }}>
              <h2
                style={{
                  fontSize: 23,
                  fontWeight: 800,
                  color: "#ffffff",
                  lineHeight: 1.1,
                }}
              >
                Dirty dishes ·{" "}
                <span style={{ color: "#ffd466" }}>{unplacedItems.length} left</span>
              </h2>
              <p
                style={{
                  marginTop: 3,
                  fontSize: 13,
                  fontWeight: 700,
                  color: "rgba(232, 255, 252, 0.9)",
                }}
              >
                Hold & drag onto the rack · or tap to select
              </p>
              <button
                type="button"
                className="btn-3d btn-white"
                onClick={closeSheetSmoothly}
                aria-label="Close dirty dishes"
                style={{
                  position: "absolute",
                  top: 0,
                  right: 0,
                  width: 38,
                  height: 38,
                  borderRadius: "50%",
                  fontSize: 18,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                ×
              </button>
            </div>

            {/* Remaining dirty dish cream rows */}
            <div style={{ display: "flex", flexDirection: "column", gap: 11, marginTop: 4 }}>
              {dirtyGroups.map((g) => (
                <DishTypeRow
                  key={g.key}
                  group={g}
                  interactive={true}
                  draggable={canDrag}
                  highlighted={highlightedKey === g.key}
                  onPointerDown={(e) => {
                    const nextItem = g.dirtyItems[0];
                    if (nextItem) beginPendingTrayDrag(nextItem.id, e);
                  }}
                  onPick={() => handlePickGroup(g)}
                />
              ))}
            </div>

            {/* Optional quick pickup of loaded dishes if player wants to reposition */}
            {placements.length > 0 && (
              <div
                style={{
                  marginTop: 4,
                  paddingTop: 10,
                  borderTop: "1px solid rgba(255, 255, 255, 0.2)",
                }}
              >
                <div
                  style={{
                    fontSize: 12,
                    fontWeight: 800,
                    color: "rgba(232, 255, 252, 0.85)",
                    marginBottom: 6,
                  }}
                >
                  Loaded ({placements.length}/{items.length}) · tap to pick back up
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  {placements.map((p) => {
                    const it = items.find((x) => x.id === p.itemId);
                    if (!it) return null;
                    return (
                      <button
                        key={p.itemId}
                        type="button"
                        onClick={() => {
                          onPickupItem(p.itemId);
                          closeSheetSmoothly();
                        }}
                        style={{
                          padding: "5px 10px",
                          borderRadius: 999,
                          background: "rgba(255, 250, 240, 0.92)",
                          border: "1.5px solid rgba(255,255,255,0.6)",
                          fontSize: 12,
                          fontWeight: 700,
                          color: "#153a38",
                          cursor: "pointer",
                        }}
                      >
                        {it.label} ({p.rack}) ↩
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
