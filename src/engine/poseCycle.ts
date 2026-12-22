import type { ItemArchetype, RackId } from "./types";
import type { TurnDir } from "./rotation";
import { getMask, resolveOrientationMatrix, rotateOrientationAxis } from "./voxelizer";
import { naturalOrientations } from "./autoOrient";

/**
 * The Rotate cycle: the ordered list of poses one Rotate press steps through.
 * It is the dish's natural-pose list from auto-pose (naturalOrientations), with
 * poses that fill exactly the same voxels merged, so every press visibly changes
 * the dish and the cycle stays short (2-7 poses).
 *
 * Odd poses reached with Fine-tune (a bowl mouth-up, a mug on its side) are not
 * in the list; Rotate from one of those jumps back into the list (see
 * nextCyclePoses).
 */

const shapeCache = new Map<string, string>();

function shapeKey(a: ItemArchetype, o: string): string {
  const k = `${a}|${o}`;
  let v = shapeCache.get(k);
  if (v === undefined) {
    const m = getMask(a, o);
    v = `${m.min.join(",")};${m.max.join(",")};${Array.from(m.shell).join(",")};${Array.from(m.cavity).join(",")}`;
    shapeCache.set(k, v);
  }
  return v;
}

/** True when two orientations of the same dish fill exactly the same voxels. */
export function samePoseShape(a: ItemArchetype, o1: string, o2: string): boolean {
  return o1 === o2 || shapeKey(a, o1) === shapeKey(a, o2);
}

/** Where the dish's canonical +y axis points, as a world axis ("+y", "-z", ...). */
function upAxis(a: ItemArchetype, o: string): string {
  const m = resolveOrientationMatrix(a, o)!;
  const v = [m[1], m[4], m[7]];
  const i = v.findIndex((c) => Math.abs(c) > 0.5);
  return `${v[i] > 0 ? "+" : "-"}${"xyz"[i]}`;
}

const cycleCache = new Map<string, string[]>();

export function poseCycleFor(archetype: ItemArchetype, rack: RackId): string[] {
  const ck = `${archetype}|${rack}`;
  const hit = cycleCache.get(ck);
  if (hit) return hit;
  const out: string[] = [];
  const seen = new Set<string>();
  for (const o of naturalOrientations(archetype, rack)) {
    const k = shapeKey(archetype, o);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(o);
  }
  cycleCache.set(ck, out);
  return out;
}

/**
 * Candidate poses for one Rotate press from `current`, best first.
 *
 *  - On the cycle: the following poses in cycle order (wrapping around), so the
 *    first candidate is the next pose and later ones are fallbacks if it cannot
 *    fit anywhere on the rack.
 *  - Off the cycle (Fine-tune pose): a Fine-tune turn around the vertical axis
 *    that left the dish looking the same is undone first (spinSteps), so Rotate
 *    starts from the pose the player sees. Then the cycle pose with the same
 *    tilt if there is one, then the rest of the cycle in the pressed direction.
 *    The caller takes the first candidate that fits somewhere.
 */
export function nextCyclePoses(
  archetype: ItemArchetype,
  rack: RackId,
  current: string,
  dir: TurnDir,
  spinSteps = 0,
): string[] {
  if (spinSteps !== 0) {
    let base = current;
    for (let k = 0; k < Math.abs(spinSteps); k++) base = rotateOrientationAxis(archetype, base, "y", spinSteps > 0 ? -1 : 1);
    if (!samePoseShape(archetype, base, current)) base = current;
    current = base;
  }
  const list = poseCycleFor(archetype, rack);
  const n = list.length;
  const at = (k: number) => list[((k % n) + n) % n];
  const i = list.findIndex((o) => samePoseShape(archetype, o, current));
  const order: string[] = [];
  if (i >= 0) {
    for (let k = 1; k <= n; k++) order.push(at(i + dir * k));
    return order;
  }
  const tilt = upAxis(archetype, current);
  const same = list.findIndex((o) => upAxis(archetype, o) === tilt);
  if (same >= 0) order.push(list[same]);
  const anchor = same >= 0 ? same : dir === 1 ? -1 : 0;
  for (let k = dir === 1 ? 1 : 0; k < n + (dir === 1 ? 1 : 0); k++) {
    const o = at(anchor + dir * k);
    if (!order.includes(o)) order.push(o);
  }
  return order;
}
