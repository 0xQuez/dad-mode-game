import { useMemo } from "react";
import * as THREE from "three";

let sharedGradient: THREE.DataTexture | null = null;

/** Three-step toon ramp so the lobby reads as chunky Nintendo / toy plastic. */
export function getToonGradient(): THREE.DataTexture {
  if (sharedGradient) return sharedGradient;
  const data = new Uint8Array([70, 150, 255]);
  const tex = new THREE.DataTexture(data, 3, 1, THREE.RedFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  sharedGradient = tex;
  return tex;
}

export function useToonGradient(): THREE.DataTexture {
  return useMemo(() => getToonGradient(), []);
}

export function roundedRadius(size: readonly [number, number, number], factor = 0.08): number {
  const min = Math.min(size[0], size[1], size[2]);
  return Math.max(0.008, Math.min(min * factor, min * 0.45));
}
