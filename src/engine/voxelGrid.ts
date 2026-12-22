import type {
  ContainerSpec,
  GridCoord,
  ItemArchetype,
  LeanAxis,
  PlacementRequest,
  PlacementResult,
  PlacedItem,
  RackId,
  RackSpec,
  Vec3,
  VoxelMask,
} from "./types";
import { defaultOrientation, getMask, isOrientation, standingPlateLeanAxis } from "./voxelizer";

// Cell values in the occupancy grid.
export const CELL_EMPTY = 0;
export const CELL_WALL = 255; // static obstacle (reserved for V2 containers)

interface ItemRecord {
  itemId: string;
  archetype: ItemArchetype;
}

interface Entry {
  placed: PlacedItem;
  mask: VoxelMask;
}

/**
 * 1.25 cm Uint8Array occupancy grid plus the placement rules.
 *
 * Cell coordinates: gx along +x, gy along +y, gz along +z.
 * Cell (gx, gy, gz) spans [origin + g*s, origin + (g+1)*s) on each axis, where
 * origin is the interior minimum corner.
 */
export class VoxelGrid {
  readonly container: ContainerSpec;
  readonly s: number;
  readonly nx: number;
  readonly ny: number;
  readonly nz: number;
  readonly origin: Vec3;
  /** Occupancy: 0 empty, otherwise index+1 into `items`. */
  readonly occupancy: Uint8Array;
  /** 1 where the spinning spray wand needs clearance. */
  readonly spray: Uint8Array;
  /** 1 where a physical rack prong/tine occupies the voxel. */
  readonly prongs: Uint8Array;
  /** 1 where the fixed silverware basket occupies the voxel. */
  readonly basket: Uint8Array;
  private items: ItemRecord[] = [];
  private entries = new Map<string, Entry>();

  constructor(container: ContainerSpec, items: readonly { id: string; archetype: ItemArchetype }[]) {
    this.container = container;
    this.s = container.voxelSize;
    const { min, max } = container.interior;
    this.origin = min;
    this.nx = Math.ceil((max[0] - min[0]) / this.s - 1e-9);
    this.ny = Math.ceil((max[1] - min[1]) / this.s - 1e-9);
    this.nz = Math.ceil((max[2] - min[2]) / this.s - 1e-9);
    this.occupancy = new Uint8Array(this.nx * this.ny * this.nz);
    this.spray = new Uint8Array(this.nx * this.ny * this.nz);
    this.prongs = new Uint8Array(this.nx * this.ny * this.nz);
    this.basket = new Uint8Array(this.nx * this.ny * this.nz);
    this.items = items.map((i) => ({ itemId: i.id, archetype: i.archetype }));
    if (this.items.length >= CELL_WALL) throw new Error("Too many items for a Uint8 occupancy grid");
    this.markSpray();
    this.markProngs();
    this.markBasket();
  }

  // ----- coordinate helpers -------------------------------------------------

  idx(gx: number, gy: number, gz: number): number {
    return gx + this.nx * (gz + this.nz * gy);
  }

  inGrid(gx: number, gy: number, gz: number): boolean {
    return gx >= 0 && gy >= 0 && gz >= 0 && gx < this.nx && gy < this.ny && gz < this.nz;
  }

  cellBounds(g: number, axis: 0 | 1 | 2): [number, number] {
    const lo = this.origin[axis] + g * this.s;
    return [lo, lo + this.s];
  }

  cellCenter(g: GridCoord): Vec3 {
    return [
      this.origin[0] + (g[0] + 0.5) * this.s,
      this.origin[1] + (g[1] + 0.5) * this.s,
      this.origin[2] + (g[2] + 0.5) * this.s,
    ];
  }

  /** Grid column whose x/z span contains the world coordinate (clamped to the grid). */
  columnAt(x: number, z: number): [number, number] {
    const gx = Math.floor((x - this.origin[0]) / this.s);
    const gz = Math.floor((z - this.origin[2]) / this.s);
    return [Math.max(0, Math.min(this.nx - 1, gx)), Math.max(0, Math.min(this.nz - 1, gz))];
  }

