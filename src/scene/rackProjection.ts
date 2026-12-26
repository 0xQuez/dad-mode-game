import * as THREE from "three";
import { RACK_HALF_D_CM, RACK_HALF_W_CM } from "./gridCoords.ts";
import type { RackId } from "../engine/grid/index.ts";

export interface ScreenPoint {
  readonly x: number;
  readonly y: number;
}

export interface ProjectedRackOutline {
  readonly rack: RackId;
  /** Padded 2D convex hull of the rack's 3D bounding box corners in screen pixels. */
  readonly hull: readonly ScreenPoint[];
  /** Bounding box of the hull in screen pixels. */
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
  /** Anchor point for the rack's attached label pill. */
  readonly labelX: number;
  readonly labelY: number;
}

export interface ProjectedRacks {
  readonly top: ProjectedRackOutline;
  readonly bottom: ProjectedRackOutline;
}

/** 2D cross product (OA x OB). */
function cross(o: ScreenPoint, a: ScreenPoint, b: ScreenPoint): number {
  return (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
}

/** Andrew's monotone chain 2D convex hull (returns vertices in cyclic order). */
export function convexHull2D(points: readonly ScreenPoint[]): ScreenPoint[] {
  if (points.length <= 2) return [...points];
  const sorted = [...points].sort((a, b) => (a.x !== b.x ? a.x - b.x : a.y - b.y));
  const lower: ScreenPoint[] = [];
  for (const p of sorted) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) {
      lower.pop();
    }
    lower.push(p);
  }
  const upper: ScreenPoint[] = [];
  for (let i = sorted.length - 1; i >= 0; i--) {
    const p = sorted[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) {
      upper.pop();
    }
    upper.push(p);
  }
  lower.pop();
  upper.pop();
  return [...lower, ...upper];
}

/** Push each hull vertex outward from the polygon centroid by padPx pixels. */
export function expandPolygon2D(hull: readonly ScreenPoint[], padPx: number): ScreenPoint[] {
  if (hull.length === 0 || padPx === 0) return [...hull];
  let cx = 0;
  let cy = 0;
  for (const p of hull) {
    cx += p.x;
    cy += p.y;
  }
  cx /= hull.length;
  cy /= hull.length;
  return hull.map((p) => {
    const dx = p.x - cx;
    const dy = p.y - cy;
    const len = Math.hypot(dx, dy) || 1;
    return { x: p.x + (dx / len) * padPx, y: p.y + (dy / len) * padPx };
  });
}

/**
 * Compute exact camera position and lookAt target for the front kitchen view so both racks
 * (y in [2.5..46], x in [-27..27], z in [-20..28]) fit completely inside the vertical safe zone
 * between topPadPx and (viewportHeight - bottomPadPx) at any aspect ratio.
 */
export function computeFrontCameraFit(
  viewportW: number,
  viewportH: number,
  fovDeg: number,
  topPadPx: number,
  bottomPadPx: number,
): { pos: [number, number, number]; target: [number, number, number] } {
  const safeW = Math.max(240, viewportW);
  const safeH = Math.max(240, viewportH);
  const aspect = safeW / safeH;
  const tanHalfFov = Math.tan(THREE.MathUtils.degToRad(fovDeg) / 2);

  const usableH = Math.max(120, safeH - topPadPx - bottomPadPx);
  const usableFracY = usableH / safeH;

  // World bounds of the two racks together (including front pull-out z = +4..+28.3)
  // Front face of racks sits at z = 28.3; rack span in Y is 2.8..43 (height ~40.2cm), plus margin -> 48cm
  const worldH = 49;
  const worldW = 60;
  const rackMidY = 23.0;
  const rackFrontZ = 28.3;

  // Distance from the front face of the racks so both height and width fit cleanly inside safe area
  const distFromFrontForH = (worldH / 2) / (tanHalfFov * usableFracY * 0.92);
  const distFromFrontForW = (worldW / 2) / (tanHalfFov * aspect * 0.88);
  const distFromFront = Math.max(distFromFrontForH, distFromFrontForW);

  // Camera sits slightly elevated (+6cm above rackMidY) for a pleasant 3D look into the wire grids
  const camZ = rackFrontZ + distFromFront;
  const centerDist = camZ - 4; // distance to rack center z = 4

  // Shift look target downward so rackMidY projects to the vertical center of the usable band
  const bandCenterPx = topPadPx + usableH / 2;
  const desiredNdcY = 1 - (2 * bandCenterPx) / safeH; // >0 means upper half of viewport
  const halfVisibleYAtCenter = centerDist * tanHalfFov;
  const targetY = rackMidY - desiredNdcY * halfVisibleYAtCenter;

  return {
    pos: [0, targetY + 7, camZ],
    target: [0, targetY, 4],
  };
}

