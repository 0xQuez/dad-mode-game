import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { BOTTOM_FLOOR_Y, TOP_FLOOR_Y } from "./gridCoords.ts";
import {
  computeFrontCameraFit,
  convexHull2D,
  projectRackOutline,
} from "./rackProjection.ts";

describe("rackProjection", () => {
  it("computes convex hull discarding interior points", () => {
    const hull = convexHull2D([
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 10 },
      { x: 0, y: 10 },
      { x: 5, y: 5 },
      { x: 3, y: 7 },
    ]);
    expect(hull).toHaveLength(4);
  });

  it.each([
    ["mobile portrait 390x844", 390, 844, 96, 162],
    ["tall mobile 430x932", 430, 932, 96, 162],
    ["desktop 1280x800", 1280, 800, 96, 162],
    ["short landscape 900x520", 900, 520, 88, 152],
  ])(
    "frames both racks inside the safe zone above the tray on %s",
    (_label, w, h, topPad, bottomPad) => {
      const fit = computeFrontCameraFit(w, h, 40, topPad, bottomPad);
      const cam = new THREE.PerspectiveCamera(40, w / h, 1, 450);
      cam.position.set(...fit.pos);
      cam.lookAt(...fit.target);
      cam.updateMatrixWorld();

      const top = projectRackOutline("top", TOP_FLOOR_Y, 4, cam, w, h, 5);
      const bottom = projectRackOutline("bottom", BOTTOM_FLOOR_Y, 4, cam, w, h, 5);

      // Top rack sits above bottom rack and below top HUD
      expect(top.minY).toBeGreaterThanOrEqual(topPad - 12);
      expect(top.maxY).toBeLessThan(bottom.minY + 18);

      // Bottom rack is completely above the Next-up tray (y <= h - bottomPad)
      expect(bottom.maxY).toBeLessThanOrEqual(h - bottomPad + 6);

      // Both racks sit inside viewport horizontal bounds
      expect(top.minX).toBeGreaterThan(0);
      expect(top.maxX).toBeLessThan(w);
      expect(bottom.minX).toBeGreaterThan(0);
      expect(bottom.maxX).toBeLessThan(w);
    },
  );
});
