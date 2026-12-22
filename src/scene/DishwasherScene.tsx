import { useState } from "react";
import { Canvas } from "@react-three/fiber";
import {
  DISHWASHER,
  getMask,
  type PlacementResult,
  type RackId,
  type Vec3,
} from "../engine";
import type { ActiveSelection, CameraPreset, PlacedVisual, WashPhase } from "../state/useGameState";
import { DishwasherTub } from "./DishwasherTub";
import { ItemMesh, type ItemVisualMode } from "./ItemMesh";
import { InteractionLayer } from "./InteractionLayer";
import { CameraRig } from "./CameraRig";
import { RackPicker, type ScreenPick } from "./RackPicker";

interface DishwasherSceneProps {
  placedVisuals: PlacedVisual[];
  activeRack: RackId;
  selection: ActiveSelection | null;
  ghostPreview: PlacementResult | null;
  cameraPreset: CameraPreset;
  cameraTrigger: number;
  voxelXRay: boolean;
  washPhase: WashPhase;
  anySprayBlocked: boolean;
  onSelectPlaced: (itemId: string) => void;
  onMoveGhost: (x: number, z: number) => void;
  onPickReady?: (pick: ScreenPick | null) => void;
}

export function DishwasherScene({
  placedVisuals,
  activeRack,
  selection,
  ghostPreview,
  cameraPreset,
  cameraTrigger,
  voxelXRay,
  washPhase,
  anySprayBlocked,
  onSelectPlaced,
  onMoveGhost,
  onPickReady,
}: DishwasherSceneProps) {
  const [draggingItem, setDraggingItem] = useState(false);

  const renderPlacedOnRack = (rack: RackId) =>
    placedVisuals
      .filter((v) => v.req.rack === rack && v.req.itemId !== selection?.itemId)
      .map((v) => {
        if (!v.result.pivot) return null;
        return (
          <ItemMesh
            key={v.req.itemId}
            itemId={v.req.itemId}
            archetype={v.archetype}
            orientation={v.req.orientation}
            pivot={v.result.pivot}
            anchor={v.result.anchor}
            leanDeg={v.result.leanDeg}
            leanAxis={v.result.leanAxis}
            mode="placed"
            sprayBlocked={v.result.sprayWandBlocked}
            voxelXRay={voxelXRay}
            onSelect={onSelectPlaced}
          />
        );
      });

  const renderGhostOnRack = (rack: RackId) => {
    if (!selection || selection.rack !== rack) return null;
    const mask = getMask(selection.archetype, selection.orientation);
    const rackSpec = DISHWASHER.racks[rack];
    const fallbackPivot: Vec3 = [selection.x, rackSpec.floorY + mask.pivot[1] + 0.5, selection.z];
    const pivot = ghostPreview?.ok && ghostPreview.pivot ? ghostPreview.pivot : fallbackPivot;
    let mode: ItemVisualMode = "ghostInvalid";
    if (ghostPreview?.ok) {
      mode = ghostPreview.sprayWandBlocked ? "ghostWarn" : "ghostValid";
    }
    return (
      <ItemMesh
        key={"ghost-" + selection.itemId}
        itemId={selection.itemId}
        archetype={selection.archetype}
        orientation={selection.orientation}
        pivot={pivot}
        anchor={ghostPreview?.ok ? ghostPreview.anchor : null}
        leanDeg={ghostPreview?.ok ? ghostPreview.leanDeg : 0}
        leanAxis={ghostPreview?.ok ? ghostPreview.leanAxis : null}
        mode={mode}
        selected
        voxelXRay={voxelXRay}
      />
    );
  };

  // Show subtle amber clearance ring whenever placing an item on the bottom rack that gets close to the spray wand
  const showSubtleClearance = Boolean(
    selection &&
      selection.rack === "bottom" &&
      (getMask(selection.archetype, selection.orientation).sizeCm[1] >= 18),
  );

  return (
    <div className="scene-canvas-wrap">
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ position: [66, 68, 92], fov: 38, near: 1, far: 600 }}
        gl={{ antialias: true }}
      >
        <color attach="background" args={["#0f172a"]} />
        <ambientLight intensity={0.65} />
        <hemisphereLight args={["#e2e8f0", "#334155", 0.55]} />
        <directionalLight
          position={[55, 110, 85]}
          intensity={1.35}
          castShadow
          shadow-mapSize-width={1024}
          shadow-mapSize-height={1024}
          shadow-camera-left={-65}
          shadow-camera-right={65}
          shadow-camera-top={65}
          shadow-camera-bottom={-65}
        />
        <directionalLight position={[-60, 45, -40]} intensity={0.45} color="#cbd5e1" />

        <DishwasherTub
          activeRack={activeRack}
          washPhase={washPhase}
          anySprayBlocked={anySprayBlocked}
          showSubtleClearance={showSubtleClearance}
          prongWarn={ghostPreview?.reason === "prongCollision"}
          basketWarn={ghostPreview?.reason === "basketCollision"}
          bottomChildren={
            <>
              {renderPlacedOnRack("bottom")}
              {renderGhostOnRack("bottom")}
              <InteractionLayer
                rack="bottom"
                active={Boolean(selection && selection.rack === "bottom" && washPhase === "idle")}
                onMoveGhost={onMoveGhost}
                onDraggingChange={setDraggingItem}
              />
            </>
          }
          topChildren={
            <>
              {renderPlacedOnRack("top")}
              {renderGhostOnRack("top")}
              <InteractionLayer
                rack="top"
                active={Boolean(selection && selection.rack === "top" && washPhase === "idle")}
                onMoveGhost={onMoveGhost}
                onDraggingChange={setDraggingItem}
              />
            </>
          }
        />

        {onPickReady && <RackPicker onReady={onPickReady} />}
        <CameraRig
          preset={cameraPreset}
          trigger={cameraTrigger}
          orbitEnabled={!draggingItem}
        />
      </Canvas>
    </div>
  );
}