  /**
   * Mask offsets use a lattice centred on the anchor in x/z (cell i spans
   * [(i-0.5)s, (i+0.5)s)). Grid columns span [g*s, (g+1)*s). We align the mask
   * lattice to grid columns by treating mask offset i as column offset i, which
   * shifts the item by at most half a cell; the anchor column is the one
   * containing the requested x/z.
   */
  worldOfAnchor(anchor: GridCoord, mask: VoxelMask): { position: Vec3; pivot: Vec3 } {
    const c = this.cellCenter(anchor);
    const bottom = this.origin[1] + anchor[1] * this.s;
    return {
      position: c,
      pivot: [c[0] + mask.pivot[0], bottom + mask.pivot[1], c[2] + mask.pivot[2]],
    };
  }

  private markSpray(): void {
    const w = this.container.sprayWand;
    for (let gy = 0; gy < this.ny; gy++) {
      const [y0, y1] = this.cellBounds(gy, 1);
      if (y1 <= w.clearanceY + 1e-9 || y0 >= w.topY - 1e-9) continue;
      for (let gx = 0; gx < this.nx; gx++) {
        const [x0, x1] = this.cellBounds(gx, 0);
        for (let gz = 0; gz < this.nz; gz++) {
          const [z0, z1] = this.cellBounds(gz, 2);
          // cell intersects the vertical cylinder if its closest point is within radius
          const cx = Math.max(x0, Math.min(w.centerX, x1));
          const cz = Math.max(z0, Math.min(w.centerZ, z1));
          if (Math.hypot(cx - w.centerX, cz - w.centerZ) <= w.radius) this.spray[this.idx(gx, gy, gz)] = 1;
        }
      }
    }
  }

  private markProngs(): void {
    for (const prong of this.container.prongs ?? []) {
      const rack = this.container.racks[prong.rack];
      if (!rack) continue;
      const [gx, gz] = this.columnAt(prong.x, prong.z);
      const yMin = rack.floorY;
      const yMax = rack.floorY + prong.height;
      for (let gy = 0; gy < this.ny; gy++) {
        const [y0, y1] = this.cellBounds(gy, 1);
        if (y1 <= yMin + 1e-9 || y0 >= yMax - 1e-9) continue;
        if (!this.cellInsideRack(rack, gx, gy, gz)) continue;
        this.prongs[this.idx(gx, gy, gz)] = 1;
      }
    }
  }

  private markBasket(): void {
    const b = this.container.basket;
    const rack = this.container.racks[b.rack];
    if (!rack) return;
    const e = 1e-9;
    for (let gy = 0; gy < this.ny; gy++) {
      const [y0, y1] = this.cellBounds(gy, 1);
      if (y1 <= b.floorY + e || y0 >= b.topY - e) continue;
      for (let gx = 0; gx < this.nx; gx++) {
        const [x0, x1] = this.cellBounds(gx, 0);
        if (x1 <= b.minX + e || x0 >= b.maxX - e) continue;
        for (let gz = 0; gz < this.nz; gz++) {
          const [z0, z1] = this.cellBounds(gz, 2);
          if (z1 <= b.minZ + e || z0 >= b.maxZ - e) continue;
          if (!this.cellInsideRack(rack, gx, gy, gz)) continue;
          this.basket[this.idx(gx, gy, gz)] = 1;
        }
      }
    }
  }

  // ----- bounds -------------------------------------------------------------

  /** Strict: the whole cell must lie inside the rack interior (walls, floor, ceiling). */
  cellInsideRack(rack: RackSpec, gx: number, gy: number, gz: number): boolean {
    if (!this.inGrid(gx, gy, gz)) return false;
    const [x0, x1] = this.cellBounds(gx, 0);
    const [y0, y1] = this.cellBounds(gy, 1);
    const [z0, z1] = this.cellBounds(gz, 2);
    const e = 1e-9;
    return (
      x0 >= rack.minX - e &&
      x1 <= rack.maxX + e &&
      z0 >= rack.minZ - e &&
      z1 <= rack.maxZ + e &&
      y0 >= rack.floorY - e &&
      y1 <= rack.ceilingY + e
    );
  }

  // ----- queries ------------------------------------------------------------

  getPlaced(): PlacedItem[] {
    return [...this.entries.values()].map((e) => ({ ...e.placed }));
  }

  getEntry(itemId: string): { placed: PlacedItem; mask: VoxelMask } | undefined {
    return this.entries.get(itemId);
  }

  itemRecord(itemId: string): ItemRecord | undefined {
    return this.items.find((i) => i.itemId === itemId);
  }

  allItems(): readonly ItemRecord[] {
    return this.items;
  }

