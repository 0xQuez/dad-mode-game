import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import levelOptimaRaw from "../engine/generated/levelOptima.json";
import {
  FOOTPRINTS,
  GRID_LEVELS,
  buildRacksForLevel,
  defaultOrientationId,
  findMatchingSets,
  getFootprint,
  scoreGridLoad,
  validAnchorsFor,
  validatePlacement,
} from "../engine/grid/index.ts";
import type {
  DishItem,
  DropErrorCode,
  GridPlacement,
  GridScoreBreakdown,
  LevelGridConfig,
  LevelOptimum,
  MatchingSetAward,
  RackGridSpec,
  RackId,
  ValidAnchor,
} from "../engine/grid/index.ts";
import * as sfx from "../audio/sfx.ts";

export type GamePhase =
  | "start"
  | "levelSelect"
  | "transition"
  | "inventory"
  | "front"
  | "overhead"
  | "washing"
  | "score";

export type OverheadAngle = 80 | 70;

export interface BlockedFeedback {
  readonly code: DropErrorCode;
  readonly reason: string;
  readonly rack: RackId;
  readonly x: number;
  readonly z: number;
  readonly itemId: string;
  readonly orientationId: string;
  readonly ts: number;
}

export interface GridGameSettings {
  readonly overheadAngle: OverheadAngle;
  readonly soundEnabled: boolean;
  readonly hapticsEnabled: boolean;
}

export interface LevelProgress {
  readonly bestStars: number;
  readonly bestPoints: number;
  readonly optimalAchieved: boolean;
}

const PROGRESS_KEY = "dad-mode-grid-progress-v1";
const SETTINGS_KEY = "dad-mode-grid-settings-v1";

const LEVEL_OPTIMA = levelOptimaRaw as unknown as Record<string, LevelOptimum>;

export function loadLevelProgress(): Record<string, LevelProgress> {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, LevelProgress>;
  } catch {
    return {};
  }
}

export function saveLevelProgress(progress: Record<string, LevelProgress>): void {
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
  } catch {
    // ignore storage errors
  }
}

export function loadSettings(): GridGameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { overheadAngle: 80, soundEnabled: true, hapticsEnabled: false };
    const parsed = JSON.parse(raw) as Partial<GridGameSettings>;
    return {
      overheadAngle: parsed.overheadAngle === 70 ? 70 : 80,
      soundEnabled: parsed.soundEnabled !== false,
      hapticsEnabled: parsed.hapticsEnabled === true,
    };
  } catch {
    return { overheadAngle: 80, soundEnabled: true, hapticsEnabled: false };
  }
}

export function saveSettings(settings: GridGameSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore
  }
}

/**
 * Given a tapped grid cell (cx, cz), resolve the best valid anchor for the selected dish:
 * 1. Exact anchor match at (cx, cz)
 * 2. Otherwise, any valid anchor whose footprint covers (cx, cz) — preferring nesting, then crevice, then closest center.
 * Returns null if no valid anchor covers (cx, cz).
 */
export function resolveTapAnchor(
  cx: number,
  cz: number,
  item: DishItem,
  orientationId: string,
  validAnchors: readonly ValidAnchor[],
): ValidAnchor | null {
  const exact = validAnchors.find((a) => a.x === cx && a.z === cz);
  if (exact) return exact;

  const fp = getFootprint(item.archetype, orientationId);
  const covering: { anchor: ValidAnchor; dist2: number }[] = [];
  for (const a of validAnchors) {
    let covers = false;
    let sumX = 0;
    let sumZ = 0;
    for (const c of fp.cells) {
      const wx = a.x + c.dx;
      const wz = a.z + c.dz;
      sumX += wx;
      sumZ += wz;
      if (wx === cx && wz === cz) covers = true;
    }
    if (covers) {
      const midX = sumX / fp.cells.length;
      const midZ = sumZ / fp.cells.length;
      const dist2 = (midX - cx) ** 2 + (midZ - cz) ** 2;
      covering.push({ anchor: a, dist2 });
    }
  }
  if (covering.length === 0) return null;

  covering.sort((a, b) => {
    // Prefer nesting first, then crevice, then closest center
    const nestA = a.anchor.hostItemId ? 1 : 0;
    const nestB = b.anchor.hostItemId ? 1 : 0;
    if (nestA !== nestB) return nestB - nestA;
    const crevA = a.anchor.isCrevice ? 1 : 0;
    const crevB = b.anchor.isCrevice ? 1 : 0;
    if (crevA !== crevB) return crevB - crevA;
    return a.dist2 - b.dist2;
  });
  return covering[0].anchor;
}

