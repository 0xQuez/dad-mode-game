import { useEffect } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { DISHWASHER, type RackId } from "../engine";

export interface RackProjection {
  /** Rack-local cm (the engine's placement coordinates). */
  x: number;
  z: number;
  /** Whether the projected point lies on this rack's floor (with a small margin). */
  inside: boolean;
}

export interface ScreenProjection {
  bottom: RackProjection | null;
  top: RackProjection | null;
}

/** Where a screen point lands on each rack's floor plane, or null outside the canvas. */
export type ScreenPick = (clientX: number, clientY: number) => ScreenProjection | null;

/**
 * Lets DOM elements outside the canvas (the Dirty Dishes panel) turn a screen
 * point into rack positions. Casts the pointer ray onto each rack's floor plane,
 * using the rack groups' live transforms so the rolled-out slide is respected.
 * The caller decides which rack a dragged dish belongs on (see DirtyDishesPanel).
 */
export function RackPicker({ onReady }: { onReady: (pick: ScreenPick | null) => void }) {
  const { camera, gl, scene } = useThree();
  useEffect(() => {
    const raycaster = new THREE.Raycaster();
    const pick: ScreenPick = (clientX, clientY) => {
      const rect = gl.domElement.getBoundingClientRect();
      if (clientX < rect.left || clientX > rect.right || clientY < rect.top || clientY > rect.bottom) return null;
      const ndc = new THREE.Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
      raycaster.setFromCamera(ndc, camera);
      scene.updateMatrixWorld();
      const out: ScreenProjection = { bottom: null, top: null };
      for (const rack of ["bottom", "top"] as RackId[]) {
        const group = scene.getObjectByName("rack-" + rack);
        if (!group) continue;
        const r = DISHWASHER.racks[rack];
        const planePoint = group.localToWorld(new THREE.Vector3(0, r.floorY, 0));
        const normal = new THREE.Vector3(0, 1, 0).transformDirection(group.matrixWorld);
        const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(normal, planePoint);
        const hit = raycaster.ray.intersectPlane(plane, new THREE.Vector3());
        if (!hit) continue;
        const local = group.worldToLocal(hit.clone());
        const margin = 6;
        const inside =
          local.x >= r.minX - margin && local.x <= r.maxX + margin && local.z >= r.minZ - margin && local.z <= r.maxZ + margin;
        out[rack] = { x: local.x, z: local.z, inside };
      }
      return out;
    };
    onReady(pick);
    return () => onReady(null);
  }, [camera, gl, scene, onReady]);
  return null;
}
