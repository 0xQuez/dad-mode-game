import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import {
  TUTORIAL_CARDS,
  TUTORIAL_SCREEN_KICKER,
  TUTORIAL_SCREEN_TITLE,
  TUTORIAL_SKIP_LABEL,
  tutorialNextLabel,
  tutorialStepLabel,
} from "./tutorialCards.ts";
import { TutorialStage } from "./TutorialStage.tsx";
import "./tutorial.css";

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() =>
    typeof window !== "undefined" ? window.matchMedia("(prefers-reduced-motion: reduce)").matches : false,
  );
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduced(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);
  return reduced;
}

export default function TutorialOverlay({ onClose }: { onClose: () => void }) {
  const [index, setIndex] = useState(0);
  const reducedMotion = usePrefersReducedMotion();
  const badgeRef = useRef<HTMLDivElement | null>(null);
  const swipeRef = useRef<{ x: number; y: number } | null>(null);
  const card = TUTORIAL_CARDS[index];
  const last = index >= TUTORIAL_CARDS.length - 1;

  const go = useCallback((next: number) => {
    setIndex(Math.max(0, Math.min(TUTORIAL_CARDS.length - 1, next)));
  }, []);

  const handleNext = useCallback(() => {
    if (last) onClose();
    else go(index + 1);
  }, [go, index, last, onClose]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        handleNext();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        go(index - 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, handleNext, index, onClose]);

  const onPointerDown = (e: PointerEvent) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest("button")) return;
    swipeRef.current = { x: e.clientX, y: e.clientY };
  };

  const onPointerUp = (e: PointerEvent) => {
    const start = swipeRef.current;
    swipeRef.current = null;
    if (!start) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy)) return;
    if (dx < 0) go(index + 1);
    else go(index - 1);
  };

  return (
    <div
      className="tutorial-root"
      data-tutorial="open"
      data-tutorial-card={card.id}
      role="dialog"
      aria-modal="true"
      aria-labelledby="tutorial-title"
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
    >
      <div className="tutorial-screen">
        <button type="button" className="tutorial-back" onClick={onClose} aria-label="Close how to play">
          <svg viewBox="0 0 24 24">
            <path d="M15 5 L8 12 L15 19" fill="none" stroke="#1f8f87" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <div className="tutorial-kicker">{TUTORIAL_SCREEN_KICKER}</div>
        <div className="tutorial-title" id="tutorial-title">
          {TUTORIAL_SCREEN_TITLE}
        </div>

        <div className="tutorial-card">
          <div className="tutorial-card-head">
            <span className="tutorial-step">{tutorialStepLabel(card.step)}</span>
            <h2>{card.title}</h2>
          </div>
          <TutorialStage cardId={card.id} active reducedMotion={reducedMotion} badgeRef={badgeRef} />
          <div
            ref={badgeRef}
            className={`tutorial-badge${card.badgeTone === "coral" ? " coral" : ""}`}
            data-tutorial-badge={card.badge}
          >
            <span className="dia" />
            <span>{card.badge}</span>
          </div>
          <p className="tutorial-caption">
            {card.caption.lead}
            <b>{card.caption.emphasis}</b>
            {card.caption.tail}
            {card.caption.detail && (
              <small>
                {card.caption.detail.before}
                <b>{card.caption.detail.emphasisA}</b>
                {card.caption.detail.mid}
                <b>{card.caption.detail.emphasisB}</b>
              </small>
            )}
          </p>
        </div>

        <div className="tutorial-dots" aria-hidden="true">
          {TUTORIAL_CARDS.map((c, i) => (
            <i key={c.id} className={i === index ? "on" : undefined} />
          ))}
        </div>

        <button type="button" className="tutorial-skip" onClick={onClose}>
          {TUTORIAL_SKIP_LABEL}
        </button>
        <button type="button" className="tutorial-next" onClick={handleNext} data-tutorial-next="true">
          {tutorialNextLabel(index)}
          {!last && (
            <svg viewBox="0 0 24 24">
              <path d="M9 5 L16 12 L9 19" fill="none" stroke="#fff" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          )}
        </button>
      </div>
    </div>
  );
}