  /** World-grid cells of a placed item's shell (or cavity). */
  cellsOf(itemId: string, which: "shell" | "cavity" = "shell"): GridCoord[] {
    const e = this.entries.get(itemId);
    if (!e) return [];
    return this.maskCellsAt(e.mask, e.placed.anchor, which);
  }

  maskCellsAt(mask: VoxelMask, anchor: GridCoord, which: "shell" | "cavity"): GridCoord[] {
    const arr = which === "shell" ? mask.shell : mask.cavity;
    const out: GridCoord[] = [];
    for (let n = 0; n < arr.length; n += 3) out.push([anchor[0] + arr[n], anchor[1] + arr[n + 1], anchor[2] + arr[n + 2]]);
    return out;
  }

  occupantAt(g: GridCoord): string | null {
    if (!this.inGrid(g[0], g[1], g[2])) return null;
    const v = this.occupancy[this.idx(g[0], g[1], g[2])];
    if (v === CELL_EMPTY || v === CELL_WALL) return null;
    return this.items[v - 1]?.itemId ?? null;
  }

  // ----- placement ----------------------------------------------------------

  private fail(
    req: PlacementRequest,
    reason: PlacementResult["reason"],
    message: string,
    extra: Partial<PlacementResult> = {},
  ): PlacementResult {
    const rec = this.itemRecord(req.itemId);
    return {
      ok: false,
      reason,
      message,
      itemId: req.itemId,
      archetype: rec?.archetype ?? null,
      orientation: req.orientation,
      rack: req.rack,
      anchor: null,
      position: null,
      pivot: null,
      sprayWandBlocked: false,
      sprayWandBlockedBy: [],
      collidesWith: [],
      nestedIn: null,
      hosts: [],
      ...extra,
    };
  }

  /** Candidate forward-lean angles (degrees) tried in order for standing plates. */
  static readonly PLATE_LEAN_CANDIDATES: readonly number[] = [20, 18, 16, 14, 12, 8];

  /** True if at least one shell voxel rests on the rack floor or directly atop another dish. */
  private isSupportedFromBelow(rack: RackSpec, mask: VoxelMask, anchor: GridCoord, ownValue: number): boolean {
    const floorGy = Math.ceil((rack.floorY - this.origin[1]) / this.s - 1e-9);
    for (let n = 0; n < mask.shell.length; n += 3) {
      const gx = anchor[0] + mask.shell[n];
      const gy = anchor[1] + mask.shell[n + 1];
      const gz = anchor[2] + mask.shell[n + 2];
      if (gy <= floorGy) return true;
      if (this.inGrid(gx, gy - 1, gz)) {
        const below = this.occupancy[this.idx(gx, gy - 1, gz)];
        if (below !== CELL_EMPTY && below !== ownValue) return true;
      }
    }
    return false;
  }

