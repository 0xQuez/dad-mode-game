import { useMemo, useState } from "react";
import { GRID_COLS, GRID_ROWS, getFootprint } from "../engine/grid/index.ts";
import type { DishItem, GridPlacement, GridScoreBreakdown, RackId } from "../engine/grid/index.ts";

function StarIcon({ filled, size = 44 }: { filled: boolean; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M12 2.2l3 6.1 6.7 1-4.8 4.7 1.1 6.7L12 17.5l-6 3.2 1.1-6.7L2.3 9.3l6.7-1L12 2.2z"
        fill={filled ? "#ffc93c" : "#e3ecee"}
        stroke="#2a3f44"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function MiniOptimalGrid({
  rack,
  witness,
  itemMap,
}: {
  rack: RackId;
  witness: readonly GridPlacement[];
  itemMap: ReadonlyMap<string, DishItem>;
}) {
  const cellColors = useMemo(() => {
    const map = new Map<string, string>();
    // Silverware basket cells on bottom rack
    if (rack === "bottom") {
      for (let z = 1; z <= 10; z++) {
        map.set(`11,${z}`, "#9ec5fb");
        map.set(`12,${z}`, "#9ec5fb");
      }
    }
    const rackPlacements = witness.filter((p) => p.rack === rack);
    // Draw hosts first, nested guests on top so purple nested bowl is visible
    const sorted = [...rackPlacements].sort((a, b) => (a.hostItemId ? 1 : 0) - (b.hostItemId ? 1 : 0));
    for (const p of sorted) {
      const item = itemMap.get(p.itemId);
      if (!item) continue;
      const fp = getFootprint(item.archetype, p.orientationId);
      const color = p.hostItemId
        ? "#c084fc"
        : item.archetype === "saucepan"
          ? "#8b98a5"
          : item.archetype === "smallPlate" || item.archetype === "dinnerPlate"
            ? "#2b62d9"
            : item.archetype === "utensil"
              ? "#f5b731"
              : "#4fb8b0";
      for (const c of fp.cells) {
        const key = `${p.x + c.dx},${p.z + c.dz}`;
        map.set(key, c.isHandle ? "#4a3b34" : color);
      }
    }
    return map;
  }, [rack, witness, itemMap]);

  const unitCount = useMemo(() => {
    const set = new Set<string>();
    for (const p of witness) {
      if (p.rack !== rack) continue;
      const item = itemMap.get(p.itemId);
      if (!item) continue;
      const fp = getFootprint(item.archetype, p.orientationId);
      for (const c of fp.cells) set.add(`${p.x + c.dx},${p.z + c.dz}`);
    }
    return set.size;
  }, [rack, witness, itemMap]);

  return (
    <div
      style={{
        flex: 1,
        background: "#ffffff",
        borderRadius: 14,
        padding: "8px 8px 10px",
        border: "1px solid #e6e0c8",
      }}
    >
      <div style={{ fontSize: 11, fontWeight: 800, color: "#17343a", marginBottom: 6, textAlign: "center" }}>
        Peek optimal · {rack} ({unitCount} u)
      </div>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: `repeat(${GRID_COLS}, 1fr)`,
          gap: 1.5,
          aspectRatio: `${GRID_COLS} / ${GRID_ROWS}`,
        }}
      >
        {Array.from({ length: GRID_ROWS }).map((_, z) =>
          Array.from({ length: GRID_COLS }).map((__, x) => {
            const bg = cellColors.get(`${x},${z}`) ?? "#eef4f6";
            return (
              <div
                key={`${x}-${z}`}
                style={{
                  background: bg,
                  borderRadius: 2,
                }}
              />
            );
          }),
        )}
      </div>
    </div>
  );
}

function CategoryBar({
  label,
  valueText,
  pct,
  color,
  negative,
}: {
  label: string;
  valueText: string;
  pct: number;
  color: string;
  negative?: boolean;
}) {
  return (
    <div
      style={{
        background: "#f6f5ef",
        borderRadius: 12,
        padding: "7px 12px",
        marginBottom: 6,
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 13.5, fontWeight: 700 }}>
        <span style={{ color: "#1e3a40" }}>{label}</span>
        <span style={{ fontWeight: 800, color: negative ? "#d63b2f" : color }}>{valueText}</span>
      </div>
      <div style={{ height: 5, borderRadius: 999, background: "#e5e7e2", marginTop: 4, overflow: "hidden" }}>
        <div
          style={{
            width: `${Math.max(0, Math.min(100, pct))}%`,
            height: "100%",
            borderRadius: 999,
            background: negative ? "#ef584a" : color,
            transition: "width 400ms ease",
          }}
        />
      </div>
    </div>
  );
}