/** Cycle to the next allowed orientation for an archetype. */
export function nextOrientationId(archetype: DishItem["archetype"], currentId: string): string {
  const list = FOOTPRINTS[archetype];
  if (list.length <= 1) return currentId;
  const idx = list.findIndex((f) => f.orientationId === currentId);
  return list[(idx + 1) % list.length].orientationId;
}

/**
 * Pure helper to pick the initial orientation map for a level's items.
 */
export function initOrientations(level: LevelGridConfig): Record<string, string> {
  const out: Record<string, string> = {};
  for (const item of level.items) {
    out[item.id] = defaultOrientationId(item.archetype);
  }
  return out;
}


/**
 * Playtest rule (Christian): after placing a dish, NEVER auto-switch to a different dish type.
 * If another unplaced dish of the same archetype & variant remains, keep that type selected so
 * the player can place matching dishes in a row (e.g. plate 1 -> plate 2 -> plate 3).
 * Otherwise select nothing (null) so the player picks what's next themselves.
 */
export function nextSelectedAfterPlacement(
  placedItem: DishItem,
  remainingItems: readonly DishItem[],
): string | null {
  const sameVariant = remainingItems.find(
    (it) =>
      it.archetype === placedItem.archetype &&
      (it.variantId ?? null) === (placedItem.variantId ?? null),
  );
  if (sameVariant) return sameVariant.id;
  const sameArch = remainingItems.find((it) => it.archetype === placedItem.archetype);
  return sameArch ? sameArch.id : null;
}

export interface GridGameState {
  phase: GamePhase;
  level: LevelGridConfig;
  racks: Record<RackId, RackGridSpec>;
  optimum: LevelOptimum;
  activeRack: RackId;
  swappingRack: boolean;
  swapTargetRack: RackId | null;
  placements: readonly GridPlacement[];
  undoStack: readonly (readonly GridPlacement[])[];
  selectedItemId: string | null;
  orientations: Record<string, string>;
  inventoryExpanded: boolean;
  settingsOpen: boolean;
  earlyWashConfirmOpen: boolean;
  settings: GridGameSettings;
  progress: Record<string, LevelProgress>;
  blockedFeedback: BlockedFeedback | null;
  hoverCell: { x: number; z: number } | null;
  draggingItemId: string | null;
  lastScore: GridScoreBreakdown | null;
  // Derived helpers
  itemMap: ReadonlyMap<string, DishItem>;
  placedIds: ReadonlySet<string>;
  unplacedItems: readonly DishItem[];
  selectedItem: DishItem | null;
  selectedOrientationId: string | null;
  validAnchors: readonly ValidAnchor[];
  liveMatchingSets: readonly MatchingSetAward[];
  liveNestCount: number;
  liveCreviceIds: readonly string[];
  // Actions
  goToLevelSelect: () => void;
  goToStart: () => void;
  startLevel: (levelId: string) => void;
  skipTransition: () => void;
  completeTransition: () => void;
  dismissInventoryIntro: () => void;
  openRackOverhead: (rack: RackId) => void;
  returnToFrontView: () => void;
  swapRack: () => void;
  selectItem: (itemId: string | null) => void;
  cycleSelectedOrientation: () => void;
  setInventoryExpanded: (expanded: boolean) => void;
  setSettingsOpen: (open: boolean) => void;
  updateSettings: (patch: Partial<GridGameSettings>) => void;
  setHoverCell: (cell: { x: number; z: number } | null) => void;
  setDraggingItemId: (itemId: string | null) => void;
  tryPlaceAtCell: (x: number, z: number, overrideItemId?: string) => boolean;
  pickupPlacedItem: (itemId: string) => void;
  undo: () => void;
  resetLevel: () => void;
  requestStartWash: () => void;
  cancelEarlyWash: () => void;
  confirmStartWash: () => void;
  keepTweaking: () => void;
}

