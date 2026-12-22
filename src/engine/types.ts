// Domain types for the pure-TypeScript spatial & scoring engine.
// Conventions: units are centimetres. World axes: +x right, +y up, +z toward the
// dishwasher door (front). Grid axes: gx runs along +x, gy along +y, gz along +z.

export type Vec3 = readonly [number, number, number];
export type GridCoord = readonly [number, number, number];

export type RackId = "bottom" | "top";
export type LeanAxis = "x" | "z";
export type ZoneId = "bottomRack" | "topRack" | "silverwareBasket";

export type ItemArchetype =
  | "saucepan"
  | "skillet"
  | "bowl"
  | "smallPlate"
  | "dinnerPlate"
  | "mug"
  | "tallGlass"
  | "bakingSheet"
  | "ramekin"
  | "silverware";

/** Half-open axis-aligned box in world cm: [min, max). */
export interface Box {
  min: Vec3;
  max: Vec3;
}

export interface RackSpec {
  id: RackId;
  label: string;
  /** y of the surface items rest on. */
  floorY: number;
  /** Hard ceiling for anything standing on this rack (underside of the rack above, or the tub top). */
  ceilingY: number;
  /** Permissible interior in x/z: every item voxel, handles included, must stay inside. */
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  rollsOut: boolean;
}

export interface SprayWandSpec {
  centerX: number;
  centerZ: number;
  radius: number;
  /** Bottom of the clearance the spinning wand needs: nothing on the bottom rack may reach it. */
  clearanceY: number;
  /** Top of the wand sweep (underside of the top rack). */
  topY: number;
  wandY: number;
}

export interface BasketSpec {
  id: "silverwareBasket";
  label: string;
  rack: RackId;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  floorY: number;
  topY: number;
}

export interface RackProng {
  rack: RackId;
  /** World cm centre of the prong's x/z column. */
  x: number;
  z: number;
  /** Height above rack.floorY in cm. */
  height: number;
}

export interface ZoneRule {
  archetypes: ItemArchetype[];
  preferred: ZoneId;
  label: string;
}

export interface ContainerSpec {
  id: string;
  label: string;
  voxelSize: number;
  /** Interior of the tub. */
  interior: Box;
  racks: Record<RackId, RackSpec>;
  sprayWand: SprayWandSpec;
  basket: BasketSpec;
  prongs: readonly RackProng[];
  zoneRules: ZoneRule[];
}

export interface OrientationPreset {
  id: string;
  label: string;
}

/** Exact parametric dimensions (cm) of an archetype, shared by the voxelizer and the renderer. */
export interface ArchetypeDims {
  archetype: ItemArchetype;
  label: string;
  /** Canonical (default-orientation) description; see voxelizer.ts for the local frame. */
  [key: string]: number | string | boolean;
}

/**
 * Sparse voxel mask in grid offsets relative to an anchor cell.
 * `shell` holds occupied material voxels; `cavity` holds enclosed empty voxels
 * (inside the item's hollow, not occupied by material).
 * `pivot` is the anchor cell centre, in the mask's local cm frame, so renderers
 * can place a mesh exactly where the collision voxels are.
 */
export interface VoxelMask {
  archetype: ItemArchetype;
  orientation: string;
  shell: Int16Array;
  cavity: Int16Array;
  shellCount: number;
  cavityCount: number;
  /** Inclusive offset bounds of shell+cavity. */
  min: GridCoord;
  max: GridCoord;
  pivot: Vec3;
  /** Dead centre of the oriented material bounding box in mask cm (relative to anchor x/z and rack floor y=0). */
  centerCm: Vec3;
  /** Size in cm of the oriented bounding box of the material. */
  sizeCm: Vec3;
}

export interface ItemSpec {
  id: string;
  archetype: ItemArchetype;
  label?: string;
}

