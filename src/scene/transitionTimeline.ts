// Deterministic 1,500 ms Level-Select -> Front View transition timeline (tech-plan.md §16).

export const TRANSITION_TOTAL_MS = 1500;
export const REDUCED_TRANSITION_MS = 200;

export type TransitionStage =
  | "press"
  | "zoom"
  | "cut"
  | "door"
  | "dive"
  | "arrive";

export interface TransitionSample {
  readonly elapsedMs: number;
  readonly progress: number;
  readonly stage: TransitionStage;
  readonly done: boolean;
  // DOM Level-select overlay parameters (0..640 ms)
  readonly showLevelOverlay: boolean;
  readonly buttonScale: number;
  readonly buttonTranslateY: number;
  readonly buttonShadowPx: number;
  readonly buttonRadiusPx: number;
  readonly rippleScale: number;
  readonly rippleOpacity: number;
  readonly othersOpacity: number;
  readonly othersBlurPx: number;
  readonly chipOpacity: number;
  readonly zoomFillProgress: number; // 0 = card size, 1 = full screen
  readonly mustardOverlayOpacity: number; // cross-fade 520..640 ms
  readonly mustardFlashOpacity: number; // 1-frame 20% flash at match cut
  // 3D scene parameters (520..1500 ms)
  readonly doorAngleDeg: number; // 0 = closed, 93 = overshoot, 90 = flat open
  readonly diveProgress: number; // 0 = front door framing, 1 = gameplay front view
  readonly cameraFov: number; // 36 -> 44 -> 40
  // HUD & tray slide-up (1350..1500 ms)
  readonly hudOpacity: number;
  readonly hudTranslateY: number;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function easeOutCubic(t: number): number {
  return 1 - (1 - t) ** 3;
}

function easeInOutFastMiddle(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
}

function easeInQuad(t: number): number {
  return t * t;
}

/** Overshoot curve peaking ~1.033 near t=0.83 and settling at 1.0 (door 0 -> 93 -> 90 deg). */
function easeOutBackDoor(t: number): number {
  const c1 = 1.05;
  const c3 = c1 + 1;
  return 1 + c3 * (t - 1) ** 3 + c1 * (t - 1) ** 2;
}

export function sampleTransition(
  rawElapsedMs: number,
  reducedMotion = false,
): TransitionSample {
  if (reducedMotion) {
    const t = clamp01(rawElapsedMs / REDUCED_TRANSITION_MS);
    return {
      elapsedMs: Math.min(rawElapsedMs, REDUCED_TRANSITION_MS),
      progress: t,
      stage: t < 1 ? "cut" : "arrive",
      done: rawElapsedMs >= REDUCED_TRANSITION_MS,
      showLevelOverlay: t < 1,
      buttonScale: 1,
      buttonTranslateY: 0,
      buttonShadowPx: 6,
      buttonRadiusPx: 26,
      rippleScale: 0,
      rippleOpacity: 0,
      othersOpacity: 1 - t,
      othersBlurPx: 0,
      chipOpacity: 1 - t,
      zoomFillProgress: 0,
      mustardOverlayOpacity: 0,
      mustardFlashOpacity: 0,
      doorAngleDeg: 90,
      diveProgress: 1,
      cameraFov: 40,
      hudOpacity: t,
      hudTranslateY: (1 - t) * 16,
    };
  }

  const ms = Math.max(0, Math.min(TRANSITION_TOTAL_MS, rawElapsedMs));
  const stage: TransitionStage =
    ms < 120
      ? "press"
      : ms < 520
        ? "zoom"
        : ms < 640
          ? "cut"
          : ms < 1100
            ? "door"
            : ms < 1450
              ? "dive"
              : "arrive";

  // 1. Press (0..120 ms)
  const pPress = easeOutCubic(clamp01(ms / 120));
  const rippleT = clamp01(ms / 220);
  const rippleScale = 0.2 + 1.4 * easeOutCubic(rippleT);
  const rippleOpacity = ms < 240 ? 0.9 * (1 - rippleT) : 0;

  // 2. Release & zoom (120..520 ms)
  const pRelease = clamp01((ms - 120) / 80);
  const pZoom = easeInOutFastMiddle(clamp01((ms - 180) / 340));
  const buttonScale =
    ms < 120
      ? 1 - 0.05 * pPress
      : ms < 200
        ? 0.95 + 0.05 * easeOutCubic(pRelease)
        : 1 + 2.4 * pZoom;
  const buttonTranslateY = ms < 120 ? 5 * pPress : ms < 200 ? 5 * (1 - pRelease) : 0;
  const buttonShadowPx = ms < 120 ? 8 - 5 * pPress : 3 * (1 - pZoom);
  const buttonRadiusPx = 26 * (1 - pZoom);

  const othersFade = clamp01((ms - 120) / 200);
  const othersOpacity = 1 - othersFade;
  const othersBlurPx = 2 * othersFade;
  const chipOpacity = 1 - clamp01((ms - 120) / 120);

  // 3. Match cut (520..640 ms)
  const pCut = clamp01((ms - 520) / 120);
  const mustardOverlayOpacity = ms < 520 ? pZoom : ms < 640 ? 1 - pCut : 0;
  const mustardFlashOpacity = ms >= 520 && ms <= 565 ? 0.2 : 0;

  // 4. Door swings open (640..1100 ms): 0 deg -> 93 deg overshoot -> 90 deg settle
  const pDoor = clamp01((ms - 640) / 460);
  const doorAngleDeg = ms < 640 ? 0 : Math.min(93.5, Math.max(0, 90 * easeOutBackDoor(pDoor)));

  // 5. Camera dive (1100..1450 ms)
  const pDive = easeInQuad(clamp01((ms - 1100) / 350));
  const pSettle = easeOutCubic(clamp01((ms - 1450) / 50));
  const diveProgress = ms < 1100 ? 0 : ms < 1450 ? pDive : 1;
  const cameraFov =
    ms < 1100 ? 36 : ms < 1450 ? 36 + 8 * pDive : 44 - 4 * pSettle;

  // 6. Arrive: HUD & tray slide up (1350..1500 ms)
  const pHud = easeOutCubic(clamp01((ms - 1350) / 150));

  return {
    elapsedMs: ms,
    progress: ms / TRANSITION_TOTAL_MS,
    stage,
    done: rawElapsedMs >= TRANSITION_TOTAL_MS,
    showLevelOverlay: ms < 640,
    buttonScale,
    buttonTranslateY,
    buttonShadowPx,
    buttonRadiusPx,
    rippleScale,
    rippleOpacity,
    othersOpacity,
    othersBlurPx,
    chipOpacity,
    zoomFillProgress: pZoom,
    mustardOverlayOpacity,
    mustardFlashOpacity,
    doorAngleDeg,
    diveProgress,
    cameraFov,
    hudOpacity: pHud,
    hudTranslateY: 40 * (1 - pHud),
  };
}
