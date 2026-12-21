import type { LevelSpec } from "../engine";
import type { LevelProgress } from "../state/storage";

interface LevelDrawerProps {
  levels: LevelSpec[];
  activeIndex: number;
  savedLevels: Record<string, LevelProgress>;
  onSelectLevel: (idx: number) => void;
  onClose: () => void;
}

export function LevelDrawer({
  levels,
  activeIndex,
  savedLevels,
  onSelectLevel,
  onClose,
}: LevelDrawerProps) {
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="modal-card drawer-card" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-header">
          <h2>Dishwasher Loads</h2>
          <button type="button" className="btn-ghost" onClick={onClose}>
            ✕
          </button>
        </div>

        <div className="level-list">
          {levels.map((lv, idx) => {
            const prog = savedLevels[lv.id];
            const isCurrent = idx === activeIndex;
            return (
              <button
                key={lv.id}
                type="button"
                className={"level-row" + (isCurrent ? " current" : "")}
                onClick={() => onSelectLevel(idx)}
              >
                <div className="level-row-top">
                  <span className="level-row-title">
                    {lv.index}. {lv.name}
                  </span>
                  <span className="level-row-count">{lv.items.length} dishes</span>
                </div>
                <p className="level-row-blurb">{lv.teaches}</p>
                <div className="level-row-foot">
                  {prog ? (
                    <span className={"rank-chip" + (prog.bestRank === "Dad-Approved" ? " is-dad" : "")}>
                      {prog.bestRank} · {prog.bestDadScore} · {prog.bestMultiplier.toFixed(1)}x
                    </span>
                  ) : (
                    <span className="rank-chip empty">Not washed yet</span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}