export interface PlacedItem {
  itemId: string;
  archetype: ItemArchetype;
  orientation: string;
  rack: RackId;
  /** Anchor cell in grid coordinates. */
  anchor: GridCoord;
  sprayWandBlocked: boolean;
  /** Deterministic gravity settle lean in degrees (0 when upright/flat). */
  leanDeg?: number;
  /** World axis around which the item leans ("x" tilts top toward +z; "z" tilts top toward +x). */
  leanAxis?: LeanAxis | null;
}

export type PlacementFailure =
  | "unknownItem"
  | "unknownOrientation"
  | "alreadyPlaced"
  | "notPlaced"
  | "outOfBounds"
  | "collision"
  | "prongCollision"
  | "basketCollision"
  | "noRoom";

export interface PlacementRequest {
  itemId: string;
  orientation: string;
  rack: RackId;
  /** Desired horizontal position (world cm) of the item's anchor. Snapped to the grid. */
  x: number;
  z: number;
  /**
   * Optional: grid cells the item must not occupy. Used to slide an item in
   * horizontally (e.g. a bowl under an upside-down pot) without it first
   * landing on top of the host. Cells listed here are treated as solid.
   */
  avoidCells?: readonly GridCoord[];
}

export interface PlacementResult {
  ok: boolean;
  reason: "ok" | PlacementFailure;
  message: string;
  itemId: string;
  archetype: ItemArchetype | null;
  orientation: string;
  rack: RackId;
  anchor: GridCoord | null;
  /** World cm of the anchor cell centre. */
  position: Vec3 | null;
  /** World cm of the mask pivot after settling; use this to position the mesh. */
  pivot: Vec3 | null;
  sprayWandBlocked: boolean;
  sprayWandBlockedBy: string[];
  collidesWith: string[];
  /** Host item whose enclosed cavity this item sits in, if any. */
  nestedIn: string | null;
  /** Ids of items occupying this item's enclosed cavity, if any. */
  hosts: string[];
  /** Deterministic gravity settle lean in degrees (0 when not leaning). */
  leanDeg?: number;
  /** World axis around which the item leans. */
  leanAxis?: LeanAxis | null;
}

export interface NestedPair {
  hostId: string;
  guestId: string;
  /** Fraction of the host cavity filled by the guest. */
  cavityFill: number;
  /** Fraction of the guest shell inside the host cavity. */
  guestInside: number;
}

export interface ScoreComponents {
  volume: number;
  zone: number;
  nesting: number;
  clearance: number;
}

export type Rank = "Incomplete" | "Jammed" | "It'll Do" | "Respectable" | "Nicely Done" | "Dad-Approved";

export interface ScoreBreakdown {
  washPassed: boolean;
  complete: boolean;
  tier: "fail" | "passable" | "dad-approved";
  rank: Rank;
  /** 0–100 elegance score. */
  dadScore: number;
  /** 1.0x–3.0x elegance multiplier (0 when the wash fails). */
  multiplier: number;
  baseScore: number;
  totalScore: number;
  components: ScoreComponents;
  /** Weights actually applied to the components (sum to 1); space and nesting fade out for light loads. */
  weights?: ScoreComponents;
  /** 0 = sparse load (space/nesting not scored), 1 = crowded load (full weight). */
  crowding?: number;
  /** Bottom-rack floor area used, cm², counting nested items once. */
  bottomFootprintCm2: number;
  sprayWandBlocked: boolean;
  sprayWandBlockedBy: string[];
  nestedPairs: NestedPair[];
  unplaced: string[];
  why: string[];
}

export interface LevelSolution {
  label: string;
  placements: PlacementRequest[];
}

export interface LevelSpec {
  id: string;
  index: number;
  name: string;
  blurb: string;
  teaches: string;
  items: ItemSpec[];
  /** Verified reference solutions, used by tests and (later) hints. */
  solutions: {
    passable: LevelSolution;
    dadApproved: LevelSolution;
  };
}
