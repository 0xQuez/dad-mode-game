export const TUTORIAL_CARD_IDS = [
  "pack",
  "matching",
  "nesting",
  "crevices",
  "tuck",
  "leftovers",
] as const;

export type TutorialCardId = (typeof TUTORIAL_CARD_IDS)[number];

export interface TutorialCaption {
  readonly lead: string;
  readonly emphasis: string;
  readonly tail: string;
  readonly detail?: {
    readonly before: string;
    readonly emphasisA: string;
    readonly mid: string;
    readonly emphasisB: string;
  };
}

export interface TutorialCard {
  readonly id: TutorialCardId;
  readonly step: number;
  readonly title: string;
  readonly badge: string;
  readonly badgeTone: "gold" | "coral";
  readonly caption: TutorialCaption;
}

/** Approved card order, titles, captions, and badge text from the tutorial mock. */
export const TUTORIAL_CARDS: readonly TutorialCard[] = [
  {
    id: "pack",
    step: 1,
    title: "Pack tight",
    badge: "Up to +1,000",
    badgeTone: "gold",
    caption: {
      lead: "Pack ",
      emphasis: "everything tightly",
      tail: " to save space.",
    },
  },
  {
    id: "matching",
    step: 2,
    title: "Matching sets",
    badge: "Matching Set +75",
    badgeTone: "gold",
    caption: {
      lead: "Three ",
      emphasis: "matching objects",
      tail: " together earn a bonus.",
      detail: {
        before: "4 objects ",
        emphasisA: "+110",
        mid: " · 5 or more ",
        emphasisB: "+150",
      },
    },
  },
  {
    id: "nesting",
    step: 3,
    title: "Nesting",
    badge: "Nested +50",
    badgeTone: "gold",
    caption: {
      lead: "Flip a saucepan ",
      emphasis: "upside down",
      tail: " over a bowl to nest it.",
    },
  },
  {
    id: "crevices",
    step: 4,
    title: "Crevices",
    badge: "Tight Fit +40",
    badgeTone: "gold",
    caption: {
      lead: "Slide a ",
      emphasis: "spatula",
      tail: " into a tight gap beside a dish.",
    },
  },
  {
    id: "tuck",
    step: 5,
    title: "Stack Dishes",
    badge: "Space Saver",
    badgeTone: "gold",
    caption: {
      lead: "Stack an upside-down ",
      emphasis: "mug",
      tail: " over a spatula to save space.",
    },
  },
  {
    id: "leftovers",
    step: 6,
    title: "Leftovers",
    badge: "−150 pts × 1 leftover",
    badgeTone: "coral",
    caption: {
      lead: "A dish ",
      emphasis: "left out",
      tail: " when you press Wash costs points.",
    },
  },
];

export const TUTORIAL_SCREEN_KICKER = "How the game rewards you";
export const TUTORIAL_SCREEN_TITLE = "How to play";
export const TUTORIAL_SKIP_LABEL = "Skip";
export const TUTORIAL_NEXT_LABEL = "Next";
export const TUTORIAL_FINISH_LABEL = "Let's load!";
export const HOW_TO_PLAY_LABEL = "How to play";

export function tutorialNextLabel(cardIndex: number): string {
  return cardIndex >= TUTORIAL_CARDS.length - 1 ? TUTORIAL_FINISH_LABEL : TUTORIAL_NEXT_LABEL;
}

export function tutorialStepLabel(step: number): string {
  return `Tip ${step} of ${TUTORIAL_CARDS.length}`;
}
