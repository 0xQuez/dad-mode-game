import type { ItemSpec } from "../engine";
import type { ActiveSelection, PlacedVisual } from "../state/useGameState";
import { ARCHETYPE_ICON, ARCHETYPE_SHORT_LABEL } from "../state/orientations";

interface ItemTrayProps {
  items: ItemSpec[];
  placedMap: Map<string, PlacedVisual>;
  selection: ActiveSelection | null;
  onSelectItem: (itemId: string) => void;
}

export function ItemTray({ items, placedMap, selection, onSelectItem }: ItemTrayProps) {
  const placedCount = placedMap.size;
  return (
    <div className="item-tray-wrap">
      <div className="tray-meta">
        <span>Dishes</span>
        <span className="tray-count">
          {placedCount}/{items.length} loaded
        </span>
      </div>
      <div className="item-tray" role="list">
        {items.map((item) => {
          const placed = placedMap.get(item.id);
          const isSelected = selection?.itemId === item.id;
          const blocked = Boolean(placed?.result.sprayWandBlocked);
          const nested = Boolean(placed?.result.nestedIn || (placed?.result.hosts.length ?? 0) > 0);
          const cls = ["tray-item", isSelected && "selected", placed && "placed", blocked && "blocked"]
            .filter(Boolean)
            .join(" ");
          return (
            <button
              key={item.id}
              type="button"
              role="listitem"
              className={cls}
              onClick={() => onSelectItem(item.id)}
            >
              <span className="tray-icon" aria-hidden="true">
                {ARCHETYPE_ICON[item.archetype]}
              </span>
              <span className="tray-label">{ARCHETYPE_SHORT_LABEL[item.archetype]}</span>
              <span className="tray-badge">
                {blocked ? "⚠" : nested ? "★" : placed ? "✓" : ""}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}