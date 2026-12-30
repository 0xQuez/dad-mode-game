import { useEffect, useRef, type CSSProperties, type RefObject } from "react";
import type { TutorialCardId } from "./tutorialCards.ts";
import { renderTutorialCard, TUTORIAL_LOOP_MS, TUTORIAL_REWARD_MS } from "./tutorialMotion.ts";

const ASSET = "/tutorial";

function Layer({
  className,
  src,
  style,
}: {
  className: string;
  src: string;
  style?: CSSProperties;
}) {
  return (
    <div className={`layer ${className}`} style={style}>
      <img src={src} alt="" draggable={false} />
    </div>
  );
}

function Shadow({ className, style }: { className: string; style: CSSProperties }) {
  return <div className={className} style={style} />;
}

function PackStage() {
  return (
    <>
      <div className="gglow packglow" />
      <Shadow className="cs cs-pk1" style={{ left: 32, top: 78, width: 52, height: 8 }} />
      <Layer className="pk1 pk" src={`${ASSET}/bowl-top.svg`} style={{ left: 26, top: 18, width: 64, height: 64, zIndex: 3 }} />
      <Shadow className="cs cs-pk2" style={{ left: 30, top: 148, width: 52, height: 8 }} />
      <Layer className="pk2 pk" src={`${ASSET}/mug-top.svg`} style={{ left: 24, top: 92, width: 74, height: 60, zIndex: 3 }} />
      <Shadow className="cs cs-pk3" style={{ left: 118, top: 58, width: 122, height: 7 }} />
      <Layer className="pk3 pk" src={`${ASSET}/plate-edge-overhead.svg`} style={{ left: 104, top: 30, width: 150, height: 32, zIndex: 3 }} />
      <Shadow className="cs cs-pk4" style={{ left: 118, top: 94, width: 122, height: 7 }} />
      <Layer className="pk4 pk" src={`${ASSET}/plate-edge-overhead.svg`} style={{ left: 104, top: 66, width: 150, height: 32, zIndex: 4 }} />
      <Shadow className="cs cs-pk5" style={{ left: 118, top: 130, width: 122, height: 7 }} />
      <Layer className="pk5 pk" src={`${ASSET}/plate-edge-overhead.svg`} style={{ left: 104, top: 102, width: 150, height: 32, zIndex: 5 }} />
      <Layer className="pk6 pk" src={`${ASSET}/spatula-horizontal.svg`} style={{ left: 112, top: 146, width: 135, height: 36, zIndex: 5 }} />
      <Shadow className="cs cs-pk7" style={{ left: 246, top: 116, width: 50, height: 8 }} />
      <Layer className="pk7 pk" src={`${ASSET}/mug-top.svg`} style={{ left: 240, top: 62, width: 72, height: 58, zIndex: 3 }} />
    </>
  );
}

function MatchingStage() {
  return (
    <>
      <div className="groupglow" />
      {[66, 106, 146].map((center, i) => (
        <div key={center}>
          <Shadow className={`contact sh-p${i + 1}`} style={{ top: center + 21.5 }} />
          <Layer
            className={`plate p${i + 1}`}
            src={`${ASSET}/plate-edge-overhead.svg`}
            style={{ left: 45, top: center - 24.15, width: 230, height: 48.3 }}
          />
        </div>
      ))}
    </>
  );
}

function NestingStage() {
  return (
    <>
      <div className="gglow nestglow" />
      <Shadow className="cs cs-bowl" style={{ left: 112, top: 124, width: 56, height: 9 }} />
      <Layer className="tbowl" src={`${ASSET}/bowl-top.svg`} />
      <Shadow className="cs cs-pan" style={{ left: 96, top: 146, width: 96, height: 12 }} />
      <Layer className="tpan" src={`${ASSET}/saucepan-top-right.svg`} />
    </>
  );
}

function CrevicesStage() {
  return (
    <>
      <div className="laneglow" />
      <Layer className="spatula" src={`${ASSET}/spatula-vertical.svg`} />
      <Layer className="eplate" src={`${ASSET}/plate-edge-overhead.svg`} />
    </>
  );
}

function TuckStage() {
  return (
    <>
      <div className="gglow tuckglow" />
      <Layer className="tspat" src={`${ASSET}/spatula-vertical.svg`} />
      <Shadow className="cs cs-mug" style={{ left: 112, top: 150, width: 76, height: 10 }} />
      <Layer className="mug" src={`${ASSET}/mug-top.svg`} />
    </>
  );
}

function LeftoversStage() {
  return (
    <>
      <div className="tray" />
      <div className="traylab">Dirty dishes</div>
      <Shadow className="cs cs-lo" style={{ left: 40, top: 86, width: 144, height: 8 }} />
      <Layer className="lp1 lo" src={`${ASSET}/plate-edge-overhead.svg`} style={{ left: 22, top: 52, width: 180, height: 38 }} />
      <Shadow className="cs cs-lo" style={{ left: 40, top: 130, width: 144, height: 8 }} />
      <Layer className="lp2 lo" src={`${ASSET}/plate-edge-overhead.svg`} style={{ left: 22, top: 96, width: 180, height: 38 }} />
      <Shadow className="cs cs-lo" style={{ left: 124, top: 186, width: 50, height: 8 }} />
      <Layer className="lb lo" src={`${ASSET}/bowl-top.svg`} style={{ left: 120, top: 132, width: 58, height: 58 }} />
      <Shadow className="cs cs-lo" style={{ left: 36, top: 192, width: 52, height: 8 }} />
      <Layer className="lm lo" src={`${ASSET}/mug-top.svg`} style={{ left: 30, top: 136, width: 74, height: 60 }} />
      <Shadow className="cs cs-lo" style={{ left: 246, top: 104, width: 56, height: 9 }} />
      <Layer className="leftover lo" src={`${ASSET}/bowl-top.svg`} style={{ left: 245, top: 52, width: 58, height: 58 }} />
      <div className="leftoverflash" style={{ left: 233, top: 40, width: 82, height: 82 }} />
      <div className="washbtn">Wash</div>
    </>
  );
}

function StageArt({ cardId }: { cardId: TutorialCardId }) {
  switch (cardId) {
    case "pack":
      return <PackStage />;
    case "matching":
      return <MatchingStage />;
    case "nesting":
      return <NestingStage />;
    case "crevices":
      return <CrevicesStage />;
    case "tuck":
      return <TuckStage />;
    case "leftovers":
      return <LeftoversStage />;
  }
}

export function TutorialStage({
  cardId,
  active,
  reducedMotion,
  badgeRef,
}: {
  cardId: TutorialCardId;
  active: boolean;
  reducedMotion: boolean;
  badgeRef: RefObject<HTMLDivElement | null>;
}) {
  const stageRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const stage = stageRef.current;
    const badge = badgeRef.current;
    if (!stage || !badge || !active) return;

    const paint = (t: number) => renderTutorialCard(cardId, stage, badge, t);

    if (reducedMotion) {
      paint(TUTORIAL_REWARD_MS);
      return;
    }

    let raf = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      paint((now - t0) % TUTORIAL_LOOP_MS);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [active, badgeRef, cardId, reducedMotion]);

  return (
    <div className="tutorial-stage" ref={stageRef} data-tutorial-stage={cardId}>
      <img className="rack" src={`${ASSET}/rack-front-overhead.svg`} alt="" draggable={false} />
      <StageArt cardId={cardId} />
    </div>
  );
}
