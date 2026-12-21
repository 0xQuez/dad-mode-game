import type { ScoreBreakdown } from "../engine";

interface WashModalProps {
  result: ScoreBreakdown;
  levelName: string;
  hasNextLevel: boolean;
  onFixLoad: () => void;
  onNextLevel: () => void;
}

export function WashModal({
  result,
  levelName,
  hasNextLevel,
  onFixLoad,
  onNextLevel,
}: WashModalProps) {
  const jammed = result.sprayWandBlocked;
  const dadApproved = result.rank === "Dad-Approved";

  const bars = [
    { label: "Volume", value: result.components.volume, weight: "35%" },
    { label: "Zone Choice", value: result.components.zone, weight: "30%" },
    { label: "Hollow Nesting", value: result.components.nesting, weight: "25%" },
    { label: "Spray Clearance", value: result.components.clearance, weight: "10%" },
  ];

  const cardCls = ["modal-card", jammed && "is-jammed", !jammed && dadApproved && "is-dad"]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className={cardCls}>
        <div className="modal-header">
          <div className="modal-subtitle">{levelName}</div>
          <h2 className="modal-title">
            {jammed ? "Spray Wand Jammed!" : result.rank}
          </h2>
          {!jammed && result.washPassed && (
            <div className="score-hero">
              <div className="score-stat">
                <span className="stat-val">{result.dadScore}</span>
                <span className="stat-label">Dad Score</span>
              </div>
              <div className="score-divider" />
              <div className="score-stat">
                <span className="stat-val accent">{result.multiplier.toFixed(1)}x</span>
                <span className="stat-label">Multiplier</span>
              </div>
              <div className="score-divider" />
              <div className="score-stat">
                <span className="stat-val">{result.totalScore}</span>
                <span className="stat-label">Points</span>
              </div>
            </div>
          )}
        </div>

        <div className="bars-grid">
          {bars.map((b) => {
            const fillCls = ["bar-fill", b.value === 0 && "is-zero", b.value >= 85 && "is-high"]
              .filter(Boolean)
              .join(" ");
            return (
              <div key={b.label} className="bar-row">
                <div className="bar-label-row">
                  <span>{b.label}</span>
                  <span className="bar-num">
                    {b.value}/100 <small>({b.weight})</small>
                  </span>
                </div>
                <div className="bar-track">
                  <div className={fillCls} style={{ width: Math.max(0, Math.min(100, b.value)) + "%" }} />
                </div>
              </div>
            );
          })}
        </div>

        <div className="why-box">
          <div className="why-title">Why?</div>
          <ul>
            {result.why.map((line, i) => (
              <li key={i}>{line}</li>
            ))}
          </ul>
        </div>

        <div className="modal-actions">
          <button type="button" className="btn-secondary" onClick={onFixLoad}>
            {jammed ? "Fix Load" : dadApproved ? "Keep Tweaking" : "Try for Dad-Approved"}
          </button>
          {result.washPassed && hasNextLevel && (
            <button type="button" className="btn-primary" onClick={onNextLevel}>
              Next Level →
            </button>
          )}
        </div>
      </div>
    </div>
  );
}