/** Project one rack's 3D bounding box to a padded 2D screen-space convex hull. */
export function projectRackOutline(
  rack: RackId,
  rackWorldY: number,
  rackWorldZ: number,
  camera: THREE.Camera,
  viewportW: number,
  viewportH: number,
  padPx = 5,
): ProjectedRackOutline {
  const minX = -RACK_HALF_W_CM - 0.3;
  const maxX = RACK_HALF_W_CM + 0.3;
  const minY = rackWorldY - 0.3;
  const maxY = rackWorldY + (rack === "bottom" ? 9.9 : 5.7);
  const minZ = rackWorldZ - RACK_HALF_D_CM - 0.3;
  const maxZ = rackWorldZ + RACK_HALF_D_CM + 0.3;

  const corners: ScreenPoint[] = [];
  const v = new THREE.Vector3();
  for (const x of [minX, maxX]) {
    for (const y of [minY, maxY]) {
      for (const z of [minZ, maxZ]) {
        v.set(x, y, z).project(camera);
        corners.push({
          x: (v.x * 0.5 + 0.5) * viewportW,
          y: (-v.y * 0.5 + 0.5) * viewportH,
        });
      }
    }
  }

  const hull = expandPolygon2D(convexHull2D(corners), padPx);
  let bMinX = Infinity;
  let bMaxX = -Infinity;
  let bMinY = Infinity;
  let bMaxY = -Infinity;
  for (const p of hull) {
    if (p.x < bMinX) bMinX = p.x;
    if (p.x > bMaxX) bMaxX = p.x;
    if (p.y < bMinY) bMinY = p.y;
    if (p.y > bMaxY) bMaxY = p.y;
  }

  // Attach label pill right along the top edge of this rack's outline
  const labelX =
    rack === "top"
      ? Math.min(viewportW - 76, Math.max(76, bMaxX - 64))
      : Math.min(viewportW - 88, Math.max(88, (bMinX + bMaxX) / 2));
  const labelY = Math.max(66, bMinY + 2);

  return {
    rack,
    hull,
    minX: bMinX,
    maxX: bMaxX,
    minY: bMinY,
    maxY: bMaxY,
    labelX,
    labelY,
  };
}

/** True when two ProjectedRacks differ by more than epsPx pixels on any hull vertex. */
export function projectedRacksChanged(
  a: ProjectedRacks | null,
  b: ProjectedRacks,
  epsPx = 0.6,
): boolean {
  if (!a) return true;
  for (const key of ["top", "bottom"] as const) {
    const ha = a[key].hull;
    const hb = b[key].hull;
    if (ha.length !== hb.length) return true;
    for (let i = 0; i < ha.length; i++) {
      if (Math.abs(ha[i].x - hb[i].x) > epsPx || Math.abs(ha[i].y - hb[i].y) > epsPx) {
        return true;
      }
    }
  }
  return false;
}

export interface OverheadFitMargins {
  readonly sidePadPx: number;
  readonly topPadPx: number;
  readonly bottomPadPx: number;
}

/**
 * Compute exact overhead camera position & target by projecting the 8 corners of the
 * 3D rack bounding box (52x48cm + wire walls) so the entire rack outline stays visible
 * with safe margins on both mobile (390x844) and desktop at 80° and 70°.
 */
