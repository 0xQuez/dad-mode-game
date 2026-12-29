import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import levelOptimaRaw from "../engine/generated/levelOptima.json";
import {
  FOOTPRINTS,
  GRID_LEVELS,
  activeProngMap,
  buildRacksForLevel,
  prongEdgeKey,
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
import * as music from "../audio/music.ts";
import { pickIdleGhostPreview, placementAtAnchor } from "./orientationOptions.ts";

export type GamePhase =
  | "start"
  | "levelSelect"
  | "transition"
  | "inventory"
  | "pullout"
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
  readonly musicEnabled: boolean;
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
    if (!raw) return { overheadAngle: 80, soundEnabled: true, musicEnabled: true, hapticsEnabled: false };
    const parsed = JSON.parse(raw) as Partial<GridGameSettings>;
    return {
      overheadAngle: parsed.overheadAngle === 70 ? 70 : 80,
      soundEnabled: parsed.soundEnabled !== false,
      musicEnabled: parsed.musicEnabled !== false,
      hapticsEnabled: parsed.hapticsEnabled === true,
    };
  } catch {
    return { overheadAngle: 80, soundEnabled: true, musicEnabled: true, hapticsEnabled: false };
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
    // Prefer nesting first (either guest-into-host or host-over-guest), then crevice, then closest center
    const nestA = a.anchor.hostItemId || a.anchor.nestedGuestIds?.length ? 1 : 0;
    const nestB = b.anchor.hostItemId || b.anchor.nestedGuestIds?.length ? 1 : 0;
    if (nestA !== nestB) return nestB - nestA;
    const crevA = a.anchor.isCrevice ? 1 : 0;
    const crevB = b.anchor.isCrevice ? 1 : 0;
    if (crevA !== crevB) return crevB - crevA;
    return a.dist2 - b.dist2;
  });
  return covering[0].anchor;
}

export interface AutoPlacePick {
  readonly orientationId: string;
  readonly anchor: ValidAnchor;
}

/**
 * Rack-aligned default orientation for upright plates:
 * - Top rack has 4 front-to-back prong lines (axis: "x") -> upright_NS stands parallel to prongs.
 * - Bottom rack has east-west prong rows (axis: "z") -> upright_EW stands parallel to prongs.
 */
export function preferredOrientationForRack(
  archetype: DishItem["archetype"],
  _rackId: RackId,
  fallbackOrientationId?: string,
): string {
  // Real dishwasher racks are loaded with plates upright and facing the front (upright_EW),
  // slotting into the tine gaps front-to-back like a deck of cards on both top and bottom racks.
  if (archetype === "smallPlate" || archetype === "dinnerPlate") {
    return "upright_EW";
  }
  return fallbackOrientationId ?? defaultOrientationId(archetype);
}

/**
 * Count how many active prong supports hold an upright plate at (x, z):
 * - Crossing a prong line (plate sits in the 4 cm gap between neighboring tines, leaning on them)
 * - Or standing immediately alongside a prong line (side support)
 */
export function prongSupportScore(
  archetype: DishItem["archetype"],
  orientationId: string,
  x: number,
  z: number,
  rack: RackGridSpec,
): number {
  if (archetype !== "smallPlate" && archetype !== "dinnerPlate") return 0;
  const fp = getFootprint(archetype, orientationId);
  const prongs = activeProngMap(rack);
  const isNS = orientationId.endsWith("_NS");
  const cells = fp.cells.map((c) => ({ x: x + c.dx, z: z + c.dz }));
  const cellSet = new Set(cells.map((c) => `${c.x},${c.z}`));

  let score = 0;
  const seenSupports = new Set<string>();

  for (const c of cells) {
    if (!isNS) {
      if (cellSet.has(`${c.x + 1},${c.z}`) && prongs.has(prongEdgeKey("x", c.x, c.z))) {
        const key = `x-cross:${c.x}`;
        if (!seenSupports.has(key)) {
          seenSupports.add(key);
          score += 2;
        }
      }
      if (prongs.has(prongEdgeKey("z", c.x, c.z - 1)) || prongs.has(prongEdgeKey("z", c.x, c.z))) {
        const key = `z-lane:${c.z}`;
        if (!seenSupports.has(key)) {
          seenSupports.add(key);
          score += 1;
        }
      }
    } else {
      if (cellSet.has(`${c.x},${c.z + 1}`) && prongs.has(prongEdgeKey("z", c.x, c.z))) {
        const key = `z-cross:${c.z}`;
        if (!seenSupports.has(key)) {
          seenSupports.add(key);
          score += 2;
        }
      }
      if (prongs.has(prongEdgeKey("x", c.x - 1, c.z)) || prongs.has(prongEdgeKey("x", c.x, c.z))) {
        const key = `x-lane:${c.x}`;
        if (!seenSupports.has(key)) {
          seenSupports.add(key);
          score += 1;
        }
      }
    }
  }
  return score;
}

