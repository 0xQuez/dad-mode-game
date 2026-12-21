import type { ContainerSpec, ItemSpec, LevelSpec, PlacementRequest, PlacementResult, ScoreBreakdown } from "./types";
import { DISHWASHER } from "./dishwasher";
import { VoxelGrid } from "./voxelGrid";
import { scoreLoad } from "./scoring";

/**
 * One load of dishes. Pure data + engine; no rendering.
 *
 * Placement API for the UI (M2):
 *  - `preview(req)` computes the settled ghost for a hover position without changing state.
 *    A spray-wand violation still returns ok: true with sprayWandBlocked: true, so the
 *    ghost can turn red while placement stays allowed.
 *  - `place(req)` commits the preview (also moves an item that is already placed).
 *    On touch, the sticky ghost calls preview repeatedly and place once on the Place button.
 *  - `remove(id)` lifts an item back to the tray.
 *  - `startWash()` scores the load; a spray-wand violation fails the wash with a "Why?" line.
 */
export class Load {
  readonly grid: VoxelGrid;
  readonly level: LevelSpec | null;

  constructor(items: readonly ItemSpec[], container: ContainerSpec = DISHWASHER, level: LevelSpec | null = null) {
    this.grid = new VoxelGrid(container, items);
    this.level = level;
  }

  static forLevel(level: LevelSpec, container: ContainerSpec = DISHWASHER): Load {
    return new Load(level.items, container, level);
  }

  preview(req: PlacementRequest): PlacementResult {
    return this.grid.preview(req);
  }

  place(req: PlacementRequest): PlacementResult {
    return this.grid.place(req);
  }

  remove(itemId: string): boolean {
    return this.grid.remove(itemId);
  }

  reset(): void {
    this.grid.clear();
  }

  placed() {
    return this.grid.getPlaced();
  }

  score(): ScoreBreakdown {
    return scoreLoad(this.grid);
  }

  startWash(): ScoreBreakdown {
    return scoreLoad(this.grid);
  }

  /** Replay a list of placements in order; returns each result. */
  applyAll(reqs: readonly PlacementRequest[]): PlacementResult[] {
    return reqs.map((r) => this.place(r));
  }
}
