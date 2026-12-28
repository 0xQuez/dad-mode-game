import { useEffect, useRef, useState } from "react";
import {
  flashFinished,
  flashOpacity,
  flashReachedPeak,
} from "../scene/startKitchen/flashTimeline.ts";

export function StartFlash({
  active,
  onPeak,
  onDone,
}: {
  active: boolean;
  onPeak: () => void;
  onDone: () => void;
}) {
  const [opacity, setOpacity] = useState(0);
  const peakFired = useRef(false);
  const doneFired = useRef(false);
  const onPeakRef = useRef(onPeak);
  const onDoneRef = useRef(onDone);

  useEffect(() => {
    onPeakRef.current = onPeak;
    onDoneRef.current = onDone;
  }, [onPeak, onDone]);

  useEffect(() => {
    if (!active) {
      peakFired.current = false;
      doneFired.current = false;
      return;
    }
    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const elapsed = now - start;
      setOpacity(flashOpacity(elapsed));
      if (!peakFired.current && flashReachedPeak(elapsed)) {
        peakFired.current = true;
        onPeakRef.current();
      }
      if (!doneFired.current && flashFinished(elapsed)) {
        doneFired.current = true;
        onDoneRef.current();
        return;
      }
      raf = window.requestAnimationFrame(tick);
    };
    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [active]);

  if (!active && opacity <= 0) return null;

  return (
    <div
      data-start-flash="true"
      data-flash-opacity={opacity.toFixed(3)}
      aria-hidden="true"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 50,
        background: "#ffffff",
        opacity,
        pointerEvents: opacity > 0.05 ? "auto" : "none",
      }}
    />
  );
}