  private evalMask(
    r: PlacementRequest,
    rec: ItemRecord,
    rack: RackSpec,
    mask: VoxelMask,
    ax: number,
    az: number,
    ownValue: number,
    avoid: Set<number>,
    leanDeg: number,
    leanAxis: LeanAxis | null,
  ): PlacementResult {
    let sawInside = false;
    let sawCollision = false;
    let sawProng = false;
    let sawBasket = false;
    const blockBasket = rec.archetype !== "silverware";
    const collided = new Set<string>();

    for (let ay = 0; ay < this.ny; ay++) {
      let inside = true;
      let collision = false;
      let prongHit = false;
      let basketHit = false;
      const hits = new Set<string>();
      for (let n = 0; n < mask.shell.length && inside; n += 3) {
        const gx = ax + mask.shell[n];
        const gy = ay + mask.shell[n + 1];
        const gz = az + mask.shell[n + 2];
        if (!this.cellInsideRack(rack, gx, gy, gz)) {
          inside = false;
          break;
        }
        const id = this.idx(gx, gy, gz);
        if (this.prongs[id] === 1) {
          // A leaning plate is supported by resting against the top of the front prong (y >= 3.75 cm),
          // while its base (mask gy < 3) must still sit cleanly between prongs.
          const restingOnProngTip = leanAxis !== null && leanDeg > 0 && mask.shell[n + 1] >= 3;
          if (!restingOnProngTip) prongHit = true;
        }
        if (blockBasket && this.basket[id] === 1) {
          basketHit = true;
        }
        const v = this.occupancy[id];
        if ((v !== CELL_EMPTY && v !== ownValue) || avoid.has(id)) {
          collision = true;
          if (v !== CELL_EMPTY && v !== ownValue) hits.add(this.items[v - 1].itemId);
        }
      }
      if (!inside) continue;
      sawInside = true;
      if (basketHit) {
        sawBasket = true;
        // Non-silverware dishes cannot clip into or rest on top of the silverware basket.
        if (!collision) break;
        hits.forEach((h) => collided.add(h));
        continue;
      }
      if (prongHit) {
        sawProng = true;
        // Dishes cannot sit on top of or be pierced by rack prongs.
        if (!collision) break;
        hits.forEach((h) => collided.add(h));
        continue;
      }
      if (collision) {
        sawCollision = true;
        hits.forEach((h) => collided.add(h));
        continue;
      }
      const anchor: GridCoord = [ax, ay, az];
      if (!this.isSupportedFromBelow(rack, mask, anchor, ownValue)) continue;
      return this.describe(r, rec.archetype, mask, anchor, leanDeg, leanAxis);
    }

    if (!sawInside)
      return this.fail(
        r,
        "outOfBounds",
        "Part of the item (including handles) would stick out of the rack, through its floor, or into the rack above.",
      );
    if (sawBasket && (!sawCollision || collided.size === 0))
      return this.fail(r, "basketCollision", "Blocked by the silverware basket.");
    if (sawProng && (!sawCollision || collided.size === 0))
      return this.fail(r, "prongCollision", "Blocked by a rack prong — place between the tines.");
    return this.fail(r, "collision", `Blocked by ${[...collided].join(", ") || "another item"}.`, {
      collidesWith: [...collided],
    });
  }

  /**
   * Evaluate dropping an item at (x, z) on a rack without committing.
   * Gravity settle:
   *  - Every dish settles to the LOWEST supported height (rack floor or another dish, no floating).
   *  - Standing plates cannot balance vertically: they settle by leaning forward (+z)
   *    at the largest natural lean angle that fits without colliding with a prong, wall,
   *    or the dish ahead, producing a deterministic cascade.
   */
  preview(req: PlacementRequest): PlacementResult {
    const rec = this.itemRecord(req.itemId);
    if (!rec) return this.fail(req, "unknownItem", `Unknown item ${req.itemId}.`);
    const orientation = req.orientation || defaultOrientation(rec.archetype);
    const r = { ...req, orientation };
    if (!isOrientation(rec.archetype, orientation))
      return this.fail(r, "unknownOrientation", `${rec.archetype} has no orientation "${orientation}".`);
    const rack = this.container.racks[req.rack];
    if (!rack) return this.fail(r, "outOfBounds", `Unknown rack ${req.rack}.`);
    const [ax, az] = this.columnAt(req.x, req.z);

    const own = this.entries.get(req.itemId);
    const ownValue = own ? this.items.findIndex((i) => i.itemId === req.itemId) + 1 : -1;
    const avoid = new Set<number>();
    for (const c of req.avoidCells ?? []) if (this.inGrid(c[0], c[1], c[2])) avoid.add(this.idx(c[0], c[1], c[2]));

    const leanAxis = standingPlateLeanAxis(rec.archetype, orientation);
    if (leanAxis) {
      let lastFail: PlacementResult | null = null;
      for (const deg of VoxelGrid.PLATE_LEAN_CANDIDATES) {
        const mask = getMask(rec.archetype, orientation, deg);
        const res = this.evalMask(r, rec, rack, mask, ax, az, ownValue, avoid, deg, leanAxis);
        if (res.ok) return res;
        lastFail = res;
      }
      return lastFail!;
    }

    const mask = getMask(rec.archetype, orientation, 0);
    return this.evalMask(r, rec, rack, mask, ax, az, ownValue, avoid, 0, null);
  }