export function computeOverheadCameraFit(
  viewportW: number,
  viewportH: number,
  fovDeg: number,
  angleDeg: number,
  rackFloorY: number,
  rackZ: number,
  margins?: Partial<OverheadFitMargins>,
): { pos: [number, number, number]; target: [number, number, number]; dist: number } {
  const safeW = Math.max(240, viewportW);
  const safeH = Math.max(240, viewportH);
  const sidePadPx = margins?.sidePadPx ?? Math.max(14, Math.round(safeW * 0.045));
  const topPadPx = margins?.topPadPx ?? (safeH < 700 ? 96 : 108);
  const collapsedTableH = Math.min(258, Math.max(192, safeH - 472));
  const toggleAndGapsPx = 14 + 36 + 22; // 14px above table + 36px toggle + 22px breathing room below rack
  const bottomPadPx = margins?.bottomPadPx ?? (safeW < 520 ? collapsedTableH + toggleAndGapsPx : 248);

  const halfW = RACK_HALF_W_CM + 0.7;
  const halfD = RACK_HALF_D_CM + 0.7;
  const wallH = 5.2;
  const rad = THREE.MathUtils.degToRad(angleDeg);
  const sinA = Math.sin(rad);
  const cosA = Math.cos(rad);

  const corners: THREE.Vector3[] = [];
  for (const x of [-halfW, halfW]) {
    for (const y of [rackFloorY - 0.2, rackFloorY + wallH]) {
      for (const z of [rackZ - halfD, rackZ + halfD]) {
        corners.push(new THREE.Vector3(x, y, z));
      }
    }
  }

  const cam = new THREE.PerspectiveCamera(fovDeg, safeW / safeH, 1, 800);
  const tmp = new THREE.Vector3();

  const projectBounds = (dist: number, targetZOffset: number) => {
    const tz = rackZ + targetZOffset;
    cam.position.set(0, rackFloorY + sinA * dist, tz + cosA * dist);
    cam.lookAt(0, rackFloorY, tz);
    cam.updateMatrixWorld();
    cam.updateProjectionMatrix();

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const c of corners) {
      tmp.copy(c).project(cam);
      const sx = (tmp.x * 0.5 + 0.5) * safeW;
      const sy = (-tmp.y * 0.5 + 0.5) * safeH;
      if (sx < minX) minX = sx;
      if (sx > maxX) maxX = sx;
      if (sy < minY) minY = sy;
      if (sy > maxY) maxY = sy;
    }
    return { minX, maxX, minY, maxY };
  };

  // Desired vertical center of the usable band between topPadPx and (safeH - bottomPadPx)
  const usableTop = topPadPx;
  const usableBottom = safeH - bottomPadPx;
  const usableH = Math.max(120, usableBottom - usableTop);
  const usableW = Math.max(120, safeW - sidePadPx * 2);
  const verticalAlign = safeW < 520 ? 0.42 : 0.5;
  const bandCenterY = usableTop + usableH * verticalAlign;

  // Binary search minimum distance where projected width <= usableW AND projected height <= usableH
  let lo = 55;
  let hi = 340;
  let targetZOffset = 0;

  for (let iter = 0; iter < 24; iter++) {
    const mid = (lo + hi) / 2;
    const b = projectBounds(mid, 0);
    const w = b.maxX - b.minX;
    const h = b.maxY - b.minY;
    if (w <= usableW && h <= usableH) {
      hi = mid;
    } else {
      lo = mid;
    }
  }

  let dist = hi;

  // Shift targetZ so the projected rack vertical midpoint lands squarely at bandCenterY
  for (let step = 0; step < 5; step++) {
    const b = projectBounds(dist, targetZOffset);
    const projMidY = (b.minY + b.maxY) / 2;
    const errPx = bandCenterY - projMidY;
    if (Math.abs(errPx) < 0.5) break;
    // Moving targetZ forward (+z) shifts the rack UP on screen (smaller screen Y)
    const pxPerCm = Math.max(1, (b.maxY - b.minY) / (halfD * 2));
    targetZOffset -= errPx / pxPerCm;
  }

  // Final guard: if vertical shift slightly widened the near edge, bump dist just enough to keep all 4 margins exact
  for (let guard = 0; guard < 10; guard++) {
    const b = projectBounds(dist, targetZOffset);
    if (
      b.minX >= sidePadPx - 0.5 &&
      b.maxX <= safeW - sidePadPx + 0.5 &&
      b.minY >= usableTop - 0.5 &&
      b.maxY <= usableBottom + 0.5
    ) {
      break;
    }
    dist *= 1.03;
  }

  const tz = rackZ + targetZOffset;
  return {
    pos: [0, rackFloorY + sinA * dist, tz + cosA * dist],
    target: [0, rackFloorY, tz],
    dist,
  };
}
