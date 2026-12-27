import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { OrientationOption } from "../state/orientationOptions.ts";
import type { DishItem } from "../engine/grid/index.ts";
import { useOrientationThumb } from "./OrientationThumbs.tsx";
import {
  closestSlotFor,
  edgeFactor,
  middleSlot,
  nearestSlot,
  recenterSlot,
  repeatCount,
  wrapIndex,
} from "./orientationWheel.ts";

interface OrientationPanelProps {
  item: DishItem;
  options: readonly OrientationOption[];
  currentOrientationId: string;
  /** Make an orientation active. `quiet` skips the click sound and haptic (used while the wheel is moving). */
  onPick: (orientationId: string, opts?: { quiet?: boolean }) => void;
  /** Light tick when the wheel settles on an item. */
  onSnap?: () => void;
  onClose: () => void;
  /** "Set": place the dish at its current spot in the centered orientation and close the panel. */
  onSet: () => void;
  /** False when the centered orientation doesn't fit where the dish sits: Set is shown disabled. */
  canSet: boolean;
}

function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function WheelItem({
  item,
  option,
  slot,
  logicalIndex,
  centered,
  onTap,
  itemRef,
}: {
  item: DishItem;
  option: OrientationOption;
  slot: number;
  logicalIndex: number;
  centered: boolean;
  onTap: (slot: number) => void;
  itemRef: (el: HTMLButtonElement | null) => void;
}) {
  const thumb = useOrientationThumb(item, option.orientationId);
  const dimmed = option.status !== "ok";
  const reasonText = centered && option.reason ? `, ${option.reason}` : "";
  return (
    <button
      ref={itemRef}
      type="button"
      role="option"
      aria-selected={centered}
      tabIndex={-1}
      className={
        "orient-wheel-item" + (centered ? " is-center" : "") + (dimmed ? " is-dimmed" : "")
      }
      data-orient-chip={option.orientationId}
      data-orient-slot={slot}
      data-orient-index={logicalIndex}
      data-orient-status={option.status}
      data-orient-current={centered ? "true" : "false"}
      aria-label={`${item.label}: ${option.label}${centered ? ", current" : ""}${reasonText}`}
      onClick={() => onTap(slot)}
    >
      <span className="orient-wheel-art" aria-hidden="true">
        {thumb ? <img src={thumb} alt="" draggable={false} /> : <span className="orient-chip-loading" />}
        {option.status === "noRoom" && <span className="orient-chip-badge badge-noroom">✕</span>}
        {option.status === "wrongRack" && (
          <span className="orient-chip-badge badge-rack">{option.reason?.startsWith("Bottom") ? "↓" : "↑"}</span>
        )}
        <span className="orient-chip-key">{logicalIndex + 1}</span>
      </span>
    </button>
  );
}

/**
 * Orientation picker for the selected dish: a horizontal, looping scroll wheel.
 * Whatever sits in the middle is the active orientation. Swipe, drag, trackpad,
 * mouse wheel, tapping a side item, or the arrow keys / R move it.
 * Mobile: floats over the Dirty Dishes table, covering it. Desktop (≥ 1024px): side panel.
 * The "Set" button applies the centered orientation at the dish's current spot.
 */
