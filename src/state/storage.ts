import type { Rank } from "../engine";

export interface LevelProgress {
  bestDadScore: number;
  bestMultiplier: number;
  bestTotalScore: number;
  bestRank: Rank;
  completedAt: string;
}

export interface SavedState {
  levels: Record<string, LevelProgress>;
  muted: boolean;
}

const STORAGE_KEY = "dad-mode-game:v1";

const DEFAULT_STATE: SavedState = {
  levels: {},
  muted: false,
};

export function loadSavedState(): SavedState {
  if (typeof window === "undefined") return { ...DEFAULT_STATE, levels: {} };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_STATE, levels: {} };
    const parsed = JSON.parse(raw) as Partial<SavedState>;
    return {
      levels: parsed.levels && typeof parsed.levels === "object" ? parsed.levels : {},
      muted: Boolean(parsed.muted),
    };
  } catch {
    return { ...DEFAULT_STATE, levels: {} };
  }
}

export function saveLevelResult(
  levelId: string,
  dadScore: number,
  multiplier: number,
  totalScore: number,
  rank: Rank,
): SavedState {
  const cur = loadSavedState();
  const prev = cur.levels[levelId];
  if (!prev || dadScore > prev.bestDadScore || totalScore > prev.bestTotalScore) {
    cur.levels[levelId] = {
      bestDadScore: Math.max(dadScore, prev?.bestDadScore ?? 0),
      bestMultiplier: Math.max(multiplier, prev?.bestMultiplier ?? 0),
      bestTotalScore: Math.max(totalScore, prev?.bestTotalScore ?? 0),
      bestRank: !prev || dadScore >= prev.bestDadScore ? rank : prev.bestRank,
      completedAt: new Date().toISOString(),
    };
  }
  persist(cur);
  return cur;
}

export function saveMutePreference(muted: boolean): SavedState {
  const cur = loadSavedState();
  cur.muted = muted;
  persist(cur);
  return cur;
}

function persist(state: SavedState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota / private browsing errors
  }
}
