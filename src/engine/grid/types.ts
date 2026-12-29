// Discrete 13x12 LEGO-style rack-unit grid data model for Dad Mode.
// World axes: +x right, +y up, +z toward the dishwasher door (front).

export type RackId = "bottom" | "top";
export type CellKind = "open" | "tineSlot" | "basket";

export type ArchetypeId =
  | "saucepan"
  | "skillet"
  | "bowl"
  | "smallPlate"
  | "dinnerPlate"
  | "mug"
  | "tallGlass"
  | "bakingSheet"
  | "ramekin"
  | "silverware"
  | "utensil";

/** One occupied cell in a dish's footprint relative to its anchor (0, 0). */
export interface FootprintCell {
  readonly dx: number;
  readonly dz: number;
  /** Vertical material interval in cm above the dish's resting base. */
  readonly yMinCm: number;
  readonly yMaxCm: number;
  /** True for protruding parts (handles) that can clear prongs if yMinCm >= 5.2. */
  readonly isHandle?: boolean;
}

/**
 * Optional hollow cavity or top perch that can host nested guest dishes.
 * Note: No flat stacking ("stack" kind intentionally omitted per design decision).
 */
export interface CavitySpec {
  readonly kind: "hollow" | "topPerch";
  /** Relative cells inside the host's footprint where a guest may sit. */
  readonly cells: readonly { readonly dx: number; readonly dz: number }[];
  /** Clear vertical height available to guests (cm). */
  readonly clearHeightCm: number;
  /** Base Y offset where the guest rests (0 for floor hollow, >0 for top perch). */
  readonly seatYCm: number;
  /** Max simultaneous guests inside this cavity. */
  readonly maxGuests: number;
  /** Allowed guest archetypes (omitted = any dish that fits bounds + height). */
  readonly allowedGuests?: readonly ArchetypeId[];
}

export interface FootprintDef {
  readonly archetype: ArchetypeId;
  readonly orientationId: string;
  readonly label: string;
  readonly cells: readonly FootprintCell[];
  readonly cavity?: CavitySpec;
  readonly allowedRacks: readonly RackId[];
  readonly requiresBasket?: boolean;
  /** True for thin upright dishes (plates) that slot into the 4 cm gaps between tines rather than clipping prongs as a solid wall. */
  readonly slotsBetweenProngs?: boolean;
  /** How this dish physically interacts with active prongs: slot between tines, enclose prongs inside its hollow, or rest on prong tips. */
  readonly prongMode?: "slot" | "hollow" | "restOnTips";
  /** Inner vertical clearance (cm) available to enclose prongs when prongMode === "hollow". */
  readonly hollowInnerHeightCm?: number;
  /** True for thin flat items (spatula, future knives/tongs) that hollow dishes may rest on top of if height fits. */
  readonly flatStackable?: boolean;
  /**
   * True when a thin utensil may tuck under this pose.
   * Upside-down hollow dishes (mug, bowl, glass, saucepan, ramekin) can sit over a spatula;
   * plates and on-edge / flat solid cookware cannot — they need a firm rest on the rack.
   */
  readonly allowsUtensilTuck?: boolean;
  /** Intrinsic physical volume in cm^3 (invariant across poses). */
  readonly volumeCm3: number;
}

/** Color/style variant shares the exact same FootprintDef; used for Matching Sets. */
export interface DishItem {
  readonly id: string;
  readonly archetype: ArchetypeId;
  readonly variantId: string;
  readonly label: string;
}

export interface ProngEdge {
  readonly rack: RackId;
  /**
   * Edge between (x, z) and (x+1, z) if axis === "x",
   * or between (x, z) and (x, z+1) if axis === "z".
   */
  readonly x: number;
  readonly z: number;
  readonly axis: "x" | "z";
  readonly heightCm: number;
  /** Optional bank identifier so levels can fix folded-down prong banks in data. */
  readonly bankId?: string;
}