/**
 * True when an upright plate at (x, z) is supported by at least one active prong line
 * (either crossing between neighboring tines or standing immediately alongside a prong line).
 */
export function isProngSupportedPlacement(
  archetype: DishItem["archetype"],
  orientationId: string,
  x: number,
  z: number,
  rack: RackGridSpec,
): boolean {
  return prongSupportScore(archetype, orientationId, x, z, rack) > 0;
}

/**
 * Deterministic tap-to-place ("hop out") picker:
 * Scans allowed orientations (preferring front-facing upright_EW for plates on both racks) and picks
 * the best valid spot. For upright plates, prefers the highest prong-support score (e.g. straddling
 * the two center prong lines on the top rack) in deterministic row-major (z asc, x asc) order so
 * multiple tapped plates stack front-to-back like a deck of cards.
 */
export function pickTapPlaceAnchor(
  item: DishItem,
  preferredOrientationId: string,
  rack: RackGridSpec,
  placements: readonly GridPlacement[],
  itemMap: ReadonlyMap<string, DishItem>,
): AutoPlacePick | null {
  const isPlate = item.archetype === "smallPlate" || item.archetype === "dinnerPlate";
  const primary = isPlate
    ? preferredOrientationForRack(item.archetype, rack.id, preferredOrientationId)
    : preferredOrientationId;
  const allOrients = FOOTPRINTS[item.archetype].map((f) => f.orientationId);
  const ordered = [primary, ...allOrients.filter((id) => id !== primary)];

  for (const orientId of ordered) {
    const anchors = validAnchorsFor(item, orientId, rack, placements, itemMap);
    if (anchors.length === 0) continue;
    const plain = anchors.filter((a) => !a.hostItemId && !a.nestedGuestIds?.length);
    if (isPlate && plain.length > 0) {
      const fp = getFootprint(item.archetype, orientId);
      const minDx = Math.min(...fp.cells.map((c) => c.dx));
      const maxDx = Math.max(...fp.cells.map((c) => c.dx));
      const centerOffsetX = (minDx + maxDx + 1) / 2;
      const ranked = [...plain].sort((a, b) => {
        const sa = prongSupportScore(item.archetype, orientId, a.x, a.z, rack);
        const sb = prongSupportScore(item.archetype, orientId, b.x, b.z, rack);
        if (sa !== sb) return sb - sa;
        if (a.z !== b.z) return a.z - b.z;
        const da = Math.abs(a.x + centerOffsetX - rack.cols / 2);
        const db = Math.abs(b.x + centerOffsetX - rack.cols / 2);
        if (Math.abs(da - db) > 0.01) return da - db;
        return a.x - b.x;
      });
      return { orientationId: orientId, anchor: ranked[0] };
    }
    const sorted = [...anchors].sort((a, b) => (a.z !== b.z ? a.z - b.z : a.x - b.x));
    return { orientationId: orientId, anchor: plain[0] ?? sorted[0] };
  }
  return null;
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
  _placedItem: DishItem,
  _remainingItems: readonly DishItem[],
): string | null {
  // Playtest rule: NEVER auto-select a dish after placement.
  // The sink inventory tray is always visible below so the player picks or drags the next dish themselves.
  return null;
}

export const DRAG_THRESHOLD_PX = 7;

