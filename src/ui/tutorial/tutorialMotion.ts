import type { TutorialCardId } from "./tutorialCards.ts";

export const TUTORIAL_LOOP_MS = 5200;
export const TUTORIAL_REWARD_MS = 3500;

export const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));
export const seg = (t: number, a: number, b: number): number => clamp((t - a) / (b - a));
export const easeOutCubic = (x: number): number => 1 - Math.pow(1 - x, 3);
export const easeInCubic = (x: number): number => x * x * x;
export const easeInOut = (x: number): number => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

export function easeOutBack(x: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

/** Drop with a small bounce: fall (ease-in) then settle. */
export function dropCurve(x: number): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  if (x < 0.7) return easeInCubic(x / 0.7);
  const y = (x - 0.7) / 0.3;
  return 1 - 0.1 * Math.sin(Math.PI * y) * (1 - y * 0.3);
}

export function fadeOutAll(t: number): number {
  return 1 - seg(t, 4700, 5100);
}

export function pulseAt(t: number, a: number): number {
  return 0.8 + 0.2 * Math.sin(((t - a) / 1000) * Math.PI * 2 * 0.9);
}

export interface BadgePose {
  readonly opacity: number;
  readonly scale: number;
  readonly bob: number;
}

export function badgePose(t: number, at: number): BadgePose {
  const x = seg(t, at, at + 380);
  const scale = x <= 0 ? 0.3 : easeOutBack(x);
  const bob = t > at + 380 ? Math.sin(((t - at - 380) / 1000) * Math.PI * 2 * 0.8) * 2 : 0;
  return {
    opacity: seg(t, at, at + 120) * fadeOutAll(t),
    scale,
    bob,
  };
}

export function badgePopAt(cardId: TutorialCardId): number {
  switch (cardId) {
    case "pack":
      return 2950;
    case "matching":
      return 2500;
    case "nesting":
      return 2400;
    case "crevices":
      return 1550;
    case "tuck":
      return 2000;
    case "leftovers":
      return 2200;
  }
}

function setOp(el: HTMLElement | null, value: number): void {
  if (el) el.style.opacity = value.toFixed(3);
}

function q(stage: HTMLElement, sel: string): HTMLElement | null {
  return stage.querySelector(sel);
}

function renderPack(stage: HTMLElement, t: number, badge: HTMLElement): void {
  const fo = fadeOutAll(t);
  const items = stage.querySelectorAll<HTMLElement>(".pk");
  items.forEach((p, i) => {
    const start = 250 + i * 330;
    const x = seg(t, start, start + 400);
    const k = dropCurve(x);
    p.style.opacity = ((x > 0 ? 1 : 0) * fo).toFixed(3);
    p.style.transform = `translateY(${(-220 * (1 - k)).toFixed(2)}px)`;
    const sh = q(stage, `.cs-pk${i + 1}`);
    if (sh) sh.style.opacity = ((x > 0.6 ? seg(x, 0.6, 0.75) : 0) * fo).toFixed(3);
  });
  const on = seg(t, 2750, 3150);
  setOp(q(stage, ".packglow"), on * pulseAt(t, 2750) * fo);
  applyBadge(badge, t, 2950);
}

function renderMatching(stage: HTMLElement, t: number, badge: HTMLElement): void {
  const plates = stage.querySelectorAll<HTMLElement>(".plate");
  const starts = [300, 1000, 1700];
  const dur = 420;
  plates.forEach((p, i) => {
    const x = seg(t, starts[i], starts[i] + dur);
    const k = dropCurve(x);
    const y = -210 * (1 - k);
    p.style.opacity = String((x > 0 ? 1 : 0) * fadeOutAll(t));
    p.style.transform = `translateY(${y.toFixed(2)}px)`;
    const sh = q(stage, `.sh-p${i + 1}`);
    if (sh) sh.style.opacity = String((x > 0.6 ? seg(x, 0.6, 0.75) : 0) * fadeOutAll(t));
  });
  const on = seg(t, 2300, 2700);
  const pulse = 0.8 + 0.2 * Math.sin(((t - 2300) / 1000) * Math.PI * 2 * 0.9);
  setOp(q(stage, ".groupglow"), on * pulse * fadeOutAll(t));
  applyBadge(badge, t, 2500);
}

function renderNesting(stage: HTMLElement, t: number, badge: HTMLElement): void {
  const bowl = q(stage, ".tbowl");
  const pan = q(stage, ".tpan");
  const fo = fadeOutAll(t);
  const xb = seg(t, 300, 720);
  const kb = dropCurve(xb);
  if (bowl) {
    bowl.style.opacity = ((xb > 0 ? 1 : 0) * fo).toFixed(3);
    bowl.style.transform = `translateY(${(-200 * (1 - kb)).toFixed(2)}px) scale(${(1 + 0.25 * (1 - kb)).toFixed(3)})`;
  }
  setOp(q(stage, ".cs-bowl"), (xb > 0.6 ? seg(xb, 0.6, 0.75) : 0) * fo);
  const xp = seg(t, 1300, 2100);
  const kp = easeInOut(xp);
  if (pan) {
    pan.style.opacity = (seg(t, 1200, 1400) * fo).toFixed(3);
    pan.style.transform = `translateY(${(-150 * (1 - kp)).toFixed(2)}px) scale(${(1 + 0.22 * (1 - kp)).toFixed(3)})`;
  }
  setOp(q(stage, ".cs-pan"), seg(t, 2000, 2150) * fo);
  const on = seg(t, 2200, 2600);
  setOp(q(stage, ".nestglow"), on * pulseAt(t, 2200) * fo);
  applyBadge(badge, t, 2400);
}

