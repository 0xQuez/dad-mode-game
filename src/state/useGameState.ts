import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  DISHWASHER,
  LEVELS,
  Load,
  defaultOrientation,
  type ItemArchetype,
  type LevelSpec,
  type PlacementRequest,
  type PlacementResult,
  type RackId,
  type ScoreBreakdown,
} from "../engine";
import {
  isMetalArchetype,
  rotateOrientation,
  suggestedRack,
  tiltOrientation,
} from "./orientations";
import {
  loadSavedState,
  saveLevelResult,
  saveMutePreference,
  type SavedState,
} from "./storage";
import {
  playClick,
  playNest,
  playPlace,
  playThud,
  playWashSuccess,
  setMuted,
} from "../audio/sfx";

export type CameraPreset = "threeQuarter" | "top" | "side";
export type WashPhase = "idle" | "washing" | "jammed" | "done";

export interface ActiveSelection {
  itemId: string;
  archetype: ItemArchetype;
  orientation: string;
  rack: RackId;
  x: number;
  z: number;
  wasPlaced: boolean;
}

export interface PlacedVisual {
  req: PlacementRequest;
  result: PlacementResult;
  archetype: ItemArchetype;
}

function findInitialSpot(
  load: Load,
  itemId: string,
  archetype: ItemArchetype,
  orientation: string,
  rack: RackId,
): { x: number; z: number } {
  if (archetype === "silverware" && rack === "bottom") {
    const b = DISHWASHER.basket;
    const bx = (b.minX + b.maxX) / 2;
    for (const bz of [-8, 8, 0, -14, 14]) {
      const r = load.preview({ itemId, orientation, rack, x: bx, z: bz });
      if (r.ok && !r.sprayWandBlocked) return { x: bx, z: bz };
    }
  }
  const center = load.preview({ itemId, orientation, rack, x: 0, z: -2 });
  if (center.ok && !center.sprayWandBlocked) return { x: 0, z: -2 };
  const rackSpec = DISHWASHER.racks[rack];
  let fallback: { x: number; z: number } | null = null;
  for (let z = rackSpec.minZ + 3; z <= rackSpec.maxZ - 3; z += 4) {
    for (let x = rackSpec.minX + 3; x <= rackSpec.maxX - 3; x += 4) {
      const r = load.preview({ itemId, orientation, rack, x, z });
      if (r.ok && !r.sprayWandBlocked) return { x, z };
      if (r.ok && !fallback) fallback = { x, z };
    }
  }
  return fallback ?? { x: 0, z: 0 };
}


/**
 * After Rotate / Tilt / rack switch, keep the ghost where it is if that spot is
 * still valid. If the new pose or rack makes it invalid (e.g. a mouth-up saucepan
 * whose raised handle only fits along part of the bottom rack, or cannot fit the
 * top rack at all), slide it to the nearest valid spot, preferring spots that keep
 * the spray wand clear. When nothing on this rack fits, stay put so the red
 * "Outside rack" ghost explains why Place is disabled.
 */
function keepOrNudge(
  load: Load,
  sel: ActiveSelection,
): { x: number; z: number } {
  const here = load.preview({ itemId: sel.itemId, orientation: sel.orientation, rack: sel.rack, x: sel.x, z: sel.z });
  if (here.ok) return { x: sel.x, z: sel.z };
  const rack = DISHWASHER.racks[sel.rack];
  const step = 1.25;
  let best: { x: number; z: number; d: number } | null = null;
  let bestBlocked: { x: number; z: number; d: number } | null = null;
  for (let z = rack.minZ; z <= rack.maxZ; z += step) {
    for (let x = rack.minX; x <= rack.maxX; x += step) {
      const r = load.preview({ itemId: sel.itemId, orientation: sel.orientation, rack: sel.rack, x, z });
      if (!r.ok) continue;
      const d = (x - sel.x) ** 2 + (z - sel.z) ** 2;
      if (!r.sprayWandBlocked) {
        if (!best || d < best.d) best = { x, z, d };
      } else if (!bestBlocked || d < bestBlocked.d) {
        bestBlocked = { x, z, d };
      }
    }
  }
  const pick = best ?? bestBlocked;
  return pick ? { x: pick.x, z: pick.z } : { x: sel.x, z: sel.z };
}