export function useGridGame(): GridGameState {
  const [phase, setPhase] = useState<GamePhase>("start");
  const [levelId, setLevelId] = useState<string>(GRID_LEVELS[0].id);
  const [activeRack, setActiveRack] = useState<RackId>("top");
  const [swappingRack, setSwappingRack] = useState(false);
  const [swapTargetRack, setSwapTargetRack] = useState<RackId | null>(null);
  const [placements, setPlacements] = useState<readonly GridPlacement[]>([]);
  const [undoStack, setUndoStack] = useState<readonly (readonly GridPlacement[])[]>([]);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [orientations, setOrientations] = useState<Record<string, string>>(() =>
    initOrientations(GRID_LEVELS[0]),
  );
  const [inventoryExpanded, setInventoryExpanded] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [earlyWashConfirmOpen, setEarlyWashConfirmOpen] = useState(false);
  const [settings, setSettings] = useState<GridGameSettings>(loadSettings);
  const [progress, setProgress] = useState<Record<string, LevelProgress>>(loadLevelProgress);
  const [blockedFeedback, setBlockedFeedback] = useState<BlockedFeedback | null>(null);
  const [hoverCell, setHoverCell] = useState<{ x: number; z: number } | null>(null);
  const [draggingItemId, setDraggingItemId] = useState<string | null>(null);
  const [lastScore, setLastScore] = useState<GridScoreBreakdown | null>(null);

  const timersRef = useRef<number[]>([]);

  const schedule = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  useEffect(() => {
    sfx.setMuted(!settings.soundEnabled);
    saveSettings(settings);
  }, [settings]);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      for (const id of timers) window.clearTimeout(id);
    };
  }, []);

  const vibrate = useCallback(
    (pattern: number | number[]) => {
      if (settings.hapticsEnabled && typeof navigator !== "undefined" && "vibrate" in navigator) {
        try {
          navigator.vibrate(pattern);
        } catch {
          // ignore
        }
      }
    },
    [settings.hapticsEnabled],
  );

  const level = useMemo(
    () => GRID_LEVELS.find((l) => l.id === levelId) ?? GRID_LEVELS[0],
    [levelId],
  );

  const racks = useMemo(
    () => buildRacksForLevel(level.foldedProngBanks),
    [level.foldedProngBanks],
  );

  const optimum = useMemo(
    () => LEVEL_OPTIMA[level.id] ?? LEVEL_OPTIMA["sunday-basics"],
    [level.id],
  );

  const itemMap = useMemo(
    () => new Map(level.items.map((it) => [it.id, it])),
    [level.items],
  );

  const placedIds = useMemo(
    () => new Set(placements.map((p) => p.itemId)),
    [placements],
  );

  const unplacedItems = useMemo(
    () => level.items.filter((it) => !placedIds.has(it.id)),
    [level.items, placedIds],
  );

  const selectedItem = useMemo(
    () => (selectedItemId ? itemMap.get(selectedItemId) ?? null : null),
    [selectedItemId, itemMap],
  );

  const selectedOrientationId = useMemo(() => {
    if (!selectedItem) return null;
    return orientations[selectedItem.id] ?? defaultOrientationId(selectedItem.archetype);
  }, [selectedItem, orientations]);

  const validAnchors = useMemo(() => {
    if (phase !== "overhead" || !selectedItem || !selectedOrientationId) return [];
    if (placedIds.has(selectedItem.id)) return [];
    return validAnchorsFor(selectedItem, selectedOrientationId, racks[activeRack], placements, itemMap);
  }, [phase, selectedItem, selectedOrientationId, placedIds, racks, activeRack, placements, itemMap]);

  const liveMatchingSets = useMemo(
    () => findMatchingSets(placements, itemMap),
    [placements, itemMap],
  );

  const liveScorePreview = useMemo(
    () => scoreGridLoad(level, placements, optimum, racks),
    [level, placements, optimum, racks],
  );

  const liveNestCount = liveScorePreview.nestingCount;
  const liveCreviceIds = liveScorePreview.creviceItemIds;

  const goToLevelSelect = useCallback(() => {
    sfx.playClick();
    setPhase("levelSelect");
    setInventoryExpanded(false);
    setEarlyWashConfirmOpen(false);
  }, []);

  const goToStart = useCallback(() => {
    sfx.playClick();
    setPhase("start");
    setInventoryExpanded(false);
    setEarlyWashConfirmOpen(false);
  }, []);

  const startLevel = useCallback(
    (id: string) => {
      const target = GRID_LEVELS.find((l) => l.id === id);
      if (!target || target.comingSoon) return;
      sfx.playClick();
      vibrate(18);
      setLevelId(target.id);
      setPlacements([]);
      setUndoStack([]);
      setOrientations(initOrientations(target));
      setSelectedItemId(null);
      setActiveRack("top");
      setInventoryExpanded(false);
      setBlockedFeedback(null);
      setHoverCell(null);
      setDraggingItemId(null);
      setLastScore(null);
      setEarlyWashConfirmOpen(false);
      setPhase("transition");
    },
    [vibrate],
  );

  const completeTransition = useCallback(() => {
    setPhase((cur) => (cur === "transition" ? "inventory" : cur));
  }, []);

  const skipTransition = useCallback(() => {
    sfx.playClick();
    setPhase((cur) => (cur === "transition" ? "inventory" : cur));
  }, []);

  const dismissInventoryIntro = useCallback(() => {
    sfx.playClick();
    setPhase("front");
    setInventoryExpanded(false);
  }, []);

  const openRackOverhead = useCallback((rack: RackId) => {
    sfx.playClick();
    setActiveRack(rack);
    setBlockedFeedback(null);
    setHoverCell(null);
    setInventoryExpanded(false);
    setPhase("overhead");
  }, []);

  const returnToFrontView = useCallback(() => {
    sfx.playClick();
    setBlockedFeedback(null);
    setHoverCell(null);
    setDraggingItemId(null);
    setPhase("front");
  }, []);

  const swapRack = useCallback(() => {
    if (swappingRack) return;
    const next: RackId = activeRack === "top" ? "bottom" : "top";
    sfx.playClick();
    vibrate(12);
    setSwappingRack(true);
    setSwapTargetRack(next);
    setBlockedFeedback(null);
    setHoverCell(null);
    schedule(() => {
      setActiveRack(next);
    }, 220);
    schedule(() => {
      setSwappingRack(false);
      setSwapTargetRack(null);
    }, 460);
  }, [activeRack, swappingRack, schedule, vibrate]);

  const selectItem = useCallback((itemId: string | null) => {
    sfx.playClick();
    setSelectedItemId(itemId);
    setBlockedFeedback(null);
  }, []);

  const cycleSelectedOrientation = useCallback(() => {
    if (!selectedItem) return;
    const current = orientations[selectedItem.id] ?? defaultOrientationId(selectedItem.archetype);
    const next = nextOrientationId(selectedItem.archetype, current);
    if (next === current) return;
    sfx.playClick();
    vibrate(10);
    setOrientations((prev) => ({ ...prev, [selectedItem.id]: next }));
    setBlockedFeedback(null);
  }, [selectedItem, orientations, vibrate]);

  const updateSettings = useCallback((patch: Partial<GridGameSettings>) => {
    sfx.playClick();
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const tryPlaceAtCell = useCallback(
    (x: number, z: number, overrideItemId?: string): boolean => {
      const targetId = overrideItemId ?? selectedItemId;
      if (!targetId) return false;
      const item = itemMap.get(targetId);
      if (!item) return false;
      if (placedIds.has(item.id)) return false;

      const orientId = orientations[item.id] ?? defaultOrientationId(item.archetype);
      const rack = racks[activeRack];
      const anchors = validAnchorsFor(item, orientId, rack, placements, itemMap);
      const resolved = resolveTapAnchor(x, z, item, orientId, anchors);

      if (resolved) {
        const nextPlacement: GridPlacement = {
          itemId: item.id,
          rack: activeRack,
          x: resolved.x,
          z: resolved.z,
          orientationId: orientId,
          ...(resolved.hostItemId ? { hostItemId: resolved.hostItemId } : {}),
        };
        const nextPlacements = [...placements, nextPlacement];
        setUndoStack((prev) => [...prev, placements]);
        setPlacements(nextPlacements);
        setBlockedFeedback(null);
        setHoverCell(null);
        setDraggingItemId(null);
        if (resolved.hostItemId) sfx.playNest(); else sfx.playPlace(item.archetype === "saucepan");
        vibrate(15);

        // Auto-select next unplaced dish
        const remaining = level.items.filter(
          (it) => it.id !== item.id && !placedIds.has(it.id),
        );
        setSelectedItemId(nextSelectedAfterPlacement(item, remaining));
        return true;
      }

      // Blocked drop! Validate at (x, z) to get exact engine reason pill
      const check = validatePlacement(item, orientId, rack, x, z, placements, itemMap);
      const code: DropErrorCode = check.ok ? "OVERLAP" : check.code;
      const reason = check.ok ? "Doesn't fit here" : check.reason;
      const feedback: BlockedFeedback = {
        code,
        reason,
        rack: activeRack,
        x,
        z,
        itemId: item.id,
        orientationId: orientId,
        ts: Date.now(),
      };
      setBlockedFeedback(feedback);
      sfx.playThud(false);
      vibrate([25, 30, 25]);
      const ts = feedback.ts;
      schedule(() => {
        setBlockedFeedback((cur) => (cur && cur.ts === ts ? null : cur));
      }, 2200);
      return false;
    },
    [
      selectedItemId,
      itemMap,
      placedIds,
      orientations,
      racks,
      activeRack,
      placements,
      level.items,
      schedule,
      vibrate,
    ],
  );

  const pickupPlacedItem = useCallback(
    (itemId: string) => {
      if (!placedIds.has(itemId)) return;
      // Also remove any guests nested inside this host so we don't leave orphans
      const toRemove = new Set<string>([itemId]);
      let changed = true;
      while (changed) {
        changed = false;
        for (const p of placements) {
          if (p.hostItemId && toRemove.has(p.hostItemId) && !toRemove.has(p.itemId)) {
            toRemove.add(p.itemId);
            changed = true;
          }
        }
      }
      sfx.playClick();
      vibrate(10);
      setUndoStack((prev) => [...prev, placements]);
      setPlacements((prev) => prev.filter((p) => !toRemove.has(p.itemId)));
      setSelectedItemId(itemId);
      setBlockedFeedback(null);
      setInventoryExpanded(false);
    },
    [placedIds, placements, vibrate],
  );

  const undo = useCallback(() => {
    if (undoStack.length === 0) return;
    sfx.playClick();
    const prev = undoStack[undoStack.length - 1];
    setUndoStack((s) => s.slice(0, -1));
    setPlacements(prev);
    setSelectedItemId(null);
    setBlockedFeedback(null);
  }, [undoStack, level.items]);

  const resetLevel = useCallback(() => {
    sfx.playClick();
    setUndoStack([]);
    setPlacements([]);
    setOrientations(initOrientations(level));
    setSelectedItemId(null);
    setBlockedFeedback(null);
    setEarlyWashConfirmOpen(false);
    setPhase("overhead");
  }, [level]);

  const runWashCycle = useCallback(() => {
    setEarlyWashConfirmOpen(false);
    setInventoryExpanded(false);
    setBlockedFeedback(null);
    setHoverCell(null);
    setDraggingItemId(null);
    setPhase("washing");
    sfx.playThud(true);
    vibrate([20, 40, 20]);

    const result = scoreGridLoad(level, placements, optimum, racks);
    setLastScore(result);

    setProgress((prev) => {
      const existing = prev[level.id];
      const next: Record<string, LevelProgress> = {
        ...prev,
        [level.id]: {
          bestStars: Math.max(existing?.bestStars ?? 0, result.stars),
          bestPoints: Math.max(existing?.bestPoints ?? 0, result.totalPoints),
          optimalAchieved: (existing?.optimalAchieved ?? false) || result.mathematicallyOptimal,
        },
      };
      saveLevelProgress(next);
      return next;
    });

    schedule(() => {
      setPhase("score");
      sfx.playWashSuccess(result.stars === 3);
    }, 1550);
  }, [level, placements, optimum, racks, schedule, vibrate]);

  const requestStartWash = useCallback(() => {
    sfx.playClick();
    if (unplacedItems.length > 0) {
      setEarlyWashConfirmOpen(true);
    } else {
      runWashCycle();
    }
  }, [unplacedItems.length, runWashCycle]);

  const cancelEarlyWash = useCallback(() => {
    sfx.playClick();
    setEarlyWashConfirmOpen(false);
  }, []);

  const keepTweaking = useCallback(() => {
    sfx.playClick();
    setPhase("overhead");
  }, []);

  return {
    phase,
    level,
    racks,
    optimum,
    activeRack,
    swappingRack,
    swapTargetRack,
    placements,
    undoStack,
    selectedItemId,
    orientations,
    inventoryExpanded,
    settingsOpen,
    earlyWashConfirmOpen,
    settings,
    progress,
    blockedFeedback,
    hoverCell,
    draggingItemId,
    lastScore,
    itemMap,
    placedIds,
    unplacedItems,
    selectedItem,
    selectedOrientationId,
    validAnchors,
    liveMatchingSets,
    liveNestCount,
    liveCreviceIds,
    goToLevelSelect,
    goToStart,
    startLevel,
    skipTransition,
    completeTransition,
    dismissInventoryIntro,
    openRackOverhead,
    returnToFrontView,
    swapRack,
    selectItem,
    cycleSelectedOrientation,
    setInventoryExpanded,
    setSettingsOpen,
    updateSettings,
    setHoverCell,
    setDraggingItemId,
    tryPlaceAtCell,
    pickupPlacedItem,
    undo,
    resetLevel,
    requestStartWash,
    cancelEarlyWash,
    confirmStartWash: runWashCycle,
    keepTweaking,
  };
}