export function OrientationPanel({
  item,
  options,
  currentOrientationId,
  onPick,
  onSnap,
  onClose,
  onSet,
  canSet,
}: OrientationPanelProps) {
  const n = options.length;
  const single = n <= 1;
  const copies = repeatCount(n);
  const total = n * copies;
  const currentLogical = Math.max(0, options.findIndex((o) => o.orientationId === currentOrientationId));

  const wheelRef = useRef<HTMLDivElement | null>(null);
  const itemEls = useRef<(HTMLButtonElement | null)[]>([]);
  /** Slot the wheel is on (or heading to). */
  const slotRef = useRef(middleSlot(currentLogical, n, copies));
  const [centerSlot, setCenterSlot] = useState(() => middleSlot(currentLogical, n, copies));
  /** A finger or mouse button is down on the wheel: never settle (and snap back) mid-gesture. */
  const pointerDown = useRef(false);
  const lastSettled = useRef<number | null>(null);
  const scheduleSettleRef = useRef<() => void>(() => {});
  const programmatic = useRef(false);
  const drag = useRef<{ id: number; startX: number; startScroll: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);
  const lastEmitted = useRef(currentOrientationId);
  const onPickRef = useRef(onPick);
  const onSnapRef = useRef(onSnap);
  useEffect(() => {
    onPickRef.current = onPick;
    onSnapRef.current = onSnap;
  });

  const centers = useCallback((): number[] => {
    return itemEls.current.slice(0, total).map((el) => (el ? el.offsetLeft + el.offsetWidth / 2 : 0));
  }, [total]);

  const pitch = useCallback((): number => {
    const c = centers();
    return c.length > 1 ? Math.abs(c[1] - c[0]) : 72;
  }, [centers]);

  const scrollForSlot = useCallback(
    (slot: number): number => {
      const wheel = wheelRef.current;
      const c = centers();
      if (!wheel || !c.length) return 0;
      return c[Math.max(0, Math.min(c.length - 1, slot))] - wheel.clientWidth / 2;
    },
    [centers],
  );

  /** Update scale/opacity of each item from its distance to the center. */
  const paint = useCallback(() => {
    const wheel = wheelRef.current;
    if (!wheel) return;
    const center = wheel.scrollLeft + wheel.clientWidth / 2;
    const p = pitch();
    const c = centers();
    for (let i = 0; i < total; i++) {
      const el = itemEls.current[i];
      if (!el) continue;
      const f = single ? 1 : edgeFactor(c[i] - center, p);
      el.style.setProperty("--f", f.toFixed(3));
    }
  }, [centers, pitch, single, total]);

  const slotAtCenter = useCallback((): number => {
    const wheel = wheelRef.current;
    if (!wheel) return slotRef.current;
    return nearestSlot(wheel.scrollLeft + wheel.clientWidth / 2, centers());
  }, [centers]);

  /** Jump scrollLeft instantly without animating or snapping. */
  const jumpTo = useCallback((left: number) => {
    const wheel = wheelRef.current;
    if (!wheel) return;
    const prevSnap = wheel.style.scrollSnapType;
    const prevBehavior = wheel.style.scrollBehavior;
    wheel.style.scrollSnapType = "none";
    wheel.style.scrollBehavior = "auto";
    wheel.scrollLeft = left;
    wheel.style.scrollSnapType = prevSnap;
    wheel.style.scrollBehavior = prevBehavior;
  }, []);

  const emit = useCallback(
    (slot: number) => {
      const logical = wrapIndex(slot, n);
      const id = options[logical]?.orientationId;
      if (!id || id === lastEmitted.current) return;
      lastEmitted.current = id;
      onPickRef.current(id, { quiet: true });
    },
    [n, options],
  );

  const scrollToSlot = useCallback(
    (slot: number, smooth: boolean) => {
      const wheel = wheelRef.current;
      if (!wheel) return;
      slotRef.current = slot;
      programmatic.current = true;
      wheel.scrollTo({ left: scrollForSlot(slot), behavior: smooth && !prefersReducedMotion() ? "smooth" : "auto" });
    },
    [scrollForSlot],
  );

  // Lay out spacers so the first and last items can sit in the center, then place the start item.
  useLayoutEffect(() => {
    const wheel = wheelRef.current;
    if (!wheel) return;
    const layout = () => {
      const first = itemEls.current[0];
      const w = first ? first.offsetWidth : 72;
      const pad = Math.max(0, (wheel.clientWidth - w) / 2);
      wheel.style.setProperty("--pad", `${pad}px`);
      jumpTo(scrollForSlot(slotRef.current));
      paint();
    };
    layout();
    // Only re-center on a real size change. The observer also fires once on observe();
    // re-running layout on every callback identity change would yank an in-progress swipe back.
    let lastW = wheel.clientWidth;
    const ro = new ResizeObserver(() => {
      if (wheel.clientWidth === lastW) return;
      lastW = wheel.clientWidth;
      layout();
    });
    ro.observe(wheel);
    return () => ro.disconnect();
    // Re-run when the dish changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item.id, n]);

  // External change (number keys, R, arrows handled below): follow it.
  useEffect(() => {
    if (currentOrientationId === lastEmitted.current) return;
    lastEmitted.current = currentOrientationId;
    if (single) return;
    const target = closestSlotFor(slotRef.current, currentLogical, n, copies);
    scrollToSlot(target, true);
  }, [currentOrientationId, currentLogical, n, copies, single, scrollToSlot]);

  const settle = useCallback(() => {
    const wheel = wheelRef.current;
    if (!wheel || single) return;
    if (pointerDown.current || drag.current?.moved) return;
    programmatic.current = false;
    let slot = slotAtCenter();
    // Make sure it is exactly snapped (covers browsers without snap on programmatic scrolls).
    const want = scrollForSlot(slot);
    if (Math.abs(wheel.scrollLeft - want) > 1) jumpTo(want);
    const recentered = recenterSlot(slot, n, copies);
    if (recentered !== slot) {
      const shift = scrollForSlot(recentered) - scrollForSlot(slot);
      jumpTo(wheel.scrollLeft + shift);
      slot = recentered;
    }
    const changed = lastSettled.current !== null && wrapIndex(lastSettled.current, n) !== wrapIndex(slot, n);
    lastSettled.current = slot;
    slotRef.current = slot;
    setCenterSlot(slot);
    emit(slot);
    paint();
    if (changed) onSnapRef.current?.();
  }, [single, slotAtCenter, scrollForSlot, jumpTo, n, copies, emit, paint]);
  const settleRef = useRef(settle);
  useEffect(() => {
    settleRef.current = settle;
  }, [settle]);

  /**
   * Rest detection by polling scrollLeft on animation frames.
   *
   * iOS Safari keeps scrolling (momentum + snap animation) well after touchend, and its
   * scroll / scrollend events can arrive late, be coalesced, or be skipped around a
   * programmatic scrollLeft write (our loop recenter). So nothing here depends on a
   * particular event: while the wheel is awake, every frame reads the scroll position,
   * follows the physically centered item (gold ring, label, dots, ghost), and once the
   * position has stopped changing for IDLE_MS with no finger/button down, it settles and
   * commits whatever is centered, regardless of direction or loop crossing.
   */
  const rafId = useRef<number | null>(null);
  const lastLeft = useRef<number>(Number.NaN);
  const lastMoveAt = useRef(0);
  const wakeRef = useRef<() => void>(() => {});
  const visualSlot = useRef<number | null>(null);

  const followCenter = useCallback(() => {
    const slot = slotAtCenter();
    if (visualSlot.current !== slot) {
      visualSlot.current = slot;
      setCenterSlot(slot);
    }
    // Live: the item nearest the middle is active right away.
    if (!drag.current) emit(slot);
    paint();
    return slot;
  }, [slotAtCenter, emit, paint]);

  useEffect(() => {
    const wheel = wheelRef.current;
    if (!wheel || single) return;
    let stopped = false;
    const IDLE_MS = 120;
    let settledAtRest = false;
    const frame = () => {
      rafId.current = null;
      if (stopped) return;
      const now = performance.now();
      const left = wheel.scrollLeft;
      if (!(Math.abs(left - lastLeft.current) < 0.5)) {
        lastLeft.current = left;
        lastMoveAt.current = now;
        settledAtRest = false;
      }
      followCenter();
      const held = pointerDown.current || Boolean(drag.current?.moved);
      if (held) settledAtRest = false;
      if (!held && !settledAtRest && now - lastMoveAt.current >= IDLE_MS) {
        settledAtRest = true;
        settleRef.current();
        // settle may snap/recenter (changing scrollLeft); record that so we don't loop.
        lastLeft.current = wheel.scrollLeft;
      }
      // Keep watching briefly after resting in case the browser is still animating a snap.
      if (settledAtRest && performance.now() - lastMoveAt.current > 1500) return;
      rafId.current = requestAnimationFrame(frame);
    };
    const wake = () => {
      lastMoveAt.current = performance.now();
      settledAtRest = false;
      if (rafId.current === null && !stopped) rafId.current = requestAnimationFrame(frame);
    };
    wakeRef.current = wake;
    const onScrollNative = () => wake();
    const onScrollEnd = () => wake();
    const onTouchStart = () => {
      pointerDown.current = true;
      wake();
    };
    const onTouchEnd = (e: TouchEvent) => {
      if (e.touches.length > 0) return;
      pointerDown.current = false;
      wake();
    };
    wheel.addEventListener("scroll", onScrollNative, { passive: true });
    wheel.addEventListener("scrollend", onScrollEnd);
    wheel.addEventListener("touchstart", onTouchStart, { passive: true });
    wheel.addEventListener("touchend", onTouchEnd, { passive: true });
    wheel.addEventListener("touchcancel", onTouchEnd, { passive: true });
    // Safety net: if the finger lifts outside the wheel, still release.
    const onWinTouchEnd = (e: TouchEvent) => {
      if (e.touches.length > 0) return;
      if (pointerDown.current && !drag.current) {
        pointerDown.current = false;
        wake();
      }
    };
    window.addEventListener("touchend", onWinTouchEnd, { passive: true });
    window.addEventListener("touchcancel", onWinTouchEnd, { passive: true });
    const onWheel = (e: WheelEvent) => {
      const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (d === 0) return;
      e.preventDefault();
      wheel.scrollLeft += d;
      wake();
    };
    wheel.addEventListener("wheel", onWheel, { passive: false });
    wake();
    return () => {
      stopped = true;
      if (rafId.current !== null) cancelAnimationFrame(rafId.current);
      rafId.current = null;
      wheel.removeEventListener("scroll", onScrollNative);
      wheel.removeEventListener("scrollend", onScrollEnd);
      wheel.removeEventListener("touchstart", onTouchStart);
      wheel.removeEventListener("touchend", onTouchEnd);
      wheel.removeEventListener("touchcancel", onTouchEnd);
      window.removeEventListener("touchend", onWinTouchEnd);
      window.removeEventListener("touchcancel", onWinTouchEnd);
      wheel.removeEventListener("wheel", onWheel);
    };
  }, [single, followCenter, item.id, n]);

  const scheduleSettle = useCallback(() => {
    wakeRef.current();
  }, []);
  useEffect(() => {
    scheduleSettleRef.current = scheduleSettle;
  }, [scheduleSettle]);

  // Mouse drag (touch uses native scrolling).
  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    pointerDown.current = true;
    if (single || e.pointerType !== "mouse" || e.button !== 0) return;
    const wheel = wheelRef.current!;
    drag.current = { id: e.pointerId, startX: e.clientX, startScroll: wheel.scrollLeft, moved: false };
  };
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    const wheel = wheelRef.current;
    if (!d || !wheel || d.id !== e.pointerId) return;
    const dx = e.clientX - d.startX;
    if (!d.moved && Math.abs(dx) > 4) {
      d.moved = true;
      wheel.setPointerCapture(e.pointerId);
      wheel.classList.add("is-dragging");
    }
    if (d.moved) wheel.scrollLeft = d.startScroll - dx;
  };
  const endDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    // Note: pointercancel is NOT "finger up". Browsers fire it when native touch scrolling
    // takes over, while the finger is still on the screen. Touch release is tracked with
    // touchend/touchcancel listeners below.
    if (e.type !== "pointercancel" || e.pointerType === "mouse") pointerDown.current = false;
    const d = drag.current;
    const wheel = wheelRef.current;
    if (!d || !wheel || d.id !== e.pointerId) {
      // Touch: native scrolling (and momentum) takes over; settle once it comes to rest.
      if (!single) scheduleSettle();
      return;
    }
    drag.current = null;
    if (!d.moved) return;
    suppressClick.current = true;
    window.setTimeout(() => (suppressClick.current = false), 0);
    wheel.classList.remove("is-dragging");
    if (wheel.hasPointerCapture(e.pointerId)) wheel.releasePointerCapture(e.pointerId);
    // Recenter if the drag ended near an end, then snap to the nearest item.
    let slot = slotAtCenter();
    const r = recenterSlot(slot, n, copies);
    if (r !== slot) {
      jumpTo(wheel.scrollLeft + scrollForSlot(r) - scrollForSlot(slot));
      slot = r;
    }
    scrollToSlot(slot, true);
    scheduleSettle();
  };

  const onTap = (slot: number) => {
    if (suppressClick.current) return;
    if (single) return;
    if (slot === slotAtCenter()) return;
    scrollToSlot(slot, true);
    setCenterSlot(slot);
    emit(slot);
    scheduleSettle();
  };

  // Keyboard: arrows step the wheel (R, Esc and 1–6 are handled in App).
  useEffect(() => {
    if (single) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      e.preventDefault();
      const dir = e.key === "ArrowRight" ? 1 : -1;
      const next = slotRef.current + dir;
      const logical = wrapIndex(next, n);
      const id = options[logical]?.orientationId;
      if (!id) return;
      lastEmitted.current = id;
      onPickRef.current(id);
      scrollToSlot(next, true);
      setCenterSlot(next);
      scheduleSettle();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [single, n, options, scrollToSlot, scheduleSettle]);

  const slots = Array.from({ length: total }, (_, s) => s);
  const centerLogical = wrapIndex(centerSlot, n);
  const centerOption = options[centerLogical] ?? options[0];
  const centerDimmed = centerOption ? centerOption.status !== "ok" : false;

  return (
    <section
      className="orient-panel"
      data-orientation-panel="true"
      data-single={single ? "true" : "false"}
      data-orient-active={centerOption?.orientationId ?? ""}
      aria-label={`${item.label} orientation`}
    >
      <button
        type="button"
        className="orient-close"
        aria-label="Cancel and put dish back without placing"
        data-orient-close="true"
        onClick={onClose}
      >
        ✕
      </button>
      <div className="orient-wheel-stage">
        {!single && <span className="orient-wheel-marker" aria-hidden="true" />}
        <div
          ref={wheelRef}
          className={"orient-wheel" + (single ? " is-single" : "")}
          role="listbox"
          aria-label="Orientations"
          aria-orientation="horizontal"
          data-orient-wheel="true"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onPointerUpCapture={() => {
            pointerDown.current = false;
          }}
        >
          <div className="orient-wheel-pad" aria-hidden="true" />
          {slots.map((s) => {
            const logical = wrapIndex(s, n);
            return (
              <WheelItem
                key={s}
                item={item}
                option={options[logical]}
                slot={s}
                logicalIndex={logical}
                centered={s === centerSlot}
                onTap={onTap}
                itemRef={(el) => {
                  itemEls.current[s] = el;
                }}
              />
            );
          })}
          <div className="orient-wheel-pad" aria-hidden="true" />
        </div>
      </div>
      <div className="orient-wheel-caption" aria-live="polite" data-orient-caption="true">
        <span className={"orient-wheel-label" + (centerDimmed ? " is-dimmed" : "")}>{centerOption?.shortLabel}</span>
        {centerDimmed && centerOption?.reason && (
          <span className="orient-chip-reason" data-orient-reason="true">
            {centerOption.reason}
          </span>
        )}
        {!single && (
          <span className="orient-wheel-dots" aria-hidden="true">
            {options.map((o, i) => (
              <span key={o.orientationId} className={"orient-wheel-dot" + (i === centerLogical ? " is-on" : "")} />
            ))}
          </span>
        )}
      </div>
      <button
        type="button"
        className="btn-3d btn-green orient-set"
        data-orient-set="true"
        disabled={!canSet}
        aria-disabled={!canSet}
        onClick={() => {
          if (canSet) onSet();
        }}
      >
        Set
      </button>
      {!single && <p className="orient-keys-hint">Arrow keys or R to turn · 1–{n} to jump</p>}
    </section>
  );
}