export function useGameState() {
  const [saved, setSaved] = useState<SavedState>(() => {
    const s = loadSavedState();
    setMuted(s.muted);
    return s;
  });

  const [levelIndex, setLevelIndex] = useState(0);
  const level: LevelSpec = LEVELS[levelIndex];

  const [placements, setPlacements] = useState<PlacementRequest[]>([]);
  const [history, setHistory] = useState<PlacementRequest[][]>([]);
  const [activeRack, setActiveRack] = useState<RackId>("bottom");
  const [selection, setSelection] = useState<ActiveSelection | null>(null);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>("threeQuarter");
  const [cameraTrigger, setCameraTrigger] = useState(0);
  const [voxelXRay, setVoxelXRay] = useState(false);
  const [washPhase, setWashPhase] = useState<WashPhase>("idle");
  const [washResult, setWashResult] = useState<ScoreBreakdown | null>(null);
  const [levelDrawerOpen, setLevelDrawerOpen] = useState(false);
  const washTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (washTimerRef.current !== null) window.clearTimeout(washTimerRef.current);
    };
  }, []);

  const { load, placedVisuals, liveScore } = useMemo(() => {
    const l = Load.forLevel(level);
    const visuals: PlacedVisual[] = [];
    for (const req of placements) {
      const res = l.place(req);
      if (res.ok && res.archetype) {
        visuals.push({ req, result: res, archetype: res.archetype });
      }
    }
    return { load: l, placedVisuals: visuals, liveScore: l.score() };
  }, [level, placements]);

  const placedMap = useMemo(() => {
    const m = new Map<string, PlacedVisual>();
    for (const v of placedVisuals) m.set(v.req.itemId, v);
    return m;
  }, [placedVisuals]);

  const ghostPreview: PlacementResult | null = useMemo(() => {
    if (!selection) return null;
    return load.preview({
      itemId: selection.itemId,
      orientation: selection.orientation,
      rack: selection.rack,
      x: selection.x,
      z: selection.z,
    });
  }, [load, selection]);

  const clearWashTimer = useCallback(() => {
    if (washTimerRef.current !== null) {
      window.clearTimeout(washTimerRef.current);
      washTimerRef.current = null;
    }
  }, []);

  const selectLevel = useCallback(
    (idx: number) => {
      clearWashTimer();
      const clamped = Math.max(0, Math.min(LEVELS.length - 1, idx));
      setLevelIndex(clamped);
      setPlacements([]);
      setHistory([]);
      setSelection(null);
      setActiveRack("bottom");
      setWashPhase("idle");
      setWashResult(null);
      setLevelDrawerOpen(false);
      playClick();
    },
    [clearWashTimer],
  );

  const selectItem = useCallback(
    (itemId: string) => {
      if (washPhase === "washing") return;
      if (washPhase !== "idle") {
        setWashPhase("idle");
        setWashResult(null);
      }
      const spec = level.items.find((i) => i.id === itemId);
      if (!spec) return;
      const existing = placedMap.get(itemId);
      playClick();
      if (existing) {
        setActiveRack(existing.req.rack);
        setSelection({
          itemId,
          archetype: spec.archetype,
          orientation: existing.req.orientation,
          rack: existing.req.rack,
          x: existing.req.x,
          z: existing.req.z,
          wasPlaced: true,
        });
      } else {
        const rack = suggestedRack(spec.archetype);
        const orientation = defaultOrientation(spec.archetype);
        const spot = findInitialSpot(load, itemId, spec.archetype, orientation, rack);
        setActiveRack(rack);
        setSelection({
          itemId,
          archetype: spec.archetype,
          orientation,
          rack,
          x: spot.x,
          z: spot.z,
          wasPlaced: false,
        });
      }
    },
    [level.items, load, placedMap, washPhase],
  );

  const moveGhost = useCallback((x: number, z: number) => {
    setSelection((cur) => {
      if (!cur) return null;
      const r = DISHWASHER.racks[cur.rack];
      const cx = Math.max(r.minX, Math.min(r.maxX, x));
      const cz = Math.max(r.minZ, Math.min(r.maxZ, z));
      return { ...cur, x: Math.round(cx * 4) / 4, z: Math.round(cz * 4) / 4 };
    });
  }, []);

  const rotateSelected = useCallback(() => {
    setSelection((cur) => {
      if (!cur) return null;
      playClick();
      const next = { ...cur, orientation: rotateOrientation(cur.archetype, cur.orientation) };
      return { ...next, ...keepOrNudge(load, next) };
    });
  }, [load]);

  const tiltSelected = useCallback(() => {
    setSelection((cur) => {
      if (!cur) return null;
      playClick();
      const next = { ...cur, orientation: tiltOrientation(cur.archetype, cur.orientation) };
      return { ...next, ...keepOrNudge(load, next) };
    });
  }, [load]);

  const switchRack = useCallback((next?: RackId) => {
    playClick();
    setActiveRack((curRack) => {
      const target = next ?? (curRack === "bottom" ? "top" : "bottom");
      setSelection((curSel) => {
        if (!curSel) return null;
        const next = { ...curSel, rack: target };
        return { ...next, ...keepOrNudge(load, next) };
      });
      return target;
    });
  }, [load]);

  const confirmPlace = useCallback(() => {
    if (!selection || !ghostPreview) return;
    if (!ghostPreview.ok) {
      playThud(false);
      return;
    }
    const req: PlacementRequest = {
      itemId: selection.itemId,
      orientation: selection.orientation,
      rack: selection.rack,
      x: selection.x,
      z: selection.z,
    };
    setHistory((h) => [...h.slice(-24), placements]);
    setPlacements((prev) => [...prev.filter((p) => p.itemId !== req.itemId), req]);
    if (ghostPreview.sprayWandBlocked) {
      playThud(false);
    } else if (ghostPreview.nestedIn || ghostPreview.hosts.length > 0) {
      playNest();
    } else {
      playPlace(isMetalArchetype(selection.archetype));
    }
    setSelection(null);
  }, [ghostPreview, placements, selection]);

  const removeSelected = useCallback(() => {
    if (!selection) return;
    if (selection.wasPlaced) {
      setHistory((h) => [...h.slice(-24), placements]);
      setPlacements((prev) => prev.filter((p) => p.itemId !== selection.itemId));
    }
    playClick();
    setSelection(null);
  }, [placements, selection]);

  const cancelSelection = useCallback(() => {
    if (!selection) return;
    playClick();
    setSelection(null);
  }, [selection]);

  const undo = useCallback(() => {
    if (history.length === 0 || washPhase === "washing") return;
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setPlacements(prev);
    setSelection(null);
    setWashPhase("idle");
    setWashResult(null);
    playClick();
  }, [history, washPhase]);

  const resetLevel = useCallback(() => {
    clearWashTimer();
    if (placements.length > 0) {
      setHistory((h) => [...h.slice(-24), placements]);
    }
    setPlacements([]);
    setSelection(null);
    setWashPhase("idle");
    setWashResult(null);
    playClick();
  }, [clearWashTimer, placements]);

  const startWash = useCallback(() => {
    if (washPhase === "washing") return;
    setSelection(null);
    const result = load.startWash();
    if (!result.complete) {
      playThud(false);
      setWashResult(result);
      setWashPhase("done");
      return;
    }
    playClick();
    setWashPhase("washing");
    setWashResult(null);
    clearWashTimer();
    washTimerRef.current = window.setTimeout(() => {
      washTimerRef.current = null;
      setWashResult(result);
      if (result.sprayWandBlocked) {
        setWashPhase("jammed");
        playThud(true);
      } else {
        setWashPhase("done");
        playWashSuccess(result.tier === "dad-approved");
        const nextSaved = saveLevelResult(
          level.id,
          result.dadScore,
          result.multiplier,
          result.totalScore,
          result.rank,
        );
        setSaved(nextSaved);
      }
    }, 950);
  }, [clearWashTimer, level.id, load, washPhase]);

  const dismissWashModal = useCallback(() => {
    playClick();
    setWashPhase("idle");
    setWashResult(null);
  }, []);

  const chooseCameraPreset = useCallback((preset: CameraPreset) => {
    playClick();
    setCameraPreset(preset);
    setCameraTrigger((t) => t + 1);
  }, []);

  const toggleVoxelXRay = useCallback(() => {
    playClick();
    setVoxelXRay((v) => !v);
  }, []);

  const toggleMute = useCallback(() => {
    setSaved((cur) => {
      const nextMuted = !cur.muted;
      setMuted(nextMuted);
      if (!nextMuted) playClick();
      return saveMutePreference(nextMuted);
    });
  }, []);

  const anySprayBlocked =
    liveScore.sprayWandBlocked || Boolean(ghostPreview?.ok && ghostPreview.sprayWandBlocked);

  return {
    level,
    levelIndex,
    levels: LEVELS,
    saved,
    load,
    placements,
    placedVisuals,
    placedMap,
    liveScore,
    activeRack,
    selection,
    ghostPreview,
    cameraPreset,
    cameraTrigger,
    voxelXRay,
    washPhase,
    washResult,
    levelDrawerOpen,
    setLevelDrawerOpen,
    anySprayBlocked,
    canUndo: history.length > 0,
    selectLevel,
    selectItem,
    moveGhost,
    rotateSelected,
    tiltSelected,
    switchRack,
    confirmPlace,
    removeSelected,
    cancelSelection,
    undo,
    resetLevel,
    startWash,
    dismissWashModal,
    chooseCameraPreset,
    toggleVoxelXRay,
    toggleMute,
  };
}