export function ScoreScreen({
  levelIndex,
  levelName,
  score,
  itemMap,
  onKeepTweaking,
  onPlayAgain,
  onLevelSelect,
}: {
  levelIndex: number;
  levelName: string;
  score: GridScoreBreakdown;
  itemMap: ReadonlyMap<string, DishItem>;
  onKeepTweaking: () => void;
  onPlayAgain: () => void;
  onLevelSelect: () => void;
}) {
  const [proofOpen, setProofOpen] = useState(true);

  const ribbonTitle =
    score.stars === 3
      ? "Dad-Approved!"
      : score.stars === 2
        ? "Nicely Done!"
        : score.stars === 1
          ? "Respectable"
          : "It'll Do";

  const sumFormula = [
    score.basePoints.toLocaleString(),
    score.nestingBonus > 0 ? `+ ${score.nestingBonus}` : null,
    score.setBonus > 0 ? `+ ${score.setBonus}` : null,
    score.creviceBonus > 0 ? `+ ${score.creviceBonus}` : null,
    score.earlyWashPenalty > 0 ? `− ${score.earlyWashPenalty}` : null,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 40,
        background: "rgba(18, 92, 88, 0.72)",
        backdropFilter: "blur(4px)",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        padding: "max(18px, env(safe-area-inset-top)) 14px max(16px, env(safe-area-inset-bottom))",
      }}
    >
      <div
        className="scroll-clean anim-pop"
        style={{
          width: "100%",
          maxWidth: 400,
          flex: 1,
          minHeight: 0,
          paddingTop: 18,
          paddingBottom: 12,
        }}
      >
        <div
          style={{
            position: "relative",
            background: "#fffdf8",
            borderRadius: 28,
            padding: "36px 16px 18px",
            boxShadow: "0 18px 44px rgba(10, 44, 46, 0.36)",
          }}
        >
          {/* Ribbon Header */}
          <div
            style={{
              position: "absolute",
              top: -18,
              left: "50%",
              transform: "translateX(-50%)",
              padding: "7px 28px",
              borderRadius: 16,
              background:
                score.stars >= 2
                  ? "linear-gradient(180deg, #6ad46b 0%, #48b44a 100%)"
                  : "linear-gradient(180deg, #ffcf5c 0%, #f1ab23 100%)",
              color: score.stars >= 2 ? "#ffffff" : "#4a2b05",
              fontSize: 23,
              fontWeight: 800,
              whiteSpace: "nowrap",
              boxShadow:
                score.stars >= 2 ? "0 4px 0 #318733, 0 8px 16px rgba(0,0,0,0.2)" : "0 4px 0 #b8770e",
            }}
          >
            {ribbonTitle}
          </div>

          {/* 3 Stars */}
          <div style={{ display: "flex", justifyContent: "center", alignItems: "flex-end", gap: 8, marginBottom: 6 }}>
            <StarIcon filled={score.stars >= 1} size={42} />
            <div style={{ transform: "translateY(-6px)" }}>
              <StarIcon filled={score.stars >= 2} size={52} />
            </div>
            <StarIcon filled={score.stars >= 3} size={42} />
          </div>

          <div style={{ textAlign: "center", fontSize: 12, fontWeight: 800, color: "#688288", letterSpacing: "0.06em" }}>
            LEVEL {levelIndex} · {levelName.toUpperCase()}
          </div>

          {/* Big Points + Tilted OPTIMAL Stamp */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 10,
              marginTop: 2,
              marginBottom: 8,
            }}
          >
            <span style={{ fontSize: 46, fontWeight: 800, lineHeight: 1, color: "#17343a" }}>
              {score.totalPoints.toLocaleString()}
            </span>
            <span style={{ fontSize: 18, fontWeight: 800, color: "#557177", alignSelf: "flex-end", marginBottom: 5 }}>
              pts
            </span>
            {score.mathematicallyOptimal && (
              <span
                style={{
                  padding: "4px 10px",
                  borderRadius: 10,
                  border: "2.5px solid #d99116",
                  background: "#fff4d1",
                  color: "#8f5900",
                  fontSize: 12,
                  fontWeight: 800,
                  letterSpacing: "0.08em",
                  transform: "rotate(-7deg)",
                }}
              >
                OPTIMAL
              </span>
            )}
          </div>

          {/* Efficiency Ratio Pill */}
          <div
            style={{
              background: "#fdf3cf",
              color: "#6b4706",
              borderRadius: 12,
              padding: "6px 12px",
              textAlign: "center",
              fontSize: 13,
              fontWeight: 800,
              marginBottom: 12,
            }}
          >
            {score.yourUnits}/{score.optimalUnits} units = {score.efficiencyPct.toFixed(1)}% of the proven optimum
          </div>

          {/* Category Bars */}
          <CategoryBar
            label="Space efficiency (base)"
            valueText={score.basePoints.toLocaleString()}
            pct={score.efficiencyPct}
            color="#1f9d95"
          />
          <CategoryBar
            label={score.nestingCount > 0 ? `Nesting · ${score.nestingCount} nested` : "Nesting"}
            valueText={`+${score.nestingBonus}`}
            pct={score.nestingBonus > 0 ? 100 : 0}
            color="#7c4dff"
          />
          <CategoryBar
            label={
              score.matchingSets.length > 0
                ? `Matching sets · ${score.matchingSets[0].itemIds.length}× Match!`
                : "Matching sets"
            }
            valueText={`+${score.setBonus}`}
            pct={score.setBonus > 0 ? 100 : 0}
            color="#2b62d9"
          />
          <CategoryBar
            label={score.creviceBonus > 0 ? "Crevice · Tight Fit" : "Crevice bonus"}
            valueText={`+${score.creviceBonus}`}
            pct={score.creviceBonus > 0 ? 100 : 0}
            color="#e39c14"
          />
          <CategoryBar
            label={`Early-wash penalty · ${score.leftoverCount} left behind`}
            valueText={`−${score.earlyWashPenalty}`}
            pct={score.earlyWashPenalty > 0 ? Math.min(100, (score.leftoverCount / score.totalItems) * 100) : 0}
            color="#6b8085"
            negative={score.earlyWashPenalty > 0}
          />

          {/* Total Pill */}
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              background: "#e4f7f5",
              borderRadius: 12,
              padding: "8px 12px",
              marginTop: 8,
              marginBottom: 12,
              fontSize: 14,
              fontWeight: 800,
              color: "#116661",
            }}
          >
            <span>Total · {sumFormula}</span>
            <span style={{ fontSize: 16 }}>{score.totalPoints.toLocaleString()}</span>
          </div>

          {/* Collapsible Optimal Proof Card */}
          <div
            style={{
              background: "#fff9e6",
              border: "1.5px solid #f0dfad",
              borderRadius: 18,
              overflow: "hidden",
            }}
          >
            <button
              type="button"
              onClick={() => setProofOpen((o) => !o)}
              style={{
                width: "100%",
                padding: "10px 14px",
                background: "#fcefc4",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                fontSize: 15,
                fontWeight: 800,
                color: "#573906",
              }}
            >
              <span>Optimal Proof</span>
              <span>{proofOpen ? "▴" : "▾"}</span>
            </button>

            {proofOpen && (
              <div style={{ padding: "12px 14px 14px", fontSize: 12.5, lineHeight: 1.4, color: "#3b4f54" }}>
                <div style={{ fontSize: 14, fontWeight: 800, color: "#156d67", marginBottom: 6 }}>
                  Your load {score.yourUnits} units · Proven minimum {score.optimalUnits} units (
                  {score.optimalUnits - 1} is impossible)
                </div>

                {score.proof.breakdownLines.map((line, i) => (
                  <div key={`bd-${i}`} style={{ fontWeight: 600, marginBottom: 3 }}>
                    {line}
                  </div>
                ))}

                <div style={{ marginTop: 6, fontWeight: 700, color: "#5c4a1e" }}>
                  {score.proof.certificate}
                </div>

                {score.proof.deltaTips.length > 0 && (
                  <div
                    style={{
                      marginTop: 8,
                      padding: "8px 10px",
                      borderRadius: 10,
                      background: "#ffffff",
                      border: "1px solid #eadba8",
                    }}
                  >
                    <div style={{ fontWeight: 800, color: "#9a5d00", marginBottom: 3 }}>
                      Where you lost units:
                    </div>
                    {score.proof.deltaTips.map((tip, i) => (
                      <div key={`tip-${i}`} style={{ fontWeight: 600 }}>
                        • {tip}
                      </div>
                    ))}
                  </div>
                )}

                {/* Peek Optimal Mini 2D Grid Diagrams */}
                <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
                  <MiniOptimalGrid rack="bottom" witness={score.proof.witness} itemMap={itemMap} />
                  <MiniOptimalGrid rack="top" witness={score.proof.witness} itemMap={itemMap} />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Action Buttons */}
      <div
        style={{
          width: "100%",
          maxWidth: 400,
          display: "flex",
          gap: 10,
          paddingTop: 6,
        }}
      >
        <button
          type="button"
          className="btn-3d btn-white"
          onClick={onKeepTweaking}
          style={{ flex: 1, padding: "13px 14px", fontSize: 16 }}
        >
          Keep Tweaking
        </button>
        <button
          type="button"
          className="btn-3d btn-coral"
          onClick={score.complete ? onLevelSelect : onPlayAgain}
          style={{ flex: 1, padding: "13px 14px", fontSize: 16 }}
        >
          {score.complete ? "Levels →" : "Play Again"}
        </button>
      </div>
    </div>
  );
}
