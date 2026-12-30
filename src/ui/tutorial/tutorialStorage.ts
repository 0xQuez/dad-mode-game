/** Same localStorage family as grid progress and settings. */
export const TUTORIAL_SEEN_KEY = "dad-mode-grid-tutorial-v1";

export interface TutorialSeenState {
  readonly seen: boolean;
}

function readStorage(): Storage | null {
  try {
    if (typeof localStorage === "undefined") return null;
    return localStorage;
  } catch {
    return null;
  }
}

export function loadTutorialSeen(storage: Pick<Storage, "getItem"> | null = readStorage()): boolean {
  if (!storage) return false;
  try {
    const raw = storage.getItem(TUTORIAL_SEEN_KEY);
    if (!raw) return false;
    if (raw === "1" || raw === "true") return true;
    const parsed = JSON.parse(raw) as Partial<TutorialSeenState>;
    return parsed.seen === true;
  } catch {
    return false;
  }
}

export function saveTutorialSeen(
  storage: Pick<Storage, "setItem"> | null = readStorage(),
): TutorialSeenState {
  const state: TutorialSeenState = { seen: true };
  if (!storage) return state;
  try {
    storage.setItem(TUTORIAL_SEEN_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota / private browsing errors, matching the rest of the game.
  }
  return state;
}

/** First time someone starts a level, intercept and show the tutorial. */
export function shouldOpenTutorialOnLevelStart(seen: boolean): boolean {
  return !seen;
}
