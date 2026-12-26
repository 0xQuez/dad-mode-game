import { Canvas, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import * as THREE from "three";
import { FOOTPRINTS, getFootprint } from "../engine/grid/index.ts";
import type { DishItem } from "../engine/grid/index.ts";
import { GridDishMesh } from "../scene/GridDishMesh.tsx";

/**
 * Orientation chip thumbnails: mini renders of the real in-game GridDishMesh.
 *
 * WebGL budget: one shared offscreen renderer bakes every chip to a PNG data URL,
 * and the chips themselves are plain <img>s. So the page never holds more than the
 * main scene's context plus this one, however many chips (max 6) are on screen.
 * Results are cached per archetype + variant + orientation.
 */

const THUMB_PX = 144;

interface ThumbRequest {
  readonly key: string;
  readonly item: DishItem;
  readonly orientationId: string;
}

const cache = new Map<string, string>();
const queue: ThumbRequest[] = [];
const listeners = new Set<() => void>();
let version = 0;

function emit() {
  version++;
  for (const l of listeners) l();
}

export function thumbKey(item: Pick<DishItem, "archetype" | "variantId">, orientationId: string): string {
  return `${item.archetype}|${item.variantId}|${orientationId}`;
}

function requestThumb(item: DishItem, orientationId: string) {
  const key = thumbKey(item, orientationId);
  if (cache.has(key) || queue.some((q) => q.key === key)) return;
  queue.push({ key, item, orientationId });
  emit();
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

/** Returns the cached PNG for this chip, or null while it is still being baked. */
export function useOrientationThumb(item: DishItem, orientationId: string): string | null {
  useSyncExternalStore(subscribe, () => version, () => version);
  useEffect(() => {
    requestThumb(item, orientationId);
  }, [item, orientationId]);
  return cache.get(thumbKey(item, orientationId)) || null;
}

function useHasWork(): boolean {
  useSyncExternalStore(subscribe, () => version, () => version);
  return queue.length > 0;
}

function BakeJob({ job, onDone }: { job: ThumbRequest; onDone: (key: string, url: string) => void }) {
  const { gl, scene, camera, size } = useThree();
  const fp = useMemo(() => getFootprint(job.item.archetype, job.orientationId), [job]);

  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    // Measure the real mesh (handles stick out past the footprint), then frame it.
    scene.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(scene);
    const sphere = box.isEmpty()
      ? new THREE.Sphere(new THREE.Vector3(0, 4, 0), 10)
      : box.getBoundingSphere(new THREE.Sphere());
    const radius = Math.max(3, sphere.radius);
    const dist = (radius / Math.sin(THREE.MathUtils.degToRad(cam.fov / 2))) * 1.06;
    const dir = new THREE.Vector3(0.45, 0.62, 1).normalize();
    cam.position.copy(sphere.center).addScaledVector(dir, dist);
    cam.lookAt(sphere.center);
    cam.near = Math.max(0.1, dist - radius * 2.5);
    cam.far = dist + radius * 4;
    cam.aspect = size.width / Math.max(1, size.height);
    cam.updateProjectionMatrix();

    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        gl.render(scene, cam);
        let url = "";
        try {
          url = gl.domElement.toDataURL("image/png");
        } catch {
          url = "";
        }
        onDone(job.key, url);
      });
    });
    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
    };
  }, [job, fp, gl, scene, camera, size, onDone]);

  return (
    <>
      <ambientLight intensity={0.85} />
      <directionalLight position={[30, 80, 50]} intensity={1.7} />
      <directionalLight position={[-40, 30, -30]} intensity={0.45} />
      <GridDishMesh item={job.item} footprint={fp} position={[0, 0, 0]} />
    </>
  );
}

/**
 * Queue thumbnails ahead of time (e.g. every orientation of every dish in the
 * level) so chips show their picture the moment the panel opens.
 */
export function prebakeOrientationThumbs(items: readonly DishItem[]) {
  for (const item of items) {
    for (const fp of FOOTPRINTS[item.archetype]) requestThumb(item, fp.orientationId);
  }
}

/** Mount once near the app root. Renders nothing visible. */
export function OrientationThumbBaker({ prebake }: { prebake?: readonly DishItem[] }) {
  const hasWork = useHasWork();
  useEffect(() => {
    if (!prebake || prebake.length === 0) return;
    // Let the level's own scene settle first, then bake in the background.
    const t = window.setTimeout(() => prebakeOrientationThumbs(prebake), 800);
    return () => window.clearTimeout(t);
  }, [prebake]);
  const [active, setActive] = useState<ThumbRequest | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const [started, setStarted] = useState(false);

  useEffect(() => {
    if (active) setStarted(true);
  }, [active]);

  useEffect(() => {
    if (!active && queue.length > 0) setActive(queue[0]);
  }, [hasWork, active]);

  const finish = (key: string, url: string) => {
    // Cache failures too (as ""), so a broken snapshot can't loop forever.
    cache.set(key, url);
    const i = queue.findIndex((q) => q.key === key);
    if (i >= 0) queue.splice(i, 1);
    setActive(null);
    emit();
  };

  // Mount the single shared canvas on first use and keep it, so context creation
  // happens once rather than on every selection.
  if (!started && !active) return null;

  return (
    <div
      aria-hidden="true"
      data-orientation-thumb-baker="true"
      style={{ position: "fixed", left: -10000, top: 0, width: THUMB_PX, height: THUMB_PX, pointerEvents: "none", opacity: 0 }}
    >
      <Canvas
        frameloop="demand"
        dpr={1}
        camera={{ fov: 28, near: 0.1, far: 800 }}
        gl={{ alpha: true, antialias: true, preserveDrawingBuffer: true }}
        onCreated={({ gl }) => {
          const el = gl.domElement;
          el.addEventListener("webglcontextlost", (e) => {
            e.preventDefault();
            setContextLost(true);
          });
          el.addEventListener("webglcontextrestored", () => setContextLost(false));
        }}
      >
        {active && !contextLost && <BakeJob key={active.key} job={active} onDone={finish} />}
      </Canvas>
    </div>
  );
}
