import type { OrientationOption } from "../state/orientationOptions.ts";
import type { DishItem } from "../engine/grid/index.ts";
import { useOrientationThumb } from "./OrientationThumbs.tsx";

interface OrientationPanelProps {
  item: DishItem;
  options: readonly OrientationOption[];
  currentOrientationId: string;
  onPick: (orientationId: string) => void;
  onCycle: () => void;
  onClose: () => void;
}

function Chip({
  item,
  option,
  index,
  current,
  onPick,
}: {
  item: DishItem;
  option: OrientationOption;
  index: number;
  current: boolean;
  onPick: (orientationId: string) => void;
}) {
  const thumb = useOrientationThumb(item, option.orientationId);
  const dimmed = option.status !== "ok";
  const name = item.label;
  const stateText = current ? ", current" : "";
  const reasonText = option.reason ? `, ${option.reason}` : "";
  return (
    <button
      type="button"
      className={
        "orient-chip" + (current ? " is-current" : "") + (dimmed ? " is-dimmed" : "")
      }
      data-orient-chip={option.orientationId}
      data-orient-status={option.status}
      data-orient-current={current ? "true" : "false"}
      aria-pressed={current}
      aria-label={`${name}: ${option.label}${stateText}${reasonText}`}
      onClick={() => onPick(option.orientationId)}
    >
      <span className="orient-chip-art" aria-hidden="true">
        {thumb ? <img src={thumb} alt="" draggable={false} /> : <span className="orient-chip-loading" />}
        {option.status === "noRoom" && <span className="orient-chip-badge badge-noroom">✕</span>}
        {option.status === "wrongRack" && (
          <span className="orient-chip-badge badge-rack">{option.reason?.startsWith("Bottom") ? "↓" : "↑"}</span>
        )}
        <span className="orient-chip-key">{index + 1}</span>
      </span>
      <span className="orient-chip-label">{option.shortLabel}</span>
      {dimmed && option.reason && <span className="orient-chip-reason">{option.reason}</span>}
    </button>
  );
}

/**
 * Orientation picker for the selected dish.
 * - Mobile / narrow screens: a strip that slides over the top of the Dirty Dishes table.
 * - Wide screens (≥ 1024px): a vertical side panel to the right of the rack, Tetris "next" style.
 */
export function OrientationPanel({
  item,
  options,
  currentOrientationId,
  onPick,
  onCycle,
  onClose,
}: OrientationPanelProps) {
  const name = item.label;
  const single = options.length <= 1;
  const current = options.find((o) => o.orientationId === currentOrientationId) ?? options[0];
  return (
    <section
      className="orient-panel"
      data-orientation-panel="true"
      data-single={single ? "true" : "false"}
      aria-label={`${name} orientation`}
    >
      <header className="orient-panel-head">
        <span className="orient-panel-title">
          {name}
          <span className="orient-panel-sub">
            {single ? ` · ${current?.label ?? ""}` : " · tap a side to choose"}
          </span>
        </span>
        <button
          type="button"
          className="orient-close"
          aria-label="Put dish back without placing"
          data-orient-close="true"
          onClick={onClose}
        >
          ✕
        </button>
      </header>
      <div className="orient-chip-row" role="group" aria-label="Orientations">
        {options.map((o, i) => (
          <Chip
            key={o.orientationId}
            item={item}
            option={o}
            index={i}
            current={o.orientationId === currentOrientationId}
            onPick={onPick}
          />
        ))}
        {!single && (
          <button
            type="button"
            className="orient-rotate"
            data-orient-rotate="true"
            aria-label={`Rotate ${name} to next orientation (R)`}
            onClick={onCycle}
          >
            <span aria-hidden="true">↻</span>
          </button>
        )}
      </div>
      {!single && <p className="orient-keys-hint">Keys 1–{options.length}, or R to cycle</p>}
    </section>
  );
}
