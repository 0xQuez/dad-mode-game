import { useMemo, useRef, useState } from "react";
import { isSmallDish, type ItemArchetype, type ItemSpec, type RackId } from "../engine";
import { suggestedRack } from "../state/orientations";
import type { ActiveSelection, PlacedVisual } from "../state/useGameState";
import type { ScreenPick } from "../scene/RackPicker";
import { ARCHETYPE_SHORT_LABEL } from "../state/orientations";
import { DishThumb } from "./DishThumb";

interface DirtyDishesPanelProps {
  items: ItemSpec[];
  placedMap: Map<string, PlacedVisual>;
  selection: ActiveSelection | null;
  activeRack: RackId;
  disabled: boolean;
  pickAtScreen: (clientX: number, clientY: number) => ReturnType<ScreenPick>;
  onPickItem: (itemId: string) => void;
  onHoverAt: (rack: "bottom" | "top", x: number, z: number, itemId: string) => void;
  onCancel: () => void;
}

type DragState = { rack: RackId; visited: boolean };

/**
 * Which rack a panel drag targets. The two racks overlap on screen in most camera
 * views, so whenever the pointer is over the dish's preferred rack (its suggested
 * rack, or the rack it was already hovering on), that rack wins. When the pointer
 * is over only the other rack, it targets that rack. When the pointer is over
 * neither rack floor, returns null so releasing outside cancels cleanly.
 */
function resolveDragHit(
  d: DragState,
  proj: ReturnType<ScreenPick>,
): { rack: RackId; x: number; z: number } | null {
  if (!proj) return null;
  const other: RackId = d.rack === "bottom" ? "top" : "bottom";
  const target = proj[d.rack];
  const alt = proj[other];
  if (target?.inside) {
    d.visited = true;
    return { rack: d.rack, x: target.x, z: target.z };
  }
  if (alt?.inside && d.visited) {
    return { rack: other, x: alt.x, z: alt.z };
  }
  return null;
}

interface Group {
  archetype: ItemArchetype;
  remaining: ItemSpec[];
  total: number;
}

/** Tetris-style "Dirty Dishes" panel: rendered thumbnails of every dish still to load, grouped with a ×N badge. */
export function DirtyDishesPanel({
  items,
  placedMap,
  selection,
  activeRack,
  disabled,
  pickAtScreen,
  onPickItem,
  onHoverAt,
  onCancel,
}: DirtyDishesPanelProps) {
  const groups = useMemo<Group[]>(() => {
    const order: ItemArchetype[] = [];
    const byType = new Map<ItemArchetype, ItemSpec[]>();
    for (const it of items) {
      if (!byType.has(it.archetype)) {
        byType.set(it.archetype, []);
        order.push(it.archetype);
      }
      byType.get(it.archetype)!.push(it);
    }
    return order.map((archetype) => {
      const all = byType.get(archetype)!;
      return { archetype, total: all.length, remaining: all.filter((it) => !placedMap.has(it.id)) };
    });
  }, [items, placedMap]);

  const remainingTotal = items.length - placedMap.size;
  const dragRef = useRef<{
    itemId: string;
    startX: number;
    startY: number;
    moved: boolean;
    overScene: boolean;
    /** Rack the dragged dish prefers when both racks overlap on screen. */
    rack: RackId;
    visited: boolean;
  } | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragPos, setDragPos] = useState<{ x: number; y: number } | null>(null);

  const onPointerDown = (e: React.PointerEvent, g: Group) => {
    if (disabled || g.remaining.length === 0) return;
    // Prefer an item of this type that is not already the active ghost.
    const item = g.remaining.find((it) => it.id !== selection?.itemId) ?? g.remaining[0];
    // Continue on the rack this dish is already hovering on; otherwise start on its suggested rack.
    const arch = items.find((i) => i.id === item.id)!.archetype;
    const rack: RackId =
      selection && selection.itemId === item.id
        ? selection.rack
        : arch === "bowl" && isSmallDish(arch)
          ? activeRack
          : suggestedRack(arch);
    dragRef.current = { itemId: item.id, startX: e.clientX, startY: e.clientY, moved: false, overScene: false, rack, visited: false };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const d = dragRef.current;
    if (!d) return;
    if (!d.moved && Math.hypot(e.clientX - d.startX, e.clientY - d.startY) < 6) return;
    if (!d.moved) {
      d.moved = true;
      setDraggingId(d.itemId);
    }
    setDragPos({ x: e.clientX, y: e.clientY });
    const hit = resolveDragHit(d, pickAtScreen(e.clientX, e.clientY));
    if (hit) {
      d.overScene = true;
      onHoverAt(hit.rack, hit.x, hit.z, d.itemId);
    }
  };

  const onPointerUp = (e: React.PointerEvent, g: Group) => {
    const d = dragRef.current;
    dragRef.current = null;
    setDraggingId(null);
    setDragPos(null);
    if (!d) return;
    if (!d.moved) {
      // Tap / click: pick the dish; it appears as the sticky ghost, ready to position and Place.
      const item = g.remaining[0];
      if (item) onPickItem(item.id);
      return;
    }
    const hit = resolveDragHit(d, pickAtScreen(e.clientX, e.clientY));
    if (hit) {
      d.overScene = true;
      onHoverAt(hit.rack, hit.x, hit.z, d.itemId);
    } else {
      onCancel();
    }
    // Dragged over the dishwasher and released: the ghost stays where it is; Place commits it.
  };

  const dragArchetype = draggingId ? items.find((i) => i.id === draggingId)?.archetype : null;

  return (
    <aside className="dirty-panel" aria-label="Dirty dishes">
      <div className="dirty-head">
        <span>Dirty Dishes</span>
        <span className="dirty-count">{remainingTotal} left</span>
      </div>
      <div className="dirty-list">
        {groups.map((g) => {
          const done = g.remaining.length === 0;
          const active = Boolean(selection && g.remaining.some((it) => it.id === selection.itemId));
          return (
            <button
              key={g.archetype}
              type="button"
              className={["dirty-item", done && "is-done", active && "is-active"].filter(Boolean).join(" ")}
              disabled={done || disabled}
              onPointerDown={(e) => onPointerDown(e, g)}
              onPointerMove={onPointerMove}
              onPointerUp={(e) => onPointerUp(e, g)}
              onPointerCancel={() => {
                dragRef.current = null;
                setDraggingId(null);
                setDragPos(null);
              }}
              aria-label={ARCHETYPE_SHORT_LABEL[g.archetype] + ", " + g.remaining.length + " left"}
              data-archetype={g.archetype}
            >
              {g.remaining.length >= 2 && <span className="dirty-badge">×{g.remaining.length}</span>}
              <DishThumb archetype={g.archetype} />
              <span className="dirty-label">{done ? "✓ " : ""}{ARCHETYPE_SHORT_LABEL[g.archetype]}</span>
            </button>
          );
        })}
        {remainingTotal === 0 && <div className="dirty-empty">All loaded</div>}
      </div>
      <div className="dirty-tip">Drag a dish into the dishwasher, or tap to pick it.</div>
      {dragPos && dragArchetype && (
        <div className="dirty-drag-ghost" style={{ left: dragPos.x, top: dragPos.y }}>
          <DishThumb archetype={dragArchetype} size={56} />
        </div>
      )}
    </aside>
  );
}
