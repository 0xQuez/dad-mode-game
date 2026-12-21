import { useEffect, useRef } from "react";
import * as THREE from "three";
import type { ThreeEvent } from "@react-three/fiber";
import { DISHWASHER, type RackId } from "../engine";

interface InteractionLayerProps {
  rack: RackId;
  active: boolean;
  onMoveGhost: (x: number, z: number) => void;
  onDraggingChange: (dragging: boolean) => void;
}

export function InteractionLayer({
  rack,
  active,
  onMoveGhost,
  onDraggingChange,
}: InteractionLayerProps) {
  const meshRef = useRef<THREE.Mesh>(null);
  const draggingRef = useRef(false);
  const r = DISHWASHER.racks[rack];

  useEffect(() => {
    const endDrag = () => {
      if (draggingRef.current) {
        draggingRef.current = false;
        onDraggingChange(false);
      }
    };
    window.addEventListener("pointerup", endDrag);
    window.addEventListener("pointercancel", endDrag);
    return () => {
      window.removeEventListener("pointerup", endDrag);
      window.removeEventListener("pointercancel", endDrag);
    };
  }, [onDraggingChange]);

  useEffect(() => {
    if (!active && draggingRef.current) {
      draggingRef.current = false;
      onDraggingChange(false);
    }
  }, [active, onDraggingChange]);

  if (!active) return null;

  const updateFromEvent = (e: ThreeEvent<PointerEvent>) => {
    if (!meshRef.current) return;
    // Transform world intersection point into the rack group's local coordinates
    const parent = meshRef.current.parent;
    const local = parent ? parent.worldToLocal(e.point.clone()) : e.point;
    onMoveGhost(local.x, local.z);
  };

  const handleDown = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    draggingRef.current = true;
    onDraggingChange(true);
    updateFromEvent(e);
  };

  const handleMove = (e: ThreeEvent<PointerEvent>) => {
    if (!draggingRef.current) return;
    e.stopPropagation();
    updateFromEvent(e);
  };

  const handleUp = (e: ThreeEvent<PointerEvent>) => {
    if (!draggingRef.current) return;
    e.stopPropagation();
    draggingRef.current = false;
    onDraggingChange(false);
  };

  return (
    <mesh
      ref={meshRef}
      position={[(r.minX + r.maxX) / 2, r.floorY + 0.3, (r.minZ + r.maxZ) / 2]}
      rotation={[-Math.PI / 2, 0, 0]}
      onPointerDown={handleDown}
      onPointerMove={handleMove}
      onPointerUp={handleUp}
    >
      {/* Slightly oversized plane so dragging near edges stays smooth */}
      <planeGeometry args={[r.maxX - r.minX + 18, r.maxZ - r.minZ + 18]} />
      <meshBasicMaterial transparent opacity={0} depthWrite={false} />
    </mesh>
  );
}
