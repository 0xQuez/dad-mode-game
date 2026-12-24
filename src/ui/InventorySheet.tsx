import type { DishItem, GridPlacement } from "../engine/grid/types.ts";
import { DishIcon } from "./DishIcon.tsx";

interface DishGroup {
  key: string;
  label: string;
  archetype: DishItem["archetype"];
  variantId?: string;
  rackHint: string;
  dirtyItems: DishItem[];
}

function rackHintFor(item: DishItem): string {
  switch (item.archetype) {
    case "saucepan":
      return "Bottom rack · nest bowl inside";
    case "bowl":
      return "Fits inside saucepan or top rack";
    case "smallPlate":
      return "Top rack · matching set bonus";
    case "utensil":
      return "Basket or flat in top crevice";
    default:
      return "Tap a glowing slot to place";
  }
}

function groupDirtyDishes(unplacedItems: readonly DishItem[]): DishGroup[] {
  const map = new Map<string, DishGroup>();
  for (const item of unplacedItems) {
    const key = `${item.archetype}::${item.variantId ?? ""}`;
    const existing = map.get(key);
    if (existing) {
      existing.dirtyItems.push(item);
    } else {
      map.set(key, {
        key,
        label: item.label.replace(/\s+#?\d+$/, ""),
        archetype: item.archetype,
        variantId: item.variantId,
        rackHint: rackHintFor(item),
        dirtyItems: [item],
      });
    }
  }
  return Array.from(map.values());
}

interface InventoryIntroProps {
  levelIndex: number;
  levelName: string;
  items: readonly DishItem[];
  onStartLoading: () => void;
  onOpenSettings: () => void;
}

/**
 * Level-start inventory pane: shown right after picking a level and finishing (or skipping)
 * the §16 transition. Lists all dirty dishes for the level grouped by type with counts and
 * clear dish visuals, with "Let's load!" dismissing into the dishwasher front view (nothing selected).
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
      aria-label="Level dirty dishes"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 28,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        padding: "max(14px, env(safe-area-inset-top)) 16px max(18px, env(safe-area-inset-bottom))",
        background:
          "radial-gradient(circle at 50% 8%, #2eb5aa 0%, #209e95 54%, #177c75 100%)",
        overflowY: "auto",
      }}
    >
      {/* Top bar */}
      <div
        style={{
          width: "100%",
          maxWidth: 460,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 14,
        }}
      >
        <div className="hud-pill" style={{ padding: "8px 15px", fontSize: 14, fontWeight: 800 }}>
          Level {levelIndex} · {levelName}
        </div>
        <button
          type="button"
          className="btn-3d btn-white"
          onClick={onOpenSettings}
          aria-label="Settings"
          style={{ width: 42, height: 42, borderRadius: "50%", fontSize: 18 }}
        >
          ⚙
        </button>
      </div>

      {/* Main clean inventory card */}
      <div
        style={{
          width: "100%",
          maxWidth: 460,
          margin: "auto 0",
          background: "#ffffff",
          borderRadius: 28,
          padding: "20px 18px 18px",
          boxShadow: "0 16px 40px rgba(10, 48, 45, 0.28)",
          display: "flex",
          flexDirection: "column",
          gap: 14,
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
          <div>
            <h1 style={{ fontSize: 24, fontWeight: 800, color: "#143735", lineHeight: 1.1 }}>
              Today&apos;s dirty dishes
            </h1>
            <p style={{ fontSize: 13, fontWeight: 700, color: "#2b7a74", marginTop: 3 }}>
              Everything to pack in this load
            </p>
          </div>
          <span
            style={{
              padding: "5px 12px",
              borderRadius: 999,
              background: "#e7f7f5",
              color: "#156d66",
              fontSize: 13.5,
              fontWeight: 800,
              flexShrink: 0,
            }}
          >
            {items.length} dishes
          </span>
        </div>

        {/* Grouped dirty dishes with large clear dish icons and counts */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(175px, 1fr))",
            gap: 10,
          }}
        >
          {groups.map((g) => (
            <div
              key={g.key}
              data-intro-dish-group={g.archetype}
              style={{
                background: "#f4faf9",
                border: "2px solid #d5efec",
                borderRadius: 20,
                padding: "12px 13px",
                display: "flex",
                alignItems: "center",
                gap: 12,
              }}
            >
              <div
                style={{
                  width: 56,
                  height: 56,
                  borderRadius: 16,
                  background: "#ffffff",
                  border: "1.5px solid #dcefeb",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}
              >
                <DishIcon archetype={g.archetype} variantId={g.variantId} size={46} />
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                  <span style={{ fontSize: 15, fontWeight: 800, color: "#143735", lineHeight: 1.15 }}>
                    {g.label}
                  </span>
                  <span
                    style={{
                      padding: "2px 8px",
                      borderRadius: 999,
                      background: "#1e9b91",
                      color: "#ffffff",
                      fontSize: 12.5,
                      fontWeight: 800,
                    }}
                  >
                    ×{g.dirtyItems.length}
                  </span>
                </div>
                <div style={{ fontSize: 12, fontWeight: 600, color: "#3b7974", marginTop: 3, lineHeight: 1.25 }}>
                  {g.rackHint}
                </div>
              </div>
            </div>
          ))}
        </div>

        <button
          type="button"
          data-lets-load-btn="true"
          className="btn-3d btn-green"
          onClick={onStartLoading}
          style={{
            marginTop: 4,
            width: "100%",
            padding: "15px 20px",
            borderRadius: 20,
            fontSize: 18,
          }}
        >
          Let&apos;s load! →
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
  onToggleExpanded: (expanded: boolean) => void;
  onSelectItem: (itemId: string) => void;
  onPickupItem: (itemId: string) => void;
  onStartDrag: (itemId: string) => void;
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

  return (
    <>
      {/* Compact pinned bottom bar: "Dirty dishes (N)" button + optional selected dish pill */}
      <div
        style={{
          position: "fixed",
          left: 0,
          right: 0,
          bottom: 0,
          zIndex: 20,
          padding: "8px 14px max(12px, env(safe-area-inset-bottom))",
          display: "flex",
          justifyContent: "center",
          pointerEvents: "none",
        }}
      >
        <div
          style={{
            width: "100%",
            maxWidth: 440,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 10,
            pointerEvents: "auto",
          }}
        >
          {selectedItem && (
            <button
              type="button"
              data-selected-dish-pill="true"
              data-selected-item-id={selectedItem.id}
              onPointerDown={(e) => {
                if (!canDrag) return;
                e.currentTarget.setPointerCapture?.(e.pointerId);
                onStartDrag(selectedItem.id);
              }}
              onClick={() => onToggleExpanded(true)}
              style={{
                flex: 1,
                minWidth: 0,
                height: 54,
                borderRadius: 20,
                padding: "0 12px",
                background: "rgba(255, 255, 255, 0.96)",
                border: "2.5px solid #f5b32e",
                boxShadow: "0 5px 0 #d39116, 0 8px 18px rgba(15, 58, 56, 0.18)",
                display: "flex",
                alignItems: "center",
                gap: 9,
                textAlign: "left",
                cursor: canDrag ? "grab" : "pointer",
              }}
            >
              <DishIcon
                archetype={selectedItem.archetype}
                variantId={selectedItem.variantId}
                size={34}
              />
              <div style={{ minWidth: 0, flex: 1 }}>
                <div
                  style={{
                    fontSize: 13.5,
                    fontWeight: 800,
                    color: "#153a38",
                    lineHeight: 1.1,
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                  }}
                >
                  {selectedItem.label.replace(/\s+#?\d+$/, "")}
                </div>
                <div style={{ fontSize: 11, fontWeight: 700, color: "#9b6400" }}>
                  {remainingOfSelectedType > 1
                    ? `${remainingOfSelectedType} left · tap rack to place`
                    : "Selected · tap rack to place"}
                </div>
              </div>
            </button>
          )}

          <button
            type="button"
            data-dirty-dishes-btn="true"
            className={unplacedItems.length > 0 ? "btn-3d btn-gold" : "btn-3d btn-white"}
            onClick={() => onToggleExpanded(true)}
            style={{
              height: 54,
              padding: "0 18px",
              borderRadius: 20,
              fontSize: 15.5,
              fontWeight: 800,
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 9,
              flex: selectedItem ? "0 0 auto" : "1 1 auto",
              maxWidth: selectedItem ? undefined : 290,
            }}
          >
            <span>Dirty dishes</span>
            <span
              data-dirty-count={unplacedItems.length}
              style={{
                minWidth: 26,
                height: 26,
                padding: "0 7px",
                borderRadius: 999,
                background: unplacedItems.length > 0 ? "rgba(74, 43, 3, 0.16)" : "#e2f0ee",
                color: unplacedItems.length > 0 ? "#4a2b03" : "#256660",
                fontSize: 13.5,
                fontWeight: 800,
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {unplacedItems.length}
            </span>
          </button>
        </div>
      </div>

      {/* Expanded Dirty Dishes pane: clean grouped list with counts (no sink) */}
      {expanded && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Dirty dishes"
          data-dirty-dishes-pane="true"
          onClick={() => onToggleExpanded(false)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 35,
            background: "rgba(10, 42, 40, 0.52)",
            backdropFilter: "blur(3px)",
            display: "flex",
            flexDirection: "column",
            justifyContent: "flex-end",
            alignItems: "center",
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: 460,
              maxHeight: "82vh",
              background: "#ffffff",
              borderTopLeftRadius: 28,
              borderTopRightRadius: 28,
              padding: "16px 16px max(18px, env(safe-area-inset-bottom))",
              boxShadow: "0 -12px 36px rgba(10, 42, 40, 0.28)",
              display: "flex",
              flexDirection: "column",
              gap: 12,
              overflowY: "auto",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <div>
                <h2 style={{ fontSize: 21, fontWeight: 800, color: "#143735", lineHeight: 1.1 }}>
                  Dirty dishes
                </h2>
                <p style={{ fontSize: 12.5, fontWeight: 700, color: "#2b7a74", marginTop: 2 }}>
                  {unplacedItems.length > 0
                    ? `${unplacedItems.length} left · pick what to load next`
                    : "All dishes loaded! Ready to wash."}
                </p>
              </div>
              <button
                type="button"
                className="btn-3d btn-white"
                onClick={() => onToggleExpanded(false)}
                aria-label="Close dirty dishes"
                style={{ width: 38, height: 38, borderRadius: "50%", fontSize: 18 }}
              >
                ✕
              </button>
            </div>

            {dirtyGroups.length > 0 ? (
              <div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
                {dirtyGroups.map((g) => {
                  const nextItem = g.dirtyItems[0];
                  const isSelected = Boolean(
                    selectedItem &&
                      selectedItem.archetype === g.archetype &&
                      (selectedItem.variantId ?? null) === (g.variantId ?? null),
                  );
                  return (
                    <button
                      key={g.key}
                      type="button"
                      data-dish-group={g.archetype}
                      onClick={() => {
                        onSelectItem(nextItem.id);
                        onToggleExpanded(false);
                      }}
                      style={{
                        width: "100%",
                        padding: "11px 14px",
                        borderRadius: 18,
                        background: isSelected ? "#fff8e1" : "#f4faf9",
                        border: isSelected ? "2.5px solid #f5b32e" : "2px solid #d5efec",
                        display: "flex",
                        alignItems: "center",
                        gap: 12,
                        textAlign: "left",
                        cursor: "pointer",
                      }}
                    >
                      <div
                        style={{
                          width: 48,
                          height: 48,
                          borderRadius: 14,
                          background: "#ffffff",
                          border: "1.5px solid #dcefeb",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          flexShrink: 0,
                        }}
                      >
                        <DishIcon archetype={g.archetype} variantId={g.variantId} size={40} />
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 15.5, fontWeight: 800, color: "#143735" }}>
                          {g.label}
                        </div>
                        <div style={{ fontSize: 12, fontWeight: 600, color: "#3b7974", marginTop: 1 }}>
                          {g.rackHint}
                        </div>
                      </div>
                      <span
                        style={{
                          padding: "5px 12px",
                          borderRadius: 999,
                          background: isSelected ? "#f5b32e" : "#1e9b91",
                          color: isSelected ? "#492b03" : "#ffffff",
                          fontSize: 14,
                          fontWeight: 800,
                          flexShrink: 0,
                        }}
                      >
                        ×{g.dirtyItems.length}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div
                style={{
                  padding: "14px",
                  borderRadius: 16,
                  background: "#ecfaf4",
                  color: "#1b6b4b",
                  fontSize: 14,
                  fontWeight: 800,
                  textAlign: "center",
                }}
              >
                All dishes loaded — hit Start Wash!
              </div>
            )}

            {placements.length > 0 && (
              <div style={{ borderTop: "1px solid #e4f0ee", paddingTop: 10 }}>
                <div style={{ fontSize: 12, fontWeight: 800, color: "#537875", marginBottom: 6 }}>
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
                          onToggleExpanded(false);
                        }}
                        style={{
                          padding: "5px 10px",
                          borderRadius: 999,
                          background: "#eef6f5",
                          border: "1.5px solid #cde4e1",
                          fontSize: 12,
                          fontWeight: 700,
                          color: "#1b4a46",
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