export interface SprayWandZone {
  readonly centerX: number; // grid units (6.5 = center of 13 cols)
  readonly centerZ: number; // grid units (6.0 = center of 12 rows)
  readonly radiusCells: number;
  readonly maxHeightCm: number;
}

export interface RackGridSpec {
  readonly id: RackId;
  readonly label: string;
  readonly cols: number;
  readonly rows: number;
  readonly unitCm: number;
  readonly floorYCm: number;
  readonly ceilingCm: number;
  readonly sprayWand?: SprayWandZone;
  readonly cellKinds: readonly (readonly CellKind[])[]; // [z][x]
  readonly prongEdges: readonly ProngEdge[];
}

export interface LevelGridConfig {
  readonly id: string;
  readonly index: number;
  readonly name: string;
  readonly blurb: string;
  readonly teaches: string;
  readonly comingSoon?: boolean;
  /** Prong banks folded down for this level (fixed in data, not player-toggleable). */
  readonly foldedProngBanks: readonly string[];
  readonly items: readonly DishItem[];
}

export interface GridPlacement {
  readonly itemId: string;
  readonly rack: RackId;
  readonly x: number;
  readonly z: number;
  readonly orientationId: string;
  /** If nested inside/onto another dish, references the host's itemId. */
  readonly hostItemId?: string;
}

export type DropErrorCode =
  | "OUT_OF_BOUNDS"
  | "WRONG_RACK"
  | "BASKET_REQUIRED"
  | "BASKET_RESERVED"
  | "PRONG_CLIP"
  | "TOO_TALL"
  | "SPRAY_ARM_BLOCKED"
  | "OVERLAP"
  | "UNSTABLE_REST";

export type DropValidation =
  | { readonly ok: true; readonly hostItemId?: string; readonly nestedGuestIds?: readonly string[]; readonly isCrevice?: boolean }
  | { readonly ok: false; readonly code: DropErrorCode; readonly reason: string };

export interface OptimalBreakdownEntry {
  readonly itemId: string;
  readonly orientationId: string;
  readonly units: number;
  readonly nestedIn?: string;
  readonly savedUnits?: number;
}

export interface LevelOptimum {
  readonly levelId: string;
  readonly optimalUnits: number;
  readonly totalVolumeCm3: number;
  readonly assignmentsChecked: number;
  readonly witness: readonly GridPlacement[];
  readonly breakdown: readonly OptimalBreakdownEntry[];
}

export interface MatchingSetAward {
  readonly archetype: ArchetypeId;
  readonly variantId: string;
  readonly rack: RackId;
  readonly itemIds: readonly string[];
  readonly points: number;
}

export interface OptimalProof {
  readonly yourUnits: number;
  readonly optimalUnits: number;
  readonly efficiencyPct: number;
  readonly assignmentsChecked: number;
  readonly breakdownLines: readonly string[];
  readonly certificate: string;
  readonly deltaTips: readonly string[];
  readonly witness: readonly GridPlacement[];
}

export interface GridScoreBreakdown {
  readonly complete: boolean;
  readonly placedCount: number;
  readonly totalItems: number;
  readonly leftoverCount: number;
  readonly yourUnits: number;
  readonly optimalUnits: number;
  readonly efficiencyPct: number;
  readonly basePoints: number;
  readonly nestingCount: number;
  readonly nestingBonus: number;
  readonly creviceItemIds: readonly string[];
  readonly creviceBonus: number;
  readonly matchingSets: readonly MatchingSetAward[];
  readonly setBonus: number;
  readonly earlyWashPenalty: number;
  readonly totalPoints: number;
  readonly stars: 0 | 1 | 2 | 3;
  readonly rank: "Dad-Approved" | "Nicely Done" | "Respectable" | "It'll Do";
  readonly mathematicallyOptimal: boolean;
  readonly proof: OptimalProof;
}
