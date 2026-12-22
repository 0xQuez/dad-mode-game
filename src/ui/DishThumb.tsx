import { Canvas, useThree } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { CanonicalDish } from "../scene/ItemMesh";
import { defaultOrientation, getMask, getPoseMatrix, type ItemArchetype } from "../engine";

/** Thumbnail pose per archetype: the dish's natural resting look, slightly turned for depth. */
const THUMB_POSE: Partial<Record<ItemArchetype, string>> = {
  smallPlate: "upright",
  dinnerPlate: "upright",
  bowl: "upsideDown",
  saucepan: "upsideDown",
};

/** Frame the dish from its voxel-mask bounds (deterministic; no scene measuring). */
function FitCamera({ archetype }: { archetype: ItemArchetype }) {
  const get = useThree((st) => st.get);
  useEffect(() => {
    const { camera: rawCam, invalidate } = get();
    const camera = rawCam as THREE.PerspectiveCamera;
    const m = getMask(archetype, THUMB_POSE[archetype] ?? defaultOrientation(archetype));
    const radius = Math.max(4, Math.hypot(m.sizeCm[0], m.sizeCm[1], m.sizeCm[2]) / 2);
    const dist = (radius / Math.sin(THREE.MathUtils.degToRad(camera.fov / 2))) * 0.55;
    const center = new THREE.Vector3(0, m.sizeCm[1] / 2, 0);
    const dir = new THREE.Vector3(0.55, 0.5, 1).normalize();
    camera.position.copy(center).addScaledVector(dir, dist);
    camera.lookAt(center);
    camera.near = Math.max(0.1, dist - radius * 2);
    camera.far = dist + radius * 4;
    camera.updateProjectionMatrix();
    invalidate();
  }, [get, archetype]);
  return null;
}

function ThumbScene({ archetype }: { archetype: ItemArchetype }) {
  const quat = useMemo(() => {
    const m = getPoseMatrix(archetype, THUMB_POSE[archetype] ?? defaultOrientation(archetype));
    const mat4 = new THREE.Matrix4().set(m[0], m[1], m[2], 0, m[3], m[4], m[5], 0, m[6], m[7], m[8], 0, 0, 0, 0, 1);
    const q = new THREE.Quaternion().setFromRotationMatrix(mat4);
    // Turn slightly so round dishes read as 3D rather than flat silhouettes.
    return new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -0.35).multiply(q);
  }, [archetype]);
  return (
    <>
      <ambientLight intensity={0.8} />
      <directionalLight position={[4, 8, 6]} intensity={1.6} />
      <group quaternion={quat}>
        <CanonicalDish archetype={archetype} mode="placed" />
      </group>
      <FitCamera archetype={archetype} />
    </>
  );
}

/** Mini render of the actual dish mesh, used by the Dirty Dishes panel. */
export function DishThumb({ archetype, size = 72 }: { archetype: ItemArchetype; size?: number }) {
  return (
    <div className="dish-thumb" style={{ width: size, height: size }} aria-hidden="true">
      <Canvas frameloop="demand" dpr={[1, 2]} camera={{ fov: 30, near: 0.1, far: 500 }} gl={{ alpha: true, antialias: true }}>
        <ThumbScene archetype={archetype} />
      </Canvas>
    </div>
  );
}
