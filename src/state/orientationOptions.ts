import {
  FOOTPRINTS,
  getFootprint,
  validAnchorsFor,
} from "../engine/grid/index.ts";
import type {
  DishItem,
  GridPlacement,
  RackGridSpec,
  ValidAnchor,
} from "../engine/grid/index.ts";
import { prongSupportScore } from "./useGridGame.ts";
import { validatePlacement } from "../engine/grid/index.ts";

export type OrientationStatus = "ok" | "noRoom" | "wrongRack";

export interface OrientationOption {
  readonly orientationId: string;
  /** Full footprint label, e.g. "Upside down · Handle front". */
  readonly label: string;
  /** Short chip caption, e.g. "Handle front". */
  readonly shortLabel: string;
  readonly status: OrientationStatus;
  /** Human reason when status is not "ok". */
  readonly reason: string | null;
  readonly validCount: number;
}

export interface IdleGhostPreview {
  readonly x: number;
  readonly z: number;
  readonly kind: "valid" | "nest" | "crevice" | "invalid";
  readonly reason: string | null;
}

/** Short caption for a chip: drop the leading pose phrase when a " · detail" follows. */
/** Sentence case: first letter upper, the rest lower ("Handle Front" -> "Handle front"). */
export function sentenceCase(text: string): string {
  const t = text.trim();
  if (!t) return t;
  return t.charAt(0).toUpperCase() + t.slice(1).toLowerCase();
}

/** Short caption for a chip: drop the leading pose phrase when a " · detail" follows. Always sentence case. */
export function shortOrientationLabel(label: string): string {
  const parts = label.split(" · ");
  if (parts.length < 2) return sentenceCase(label);
  const detail = parts.slice(1).join(" · ");
  return sentenceCase(detail);
}

/**
 * Every orientation of `item`, in the same order the ↻ button cycles, each tagged
 * with whether it can be used on the rack that is showing right now.
 */
export function orientationOptionsFor(
  item: DishItem,
  rack: RackGridSpec,
  placements: readonly GridPlacement[],
  itemMap: ReadonlyMap<string, DishItem>,
): OrientationOption[] {
  return FOOTPRINTS[item.archetype].map((fp) => {
    if (!fp.allowedRacks.includes(rack.id)) {
      return {
        orientationId: fp.orientationId,
        label: fp.label,
        shortLabel: shortOrientationLabel(fp.label),
        status: "wrongRack" as const,
        reason: fp.allowedRacks[0] === "bottom" ? "Bottom rack only" : "Top rack only",
        validCount: 0,
      };
    }
    const anchors = validAnchorsFor(item, fp.orientationId, rack, placements, itemMap);
    const ok = anchors.length > 0;
    return {
      orientationId: fp.orientationId,
      label: fp.label,
      shortLabel: shortOrientationLabel(fp.label),
      status: ok ? ("ok" as const) : ("noRoom" as const),
      reason: ok ? null : `No room on ${rack.id === "top" ? "Top" : "Bottom"} rack`,
      validCount: anchors.length,
    };
  });
}

/**
 * Best spot for the idle ("always-on") ghost of `item` in `orientationId`.
 * Uses the same ranking as tap-to-place, but never switches orientation: the
 * ghost must show exactly the orientation the player picked.
 * Returns an invalid preview (red ghost) with a reason when nothing fits.
 */
export function pickIdleGhostPreview(
  item: DishItem,
  orientationId: string,
  rack: RackGridSpec,
  placements: readonly GridPlacement[],
  itemMap: ReadonlyMap<string, DishItem>,
): IdleGhostPreview {
  const fp = getFootprint(item.archetype, orientationId);
  const anchors = fp.allowedRacks.includes(rack.id)
    ? validAnchorsFor(item, orientationId, rack, placements, itemMap)
    : [];

  if (anchors.length > 0) {
    const best = rankAnchors(item, orientationId, rack, anchors);
    return {
      x: best.x,
      z: best.z,
      kind: best.hostItemId || best.nestedGuestIds?.length ? "nest" : best.isCrevice ? "crevice" : "valid",
      reason: null,
    };
  }

  // Nothing fits: park a red ghost near the rack middle and explain why.
  const minDx = Math.min(...fp.cells.map((c) => c.dx));
  const maxDx = Math.max(...fp.cells.map((c) => c.dx));
  const minDz = Math.min(...fp.cells.map((c) => c.dz));
  const maxDz = Math.max(...fp.cells.map((c) => c.dz));
  const x = Math.max(-minDx, Math.min(rack.cols - 1 - maxDx, Math.round(rack.cols / 2 - (minDx + maxDx + 1) / 2)));
  const z = Math.max(-minDz, Math.min(rack.rows - 1 - maxDz, Math.round(rack.rows / 2 - (minDz + maxDz + 1) / 2)));
  const wrongRack = !fp.allowedRacks.includes(rack.id);
  const reason = wrongRack
    ? fp.allowedRacks[0] === "bottom"
      ? "Bottom rack only"
      : "Top rack only"
    : `No room on ${rack.id === "top" ? "Top" : "Bottom"} rack`;
  return { x, z, kind: "invalid", reason };
}

