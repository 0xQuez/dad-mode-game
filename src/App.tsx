import { useEffect } from "react";
import { useGameState } from "./state/useGameState";
import { DishwasherScene } from "./scene/DishwasherScene";
import { TopBar } from "./ui/TopBar";
import { DirtyDishesPanel } from "./ui/DirtyDishesPanel";
import type { ScreenPick } from "./scene/RackPicker";
import { useCallback, useRef } from "react";
import { ControlDock } from "./ui/ControlDock";
import { WashModal } from "./ui/WashModal";
import { LevelDrawer } from "./ui/LevelDrawer";
import "./App.css";

export default function App() {
  const g = useGameState();
  const pickRef = useRef<ScreenPick | null>(null);
  const onPickReady = useCallback((pick: ScreenPick | null) => {
    pickRef.current = pick;
  }, []);
  const pickAtScreen = useCallback((cx: number, cy: number) => pickRef.current?.(cx, cy) ?? null, []);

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
        const k = e.key.toLowerCase();
        if (k === "r" || k === "e") {
          e.preventDefault();
          g.cyclePose(e.shiftKey ? -1 : 1);
        } else if (k === "q") {
          e.preventDefault();
          g.cyclePose(-1);
        } else if (k === "w" || (k === "x" && !e.shiftKey)) {
          e.preventDefault();
          g.rotateAxis("x", 1);
        } else if (k === "s" || (k === "x" && e.shiftKey)) {
          e.preventDefault();
          g.rotateAxis("x", -1);
        } else if (k === "d" || (k === "y" && !e.shiftKey)) {
          e.preventDefault();
          g.rotateAxis("y", 1);
        } else if (k === "a" || (k === "y" && e.shiftKey)) {
          e.preventDefault();
          g.rotateAxis("y", -1);
        } else if (k === "z" && !e.shiftKey) {
          e.preventDefault();
          g.rotateAxis("z", 1);
        } else if (k === "z" && e.shiftKey) {
          e.preventDefault();
          g.rotateAxis("z", -1);
        } else if (e.key === "Tab") {
          e.preventDefault();
          g.switchRack();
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

  // Right-click on the scene steps to the next pose (Shift+right-click: previous).
  const canCycle = Boolean(g.selection) && !g.levelDrawerOpen && !g.washResult;
  const cyclePose = g.cyclePose;
  useEffect(() => {
    if (!canCycle) return;
    const onContextMenu = (e: MouseEvent) => {
      if (!(e.target instanceof Element) || !e.target.closest(".scene-canvas-wrap")) return;
      e.preventDefault();
      cyclePose(e.shiftKey ? -1 : 1);
    };
    window.addEventListener("contextmenu", onContextMenu);
    return () => window.removeEventListener("contextmenu", onContextMenu);
  }, [canCycle, cyclePose]);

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
          onPickReady={onPickReady}
        />
        <DirtyDishesPanel
          items={g.level.items}
          placedMap={g.placedMap}
          selection={g.selection}
          activeRack={g.activeRack}
          disabled={g.washPhase === "washing"}
          pickAtScreen={pickAtScreen}
          onPickItem={g.selectItem}
          onHoverAt={g.hoverGhostAt}
          onCancel={g.cancelSelection}
        />

        <div className="stage-hint" aria-live="polite">
          {g.washPhase === "washing"
            ? "Running wash cycle…"
            : g.selection
              ? "Drag to position · Rotate (R / right-click) for the next pose · Tap Place"
              : g.level.teaches}
        </div>
      </main>

      <footer className="hud-footer">
        <ControlDock
          activeRack={g.activeRack}
          selection={g.selection}
          ghostPreview={g.ghostPreview}
          canUndo={g.canUndo}
          placedCount={g.placedVisuals.length}
          totalItems={g.level.items.length}
          anySprayBlocked={g.anySprayBlocked}
          washPhase={g.washPhase}
          onRotateAxis={g.rotateAxis}
          onCyclePose={g.cyclePose}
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