  private describe(
    req: PlacementRequest,
    archetype: ItemArchetype,
    mask: VoxelMask,
    anchor: GridCoord,
    leanDeg: number,
    leanAxis: LeanAxis | null,
  ): PlacementResult {
    const shell = this.maskCellsAt(mask, anchor, "shell");
    const sprayHit = shell.some((c) => this.spray[this.idx(c[0], c[1], c[2])] === 1);
    const { nestedIn, hosts } = this.nestingAt(req.itemId, mask, anchor);
    const w = this.worldOfAnchor(anchor, mask);
    return {
      ok: true,
      reason: "ok",
      message: sprayHit ? "Placed, but it reaches into the spray-wand clearance." : "Placed.",
      itemId: req.itemId,
      archetype,
      orientation: req.orientation,
      rack: req.rack,
      anchor,
      position: w.position,
      pivot: w.pivot,
      sprayWandBlocked: sprayHit,
      sprayWandBlockedBy: sprayHit ? [req.itemId] : [],
      collidesWith: [],
      nestedIn,
      hosts,
      leanDeg,
      leanAxis,
    };
  }

  /** Which placed item's cavity holds this mask, and which placed items sit in this mask's cavity. */
  nestingAt(itemId: string, mask: VoxelMask, anchor: GridCoord): { nestedIn: string | null; hosts: string[] } {
    const shell = new Set(this.maskCellsAt(mask, anchor, "shell").map((c) => this.idx(c[0], c[1], c[2])));
    const cavity = new Set(this.maskCellsAt(mask, anchor, "cavity").map((c) => this.idx(c[0], c[1], c[2])));
    let nestedIn: string | null = null;
    let best = 0;
    const hosts: string[] = [];
    for (const [id, e] of this.entries) {
      if (id === itemId) continue;
      const otherCav = this.maskCellsAt(e.mask, e.placed.anchor, "cavity");
      let inside = 0;
      for (const c of otherCav) if (shell.has(this.idx(c[0], c[1], c[2]))) inside++;
      if (inside > best && inside >= NEST_MIN_CELLS && inside / Math.max(1, mask.shellCount) >= NEST_MIN_GUEST_FRACTION) {
        best = inside;
        nestedIn = id;
      }
      const otherShell = this.maskCellsAt(e.mask, e.placed.anchor, "shell");
      let hosted = 0;
      for (const c of otherShell) if (cavity.has(this.idx(c[0], c[1], c[2]))) hosted++;
      if (hosted >= NEST_MIN_CELLS && hosted / Math.max(1, e.mask.shellCount) >= NEST_MIN_GUEST_FRACTION) hosts.push(id);
    }
    return { nestedIn, hosts };
  }

  /** Commit a placement (or move an already placed item). Spray violations are allowed but flagged. */
  place(req: PlacementRequest): PlacementResult {
    const res = this.preview(req);
    if (!res.ok || !res.anchor) return res;
    if (this.entries.has(req.itemId)) this.remove(req.itemId);
    const rec = this.itemRecord(req.itemId)!;
    const mask = getMask(rec.archetype, res.orientation, res.leanDeg ?? 0);
    const value = this.items.findIndex((i) => i.itemId === req.itemId) + 1;
    for (const c of this.maskCellsAt(mask, res.anchor, "shell")) this.occupancy[this.idx(c[0], c[1], c[2])] = value;
    this.entries.set(req.itemId, {
      mask,
      placed: {
        itemId: req.itemId,
        archetype: rec.archetype,
        orientation: res.orientation,
        rack: req.rack,
        anchor: res.anchor,
        sprayWandBlocked: res.sprayWandBlocked,
        leanDeg: res.leanDeg ?? 0,
        leanAxis: res.leanAxis ?? null,
      },
    });
    return res;
  }

  remove(itemId: string): boolean {
    const e = this.entries.get(itemId);
    if (!e) return false;
    for (const c of this.maskCellsAt(e.mask, e.placed.anchor, "shell")) this.occupancy[this.idx(c[0], c[1], c[2])] = CELL_EMPTY;
    this.entries.delete(itemId);
    return true;
  }

  clear(): void {
    this.occupancy.fill(CELL_EMPTY);
    this.entries.clear();
  }

  /** Ids of placed items whose shell reaches the spray-wand clearance. */
  sprayBlockers(): string[] {
    const out: string[] = [];
    for (const [id, e] of this.entries) {
      const hit = this.maskCellsAt(e.mask, e.placed.anchor, "shell").some((c) => this.spray[this.idx(c[0], c[1], c[2])] === 1);
      if (hit !== e.placed.sprayWandBlocked) e.placed.sprayWandBlocked = hit;
      if (hit) out.push(id);
    }
    return out;
  }
}

export const NEST_MIN_CELLS = 8;
export const NEST_MIN_GUEST_FRACTION = 0.25;

export type { RackId };