function rankAnchors(
  item: DishItem,
  orientationId: string,
  rack: RackGridSpec,
  anchors: readonly ValidAnchor[],
): ValidAnchor {
  const isPlate = item.archetype === "smallPlate" || item.archetype === "dinnerPlate";
  const plain = anchors.filter((a) => !a.hostItemId && !a.nestedGuestIds?.length);
  if (isPlate && plain.length > 0) {
    const fp = getFootprint(item.archetype, orientationId);
    const minDx = Math.min(...fp.cells.map((c) => c.dx));
    const maxDx = Math.max(...fp.cells.map((c) => c.dx));
    const centerOffsetX = (minDx + maxDx + 1) / 2;
    return [...plain].sort((a, b) => {
      const sa = prongSupportScore(item.archetype, orientationId, a.x, a.z, rack);
      const sb = prongSupportScore(item.archetype, orientationId, b.x, b.z, rack);
      if (sa !== sb) return sb - sa;
      if (a.z !== b.z) return a.z - b.z;
      const da = Math.abs(a.x + centerOffsetX - rack.cols / 2);
      const db = Math.abs(b.x + centerOffsetX - rack.cols / 2);
      if (Math.abs(da - db) > 0.01) return da - db;
      return a.x - b.x;
    })[0];
  }
  const sorted = [...anchors].sort((a, b) => (a.z !== b.z ? a.z - b.z : a.x - b.x));
  return plain[0] ?? sorted[0];
}

/** Milliseconds a table dish must be held (without moving) to select it instead of placing it. */
export const LONG_PRESS_MS = 350;

/**
 * Ghost preview for a dish being edited at a fixed anchor cell.
 *
 * While the orientation wheel is open the dish keeps its current spot: changing
 * orientation never moves it to some other "best" cell. If the new orientation is
 * valid at that anchor it shows as a normal (valid / nest / crevice) ghost there;
 * otherwise it stays at the same anchor shown red/invalid, and the player can drag
 * it somewhere that orientation fits.
 */
export function previewAtAnchor(
  item: DishItem,
  orientationId: string,
  rack: RackGridSpec,
  anchor: { readonly x: number; readonly z: number },
  placements: readonly GridPlacement[],
  itemMap: ReadonlyMap<string, DishItem>,
): IdleGhostPreview {
  const check = validatePlacement(item, orientationId, rack, anchor.x, anchor.z, placements, itemMap);
  if (check.ok) {
    return {
      x: anchor.x,
      z: anchor.z,
      kind: check.hostItemId || check.nestedGuestIds?.length ? "nest" : check.isCrevice ? "crevice" : "valid",
      reason: null,
    };
  }
  return { x: anchor.x, z: anchor.z, kind: "invalid", reason: check.reason };
}

/**
 * Result of pressing "Set" on the orientation panel: place the edited dish exactly
 * at its edit anchor, in the orientation currently centered on the wheel.
 *
 * Unlike a tap on the rack, Set never snaps to a nearby anchor: the dish lands
 * where the ghost is shown. Returns null when that spot is invalid for this
 * orientation (Set is disabled in that case), so the caller leaves state alone.
 * Nesting is carried over from validation, the same way a normal placement does.
 */
export function placementAtAnchor(
  item: DishItem,
  orientationId: string,
  rack: RackGridSpec,
  anchor: { readonly x: number; readonly z: number } | null,
  placements: readonly GridPlacement[],
  itemMap: ReadonlyMap<string, DishItem>,
): { readonly placement: GridPlacement; readonly nestedGuestIds: readonly string[] } | null {
  if (!anchor) return null;
  const check = validatePlacement(item, orientationId, rack, anchor.x, anchor.z, placements, itemMap);
  if (!check.ok) return null;
  return {
    placement: {
      itemId: item.id,
      rack: rack.id,
      x: anchor.x,
      z: anchor.z,
      orientationId,
      ...(check.hostItemId ? { hostItemId: check.hostItemId } : {}),
    },
    nestedGuestIds: check.nestedGuestIds ?? [],
  };
}