function renderCrevices(stage: HTMLElement, t: number, badge: HTMLElement): void {
  const pl = q(stage, ".eplate");
  if (pl) pl.style.opacity = String(fadeOutAll(t));
  const sp = q(stage, ".spatula");
  const x = seg(t, 500, 1200);
  const k = x >= 1 ? 1 : easeOutCubic(x);
  const dy = -230 * (1 - k);
  if (sp) {
    sp.style.opacity = String((t >= 500 ? 1 : 0) * fadeOutAll(t));
    sp.style.transform = `translateY(${dy.toFixed(2)}px)`;
  }
  const on = seg(t, 1300, 1700);
  const pulse = 0.8 + 0.2 * Math.sin(((t - 1300) / 1000) * Math.PI * 2 * 0.9);
  setOp(q(stage, ".laneglow"), on * pulse * fadeOutAll(t));
  applyBadge(badge, t, 1550);
}

function renderTuck(stage: HTMLElement, t: number, badge: HTMLElement): void {
  const fo = fadeOutAll(t);
  const sp = q(stage, ".tspat");
  const xs = seg(t, 300, 900);
  const ks = dropCurve(xs);
  if (sp) {
    sp.style.opacity = ((xs > 0 ? 1 : 0) * fo).toFixed(3);
    sp.style.transform = `translateY(${(-220 * (1 - ks)).toFixed(2)}px)`;
  }
  const mug = q(stage, ".mug");
  const xm = seg(t, 1200, 1620);
  const km = dropCurve(xm);
  if (mug) {
    mug.style.opacity = ((xm > 0 ? 1 : 0) * fo).toFixed(3);
    mug.style.transform = `translateY(${(-220 * (1 - km)).toFixed(2)}px)`;
  }
  setOp(q(stage, ".cs-mug"), (xm > 0.6 ? seg(xm, 0.6, 0.75) : 0) * fo);
  const on = seg(t, 1800, 2200);
  setOp(q(stage, ".tuckglow"), on * pulseAt(t, 1800) * fo);
  applyBadge(badge, t, 2000);
}

function renderLeftovers(stage: HTMLElement, t: number, badge: HTMLElement): void {
  const fo = fadeOutAll(t);
  stage.querySelectorAll<HTMLElement>(".lo").forEach((e) => {
    e.style.opacity = fo.toFixed(3);
  });
  stage.querySelectorAll<HTMLElement>(".cs-lo").forEach((e) => {
    e.style.opacity = fo.toFixed(3);
  });
  const w = q(stage, ".washbtn");
  const press = t < 1100 ? 0 : t < 1220 ? seg(t, 1100, 1220) : 1 - seg(t, 1220, 1340);
  if (w) {
    w.style.transform = `scale(${(1 - 0.08 * press).toFixed(3)})`;
    w.style.opacity = fo.toFixed(3);
  }
  const lo = q(stage, ".leftover");
  const xw = seg(t, 1400, 2300);
  const wob = xw > 0 && xw < 1 ? Math.sin(xw * Math.PI * 6) * 9 * (1 - xw) : 0;
  if (lo) lo.style.transform = `rotate(${wob.toFixed(2)}deg)`;
  const fl = xw > 0 && xw < 1 ? Math.abs(Math.sin(xw * Math.PI * 3)) : 0;
  setOp(q(stage, ".leftoverflash"), fl * fo);
  applyBadge(badge, t, 2200);
}

function applyBadge(badge: HTMLElement, t: number, at: number): void {
  const pose = badgePose(t, at);
  badge.style.opacity = pose.opacity.toFixed(3);
  badge.style.transform = `translateX(-50%) translateY(${pose.bob.toFixed(2)}px) scale(${pose.scale.toFixed(3)})`;
}

export function renderTutorialCard(
  cardId: TutorialCardId,
  stage: HTMLElement,
  badge: HTMLElement,
  t: number,
): void {
  switch (cardId) {
    case "pack":
      renderPack(stage, t, badge);
      return;
    case "matching":
      renderMatching(stage, t, badge);
      return;
    case "nesting":
      renderNesting(stage, t, badge);
      return;
    case "crevices":
      renderCrevices(stage, t, badge);
      return;
    case "tuck":
      renderTuck(stage, t, badge);
      return;
    case "leftovers":
      renderLeftovers(stage, t, badge);
      return;
  }
}
