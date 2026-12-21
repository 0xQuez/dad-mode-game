import { useEffect } from "react";
import { useGameState } from "./state/useGameState";
import { DishwasherScene } from "./scene/DishwasherScene";
import { TopBar } from "./ui/TopBar";
import { ItemTray } from "./ui/ItemTray";
import { ControlDock } from "./ui/ControlDock";
import { WashModal } from "./ui/WashModal";
import { LevelDrawer } from "./ui/LevelDrawer";
import "./App.css";

export default function App() {
  const g = useGameState();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === "Escape") {
        if (g.levelDrawerOpen) g.setLevelDrawerOpen(false);
        else if (g.washResult) g.dismissWashModal();
        else if (g.selection) g.cancelSelection();
        return;
      }
      if (g.levelDrawerOpen || g.washResult) return;
      if (g.selection) {
        if (e.key === "r" || e.key === "R") {
          e.preventDefault();
          g.rotateSelected();
        } else if (e.key === "f" || e.key === "F") {
          e.preventDefault();
          g.tiltSelected();
        } else if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          g.confirmPlace();
        } else if (e.key === "Backspace" || e.key === "Delete") {
          e.preventDefault();
          g.removeSelected();
        }
        return;
      }
      if (e.key === "1") g.chooseCameraPreset("threeQuarter");
      else if (e.key === "2") g.chooseCameraPreset("top");
      else if (e.key === "3") g.chooseCameraPreset("side");
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [g]);

  return (
    <div className="app-shell">
      <TopBar
        level={g.level}
        progress={g.saved.levels[g.level.id]}
        cameraPreset={g.cameraPreset}
        voxelXRay={g.voxelXRay}
        muted={g.saved.muted}
        onOpenLevels={() => g.setLevelDrawerOpen(true)}
        onCameraPreset={g.chooseCameraPreset}
        onToggleXRay={g.toggleVoxelXRay}
        onToggleMute={g.toggleMute}
      />

      <main className="stage">
        <DishwasherScene
          placedVisuals={g.placedVisuals}
          activeRack={g.activeRack}
          selection={g.selection}
          ghostPreview={g.ghostPreview}
          cameraPreset={g.cameraPreset}
          cameraTrigger={g.cameraTrigger}
          voxelXRay={g.voxelXRay}
          washPhase={g.washPhase}
          anySprayBlocked={g.anySprayBlocked}
          onSelectPlaced={g.selectItem}
          onMoveGhost={g.moveGhost}
        />

        <div className="stage-hint" aria-live="polite">
          {g.washPhase === "washing"
            ? "Running wash cycle…"
            : g.selection
              ? "Drag on the rack to position · Rotate / Tilt · Tap Place"
              : g.level.teaches}
        </div>
      </main>

      <footer className="hud-footer">
        <ItemTray
          items={g.level.items}
          placedMap={g.placedMap}
          selection={g.selection}
          onSelectItem={g.selectItem}
        />
        <ControlDock
          activeRack={g.activeRack}
          selection={g.selection}
          ghostPreview={g.ghostPreview}
          canUndo={g.canUndo}
          placedCount={g.placedVisuals.length}
          totalItems={g.level.items.length}
          anySprayBlocked={g.anySprayBlocked}
          washPhase={g.washPhase}
          onRotate={g.rotateSelected}
          onTilt={g.tiltSelected}
          onSwitchRack={g.switchRack}
          onConfirmPlace={g.confirmPlace}
          onRemove={g.removeSelected}
          onCancel={g.cancelSelection}
          onUndo={g.undo}
          onReset={g.resetLevel}
          onStartWash={g.startWash}
        />
      </footer>

      {g.washResult && (g.washPhase === "done" || g.washPhase === "jammed") && (
        <WashModal
          result={g.washResult}
          levelName={"Level " + g.level.index + ": " + g.level.name}
          hasNextLevel={g.levelIndex < g.levels.length - 1}
          onFixLoad={g.dismissWashModal}
          onNextLevel={() => g.selectLevel(g.levelIndex + 1)}
        />
      )}

      {g.levelDrawerOpen && (
        <LevelDrawer
          levels={g.levels}
          activeIndex={g.levelIndex}
          savedLevels={g.saved.levels}
          onSelectLevel={g.selectLevel}
          onClose={() => g.setLevelDrawerOpen(false)}
        />
      )}
    </div>
  );
}