export function exceededDragThreshold(
  startX: number,
  startY: number,
  curX: number,
  curY: number,
  thresholdPx: number = DRAG_THRESHOLD_PX,
): boolean {
  const dx = curX - startX;
  const dy = curY - startY;
  return dx * dx + dy * dy >= thresholdPx * thresholdPx;
}

export interface DragOrigin {
  readonly itemId: string;
  readonly source: "rack" | "inventory";
  /** Snapshot of placements before lifting from the rack, used to snap back on invalid drop. */
  readonly previousPlacements?: readonly GridPlacement[];
  readonly originalPlacement?: GridPlacement;
}

/** Remove an item and any guests nested inside it (transitively). */
export function removeWithNestedGuests(
  placements: readonly GridPlacement[],
  itemId: string,
): GridPlacement[] {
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
  return placements.filter((p) => !toRemove.has(p.itemId));
}

/** Live invalid-drop reason while hovering/dragging over a cell that has no valid anchor. */
export function resolveLiveDragReason(
  item: DishItem | null,
  orientationId: string | null,
  rack: RackGridSpec,
  hoverCell: { x: number; z: number } | null,
  placements: readonly GridPlacement[],
  itemMap: ReadonlyMap<string, DishItem>,
  validAnchors: readonly ValidAnchor[],
): { code: DropErrorCode; reason: string } | null {
  if (!item || !orientationId || !hoverCell) return null;
  const resolved = resolveTapAnchor(hoverCell.x, hoverCell.z, item, orientationId, validAnchors);
  if (resolved) return null;
  const check = validatePlacement(item, orientationId, rack, hoverCell.x, hoverCell.z, placements, itemMap);
  if (check.ok) return { code: "OVERLAP", reason: "Doesn't fit here" };
  return { code: check.code, reason: check.reason };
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
  dragOrigin: DragOrigin | null;
  dragOverTray: boolean;
  liveDragReason: { code: DropErrorCode; reason: string } | null;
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
  setSelectedOrientation: (orientationId: string, opts?: { quiet?: boolean }) => void;
  tickOrientationSnap: () => void;
  selectInventoryItem: (itemId: string) => void;
  clearSelection: () => void;
  setInventoryExpanded: (expanded: boolean) => void;
  setSettingsOpen: (open: boolean) => void;
  updateSettings: (patch: Partial<GridGameSettings>) => void;
  setHoverCell: (cell: { x: number; z: number } | null) => void;
  /**
   * Where the selected (unplaced) dish currently sits while its orientation is being edited.
   * Orientation changes keep this anchor; dragging the ghost while the wheel is open moves it.
   */
  editAnchor: { itemId: string; x: number; z: number } | null;
  setEditAnchor: (cell: { x: number; z: number } | null) => void;
  /**
   * "Set" on the orientation panel: place the selected dish exactly at its edit anchor
   * in the current orientation, then close the panel. Returns false (and changes nothing)
   * when that spot is invalid for the current orientation.
   */
  commitEditPlacement: () => boolean;
  setDraggingItemId: (itemId: string | null) => void;
  beginDragPlacedItem: (itemId: string) => void;
  beginDragInventoryItem: (itemId: string) => void;
  finishDragAtCell: (x: number, z: number) => boolean;
  setDragOverTray: (over: boolean) => void;
  finishDragToTray: () => void;
  finishDragOffRack: () => void;
  tryPlaceAtCell: (x: number, z: number, overrideItemId?: string) => boolean;
  tapPlaceFromTray: (itemId: string) => boolean;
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
  const [editAnchor, setEditAnchorState] = useState<{ itemId: string; x: number; z: number } | null>(null);
  const [draggingItemId, setDraggingItemId] = useState<string | null>(null);
  const [dragOrigin, setDragOrigin] = useState<DragOrigin | null>(null);
  const [dragOverTray, setDragOverTray] = useState<boolean>(false);
  const dragOriginRef = useRef<DragOrigin | null>(null);
  const updateDragOrigin = useCallback((origin: DragOrigin | null) => {
    dragOriginRef.current = origin;
    setDragOrigin(origin);
  }, []);
  const [lastScore, setLastScore] = useState<GridScoreBreakdown | null>(null);

  const timersRef = useRef<number[]>([]);

  const schedule = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  useEffect(() => {
    sfx.setMuted(!settings.soundEnabled);
    music.setMusicEnabled(settings.musicEnabled);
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

  const liveDragReason = useMemo(() => {
    if (phase !== "overhead" || !draggingItemId || !hoverCell) return null;
    return resolveLiveDragReason(
      selectedItem,
      selectedOrientationId,
      racks[activeRack],
      hoverCell,
      placements,
      itemMap,
      validAnchors,
    );
  }, [phase, draggingItemId, hoverCell, selectedItem, selectedOrientationId, racks, activeRack, placements, itemMap, validAnchors]);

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

  const pulloutTimerRef = useRef<number | null>(null);

  const dismissInventoryIntro = useCallback(() => {
    sfx.playClick();
    setActiveRack("top");
    setBlockedFeedback(null);
    setHoverCell(null);
    setInventoryExpanded(false);
    setPhase("pullout");
    if (pulloutTimerRef.current !== null) {
      window.clearTimeout(pulloutTimerRef.current);
    }
    pulloutTimerRef.current = window.setTimeout(() => {
      pulloutTimerRef.current = null;
      setPhase((cur) => (cur === "pullout" ? "overhead" : cur));
    }, 920);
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
    updateDragOrigin(null);
    setPhase("front");
  }, [updateDragOrigin]);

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
    }, 440);
    schedule(() => {
      setSwappingRack(false);
      setSwapTargetRack(null);
    }, 960);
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

  /** Light tick + haptic when the orientation wheel settles on an item. */
  const tickOrientationSnap = useCallback(() => {
    sfx.playClick();
    vibrate(8);
  }, [vibrate]);

  /** Pick one orientation of the selected dish directly (wheel, number key, or arrow keys). */
  const setSelectedOrientation = useCallback(
    (orientationId: string, opts?: { quiet?: boolean }) => {
      if (!selectedItem) return;
      if (!FOOTPRINTS[selectedItem.archetype].some((f) => f.orientationId === orientationId)) return;
      const current = orientations[selectedItem.id] ?? defaultOrientationId(selectedItem.archetype);
      if (current === orientationId) return;
      // Wheel scrolling updates live as items pass the middle; it ticks once on settle instead.
      if (!opts?.quiet) {
        sfx.playClick();
        vibrate(10);
      }
      setOrientations((prev) => ({ ...prev, [selectedItem.id]: orientationId }));
      setBlockedFeedback(null);
    },
    [selectedItem, orientations, vibrate],
  );

  /**
   * Long-press on a Dirty Dishes table dish: select it without placing it, so the
   * player can choose an orientation first. A plain tap still auto-places.
   */
  const selectInventoryItem = useCallback(
    (itemId: string) => {
      if (swappingRack || placedIds.has(itemId)) return;
      const item = itemMap.get(itemId);
      if (!item) return;
      if (item.archetype === "smallPlate" || item.archetype === "dinnerPlate") {
        const aligned = preferredOrientationForRack(item.archetype, activeRack);
        setOrientations((prev) => (prev[itemId] === aligned ? prev : { ...prev, [itemId]: aligned }));
      }
      sfx.playClick();
      vibrate(12);
      setSelectedItemId(itemId);
      setBlockedFeedback(null);
      setHoverCell(null);
      // Start the edit at the spot the always-on ghost would show, then keep that spot
      // while the player cycles orientations.
      const aligned =
        item.archetype === "smallPlate" || item.archetype === "dinnerPlate"
          ? preferredOrientationForRack(item.archetype, activeRack)
          : orientations[itemId] ?? defaultOrientationId(item.archetype);
      const start = pickIdleGhostPreview(item, aligned, racks[activeRack], placements, itemMap);
      setEditAnchorState({ itemId, x: start.x, z: start.z });
    },
    [swappingRack, placedIds, itemMap, activeRack, vibrate, orientations, racks, placements],
  );

  /** Put the selected dish back down without placing it (✕ on the orientation panel, or Esc). */
  const setEditAnchor = useCallback(
    (cell: { x: number; z: number } | null) => {
      if (!cell) {
        setEditAnchorState(null);
        return;
      }
      if (!selectedItemId) return;
      setEditAnchorState({ itemId: selectedItemId, x: cell.x, z: cell.z });
    },
    [selectedItemId],
  );

  const commitEditPlacement = useCallback((): boolean => {
    if (swappingRack || !selectedItemId) return false;
    const item = itemMap.get(selectedItemId);
    if (!item || placedIds.has(item.id)) return false;
    const orientId = orientations[item.id] ?? defaultOrientationId(item.archetype);
    const anchor = editAnchor && editAnchor.itemId === item.id ? editAnchor : null;
    const result = placementAtAnchor(item, orientId, racks[activeRack], anchor, placements, itemMap);
    if (!result) return false;
    // Same bookkeeping as a normal placement: undo snapshot, nesting adoption, sound, haptics.
    const adoptedSet = result.nestedGuestIds.length ? new Set(result.nestedGuestIds) : null;
    const basePlacements = adoptedSet
      ? placements.map((p) => (adoptedSet.has(p.itemId) ? { ...p, hostItemId: item.id } : p))
      : placements;
    setUndoStack((prev) => [...prev, placements]);
    setPlacements([...basePlacements, result.placement]);
    setSelectedItemId(null);
    setEditAnchorState(null);
    setBlockedFeedback(null);
    setHoverCell(null);
    setDraggingItemId(null);
    if (result.placement.hostItemId || result.nestedGuestIds.length) sfx.playNest();
    else sfx.playPlace(item.archetype === "saucepan");
    vibrate(15);
    return true;
  }, [swappingRack, selectedItemId, itemMap, placedIds, orientations, editAnchor, racks, activeRack, placements, vibrate]);

  const clearSelection = useCallback(() => {
    sfx.playClick();
    setSelectedItemId(null);
    setBlockedFeedback(null);
    setHoverCell(null);
  }, []);

  const updateSettings = useCallback((patch: Partial<GridGameSettings>) => {
    sfx.playClick();
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const tryPlaceAtCell = useCallback(
    (x: number, z: number, overrideItemId?: string): boolean => {
      if (swappingRack) return false;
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
        const adoptedSet = resolved.nestedGuestIds?.length ? new Set(resolved.nestedGuestIds) : null;
        const basePlacements = adoptedSet
          ? placements.map((p) => (adoptedSet.has(p.itemId) ? { ...p, hostItemId: item.id } : p))
          : placements;
        const nextPlacements = [...basePlacements, nextPlacement];
        setUndoStack((prev) => [...prev, placements]);
        setPlacements(nextPlacements);
        setBlockedFeedback(null);
        setHoverCell(null);
        setDraggingItemId(null);
        if (resolved.hostItemId || resolved.nestedGuestIds?.length) sfx.playNest(); else sfx.playPlace(item.archetype === "saucepan");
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
      swappingRack,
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

  const tapPlaceFromTray = useCallback(
    (itemId: string): boolean => {
      if (swappingRack) return false;
      if (placedIds.has(itemId)) return false;
      const item = itemMap.get(itemId);
      if (!item) return false;

      const preferredOrient = orientations[item.id] ?? defaultOrientationId(item.archetype);
      const rack = racks[activeRack];
      const pick = pickTapPlaceAnchor(item, preferredOrient, rack, placements, itemMap);

      if (pick) {
        const nextPlacement: GridPlacement = {
          itemId: item.id,
          rack: activeRack,
          x: pick.anchor.x,
          z: pick.anchor.z,
          orientationId: pick.orientationId,
          ...(pick.anchor.hostItemId ? { hostItemId: pick.anchor.hostItemId } : {}),
        };
        const adoptedSet = pick.anchor.nestedGuestIds?.length
          ? new Set(pick.anchor.nestedGuestIds)
          : null;
        const basePlacements = adoptedSet
          ? placements.map((p) => (adoptedSet.has(p.itemId) ? { ...p, hostItemId: item.id } : p))
          : placements;
        const nextPlacements = [...basePlacements, nextPlacement];

        if (pick.orientationId !== preferredOrient) {
          setOrientations((prev) => ({ ...prev, [item.id]: pick.orientationId }));
        }
        setUndoStack((prev) => [...prev, placements]);
        setPlacements(nextPlacements);
        setSelectedItemId(null);
        setBlockedFeedback(null);
        setHoverCell(null);
        setDraggingItemId(null);
        if (pick.anchor.hostItemId || pick.anchor.nestedGuestIds?.length) {
          sfx.playNest();
        } else {
          sfx.playPlace(item.archetype === "saucepan");
        }
        vibrate(15);
        return true;
      }

      // No valid spot on the currently showing rack -> show short reason pill
      const fp = getFootprint(item.archetype, preferredOrient);
      const wrongRack = !fp.allowedRacks.includes(activeRack);
      const code: DropErrorCode = wrongRack ? "WRONG_RACK" : "OVERLAP";
      const reason = wrongRack
        ? fp.allowedRacks[0] === "bottom"
          ? "Bottom rack only"
          : "Top rack only"
        : activeRack === "top"
          ? "No room on Top rack"
          : "No room on Bottom rack";

      const feedback: BlockedFeedback = {
        code,
        reason,
        rack: activeRack,
        x: Math.floor(rack.cols / 2),
        z: Math.floor(rack.rows / 2),
        itemId: item.id,
        orientationId: preferredOrient,
        ts: Date.now(),
      };
      setSelectedItemId(null);
      setBlockedFeedback(feedback);
      sfx.playThud(false);
      vibrate([25, 30, 25]);
      const ts = feedback.ts;
      schedule(() => {
        setBlockedFeedback((cur) => (cur && cur.ts === ts ? null : cur));
      }, 2200);
      return false;
    },
    [swappingRack, placedIds, itemMap, orientations, racks, activeRack, placements, schedule, vibrate],
  );

  const pickupPlacedItem = useCallback(
    (itemId: string) => {
      if (swappingRack) return;
      if (!placedIds.has(itemId)) return;
      sfx.playClick();
      vibrate(10);
      setUndoStack((prev) => [...prev, placements]);
      const orig = placements.find((p) => p.itemId === itemId);
      setPlacements((prev) => removeWithNestedGuests(prev, itemId));
      setSelectedItemId(itemId);
      // Keep the dish where it was placed while its orientation is edited.
      setEditAnchorState(orig ? { itemId, x: orig.x, z: orig.z } : null);
      setBlockedFeedback(null);
      setInventoryExpanded(false);
    },
    [swappingRack, placedIds, placements, vibrate],
  );

  const beginDragPlacedItem = useCallback(
    (itemId: string) => {
      const orig = placements.find((p) => p.itemId === itemId);
      if (!orig) return;
      const snapshot = placements;
      sfx.playClick();
      vibrate(10);
      updateDragOrigin({
        itemId,
        source: "rack",
        previousPlacements: snapshot,
        originalPlacement: orig,
      });
      setOrientations((prev) => ({ ...prev, [itemId]: orig.orientationId }));
      setPlacements(removeWithNestedGuests(snapshot, itemId));
      setSelectedItemId(itemId);
      setDraggingItemId(itemId);
      setBlockedFeedback(null);
      setInventoryExpanded(false);
    },
    [placements, updateDragOrigin, vibrate],
  );

  const beginDragInventoryItem = useCallback(
    (itemId: string) => {
      if (placedIds.has(itemId)) return;
      const item = itemMap.get(itemId);
      if (item && (item.archetype === "smallPlate" || item.archetype === "dinnerPlate")) {
        const aligned = preferredOrientationForRack(item.archetype, activeRack);
        setOrientations((prev) => (prev[itemId] === aligned ? prev : { ...prev, [itemId]: aligned }));
      }
      sfx.playClick();
      vibrate(10);
      updateDragOrigin({ itemId, source: "inventory" });
      setSelectedItemId(itemId);
      setDraggingItemId(itemId);
      setBlockedFeedback(null);
      setInventoryExpanded(false);
    },
    [placedIds, itemMap, activeRack, updateDragOrigin, vibrate],
  );

  const finishDragAtCell = useCallback(
    (x: number, z: number): boolean => {
      const origin = dragOriginRef.current;
      const targetId = origin?.itemId ?? draggingItemId ?? selectedItemId;
      if (!targetId) {
        setDraggingItemId(null);
        updateDragOrigin(null);
        setHoverCell(null);
        return false;
      }
      const item = itemMap.get(targetId);
      if (!item) {
        setDraggingItemId(null);
        updateDragOrigin(null);
        setHoverCell(null);
        return false;
      }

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
        const adoptedSet = resolved.nestedGuestIds?.length ? new Set(resolved.nestedGuestIds) : null;
        const basePlacements = adoptedSet
          ? placements.map((p) => (adoptedSet.has(p.itemId) ? { ...p, hostItemId: item.id } : p))
          : placements;
        const nextPlacements = [...basePlacements, nextPlacement];
        const orig = origin?.originalPlacement;
        const actuallyChanged =
          !orig ||
          orig.rack !== nextPlacement.rack ||
          orig.x !== nextPlacement.x ||
          orig.z !== nextPlacement.z ||
          orig.orientationId !== nextPlacement.orientationId ||
          orig.hostItemId !== nextPlacement.hostItemId;

        if (actuallyChanged) {
          setUndoStack((prev) => [...prev, origin?.previousPlacements ?? placements]);
        }
        setPlacements(nextPlacements);
        setBlockedFeedback(null);
        setHoverCell(null);
        setDraggingItemId(null);
        updateDragOrigin(null);
        if (resolved.hostItemId || resolved.nestedGuestIds?.length) sfx.playNest();
        else sfx.playPlace(item.archetype === "saucepan");
        vibrate(15);

        setSelectedItemId(null);
        setDragOverTray(false);
        return true;
      }

      // Invalid drop! Show reason pill + wobble, and snap back to original slot (or inventory)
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

      if (origin?.source === "rack" && origin.previousPlacements) {
        setPlacements(origin.previousPlacements);
      }
      setSelectedItemId(null);
      setDragOverTray(false);
      setHoverCell(null);
      setDraggingItemId(null);
      updateDragOrigin(null);
      return false;
    },
    [
      draggingItemId,
      selectedItemId,
      itemMap,
      orientations,
      racks,
      activeRack,
      placements,
      placedIds,
      level.items,
      schedule,
      updateDragOrigin,
      vibrate,
    ],
  );

  const finishDragToTray = useCallback(() => {
    const origin = dragOriginRef.current;
    if (origin?.source === "rack" && origin.previousPlacements) {
      // Dragged a placed dish back onto the sink tray -> return it to dirty dishes!
      setUndoStack((prev) => [...prev, origin.previousPlacements!]);
      sfx.playClick();
      vibrate(10);
    }
    setSelectedItemId(null);
    setDragOverTray(false);
    setHoverCell(null);
    setDraggingItemId(null);
    updateDragOrigin(null);
  }, [updateDragOrigin, vibrate]);

  const finishDragOffRack = useCallback(() => {
    const origin = dragOriginRef.current;
    if (origin?.source === "rack" && origin.previousPlacements) {
      // Released outside both the rack and the sink tray -> snap back to original slot
      setPlacements(origin.previousPlacements);
    }
    setSelectedItemId(null);
    setDragOverTray(false);
    setHoverCell(null);
    setDraggingItemId(null);
    updateDragOrigin(null);
  }, [updateDragOrigin]);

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
    dragOrigin,
    dragOverTray,
    liveDragReason,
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
    setSelectedOrientation,
    tickOrientationSnap,
    editAnchor,
    setEditAnchor,
    commitEditPlacement,
    selectInventoryItem,
    clearSelection,
    setInventoryExpanded,
    setSettingsOpen,
    updateSettings,
    setHoverCell,
    setDraggingItemId,
    setDragOverTray,
    beginDragPlacedItem,
    beginDragInventoryItem,
    finishDragAtCell,
    finishDragToTray,
    finishDragOffRack,
    tryPlaceAtCell,
    tapPlaceFromTray,
    pickupPlacedItem,
    undo,
    resetLevel,
    requestStartWash,
    cancelEarlyWash,
    confirmStartWash: runWashCycle,
    keepTweaking,
  };
}
