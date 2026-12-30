import { describe, expect, it } from "vitest";
// Vitest runs in Node; the app tsconfig does not include Node types.
// @ts-ignore -- CSS ?raw imports resolve to an empty string in this Vitest setup.
import { readFileSync } from "node:fs";
import {
  HOW_TO_PLAY_LABEL,
  TUTORIAL_CARD_IDS,
  TUTORIAL_CARDS,
  TUTORIAL_FINISH_LABEL,
  tutorialNextLabel,
} from "./tutorialCards.ts";
import {
  loadTutorialSeen,
  saveTutorialSeen,
  shouldOpenTutorialOnLevelStart,
  TUTORIAL_SEEN_KEY,
} from "./tutorialStorage.ts";
import { badgePopAt, TUTORIAL_REWARD_MS } from "./tutorialMotion.ts";

const levelSelectSource = readFileSync(new URL("../LevelSelect.tsx", import.meta.url), "utf8");
const appSource = readFileSync(new URL("../../App.tsx", import.meta.url), "utf8");

function memoryStorage(initial: Record<string, string> = {}) {
  const data = { ...initial };
  return {
    getItem(key: string) {
      return Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null;
    },
    setItem(key: string, value: string) {
      data[key] = value;
    },
    data,
  };
}

describe("how to play tutorial", () => {
  it("keeps the six approved cards in order", () => {
    expect(TUTORIAL_CARD_IDS).toEqual(["pack", "matching", "nesting", "crevices", "tuck", "leftovers"]);
    expect(TUTORIAL_CARDS.map((card) => card.title)).toEqual([
      "Pack tight",
      "Matching sets",
      "Nesting",
      "Crevices",
      "Stack Dishes",
      "Leftovers",
    ]);
    expect(TUTORIAL_CARDS.map((card) => card.badge)).toEqual([
      "Up to +1,000",
      "Matching Set +75",
      "Nested +50",
      "Tight Fit +40",
      "Space Saver",
      "−150 pts × 1 leftover",
    ]);
    expect(tutorialNextLabel(0)).toBe("Next");
    expect(tutorialNextLabel(5)).toBe(TUTORIAL_FINISH_LABEL);
    expect(TUTORIAL_CARDS.every((card) => badgePopAt(card.id) < TUTORIAL_REWARD_MS)).toBe(true);
  });

  it("treats a missing first-run flag as unseen and persists seen with the game storage key", () => {
    const storage = memoryStorage();
    expect(loadTutorialSeen(storage)).toBe(false);
    expect(shouldOpenTutorialOnLevelStart(loadTutorialSeen(storage))).toBe(true);

    saveTutorialSeen(storage);
    expect(storage.data[TUTORIAL_SEEN_KEY]).toBe(JSON.stringify({ seen: true }));
    expect(loadTutorialSeen(storage)).toBe(true);
    expect(shouldOpenTutorialOnLevelStart(loadTutorialSeen(storage))).toBe(false);
    expect(TUTORIAL_SEEN_KEY).toBe("dad-mode-grid-tutorial-v1");
  });

  it("puts a How to play reopen control on level select and intercepts the first level start", () => {
    expect(HOW_TO_PLAY_LABEL).toBe("How to play");
    expect(levelSelectSource).toMatch(/data-how-to-play="true"/);
    expect(levelSelectSource).toMatch(/HOW_TO_PLAY_LABEL/);
    expect(levelSelectSource).toMatch(/onOpenHowToPlay/);
    expect(appSource).toMatch(/shouldOpenTutorialOnLevelStart/);
    expect(appSource).toMatch(/onOpenHowToPlay=\{handleOpenHowToPlay\}/);
    expect(appSource).toMatch(/lazy\(\(\) => import\("\.\/ui\/tutorial\/TutorialOverlay\.tsx"\)\)/);
    expect(appSource).toMatch(/onSelectLevel=\{handleSelectLevel\}/);
  });
});
