import { useCallback, useEffect, useState } from "react";
import { GridDishwasherScene } from "./scene/GridDishwasherScene.tsx";
import type { ProjectedRacks } from "./scene/rackProjection.ts";
import type { TransitionSample } from "./scene/transitionTimeline.ts";
import { useGridGame } from "./state/useGridGame.ts";
import { GameHud } from "./ui/GameHud.tsx";
import { InventoryIntroScreen, PinnedDishTray } from "./ui/InventorySheet.tsx";
import { KitchenTransition } from "./ui/KitchenTransition.tsx";
import { LevelSelect } from "./ui/LevelSelect.tsx";
import { ScoreScreen } from "./ui/ScoreScreen.tsx";
import { SettingsModal } from "./ui/SettingsModal.tsx";
import { StartScreen } from "./ui/StartScreen.tsx";

export default function App() {
  const game = useGridGame();
  const [projectedRacks, setProjectedRacks] = useState<ProjectedRacks | null>(null);
  const [viewportH, setViewportH] = useState<number | null>(() =>
    typeof window !== "undefined" && window.visualViewport ? Math.round(window.visualViewport.height) : null,
  );
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const sync = () => setViewportH(Math.round(vv.height));
    sync();
    vv.addEventListener("resize", sync);
    vv.addEventListener("scroll", sync);
    return () => {
      vv.removeEventListener("resize", sync);
      vv.removeEventListener("scroll", sync);
    };
  }, []);
  const [transitionSample, setTransitionSample] = useState<TransitionSample | null>(null);

  const { completeTransition, skipTransition } = game;
  const handleCompleteTransition = useCallback(() => {
    setTransitionSample(null);
    completeTransition();
  }, [completeTransition]);

  const handleSkipTransition = useCallback(() => {
    setTransitionSample(null);
    skipTransition();
  }, [skipTransition]);

  const show3D =
    game.phase === "start" ||
    game.phase === "transition" ||
    game.phase === "inventory" ||
    game.phase === "pullout" ||
    game.phase === "front" ||
    game.phase === "overhead" ||
    game.phase === "washing" ||
    game.phase === "score";

  const hudArriveVisible = false;
  const showPinnedTray = game.phase === "overhead";

  return (
    <main style={{ width: "100%", height: viewportH ? `${viewportH}px` : "100svh", maxHeight: "100svh", position: "relative", overflow: "hidden", touchAction: "none" }}>
      {show3D && (
        <GridDishwasherScene
          phase={game.phase}
          racks={game.racks}
          activeRack={game.activeRack}
          swappingRack={game.swappingRack}
          swapTargetRack={game.swapTargetRack}
          overheadAngle={game.settings.overheadAngle}
          placements={game.placements}
          itemMap={game.itemMap}
          selectedItem={game.selectedItem}
          selectedOrientationId={game.selectedOrientationId}
          validAnchors={game.validAnchors}
          hoverCell={game.hoverCell}
          draggingItemId={game.draggingItemId}
          blockedFeedback={game.blockedFeedback}
          onHoverCell={game.setHoverCell}
          onTapCell={game.tryPlaceAtCell}
          onPickupItem={game.pickupPlacedItem}
          onBeginDragPlaced={game.beginDragPlacedItem}
          onFinishDragAtCell={game.finishDragAtCell}
          onFinishDragToTray={game.finishDragToTray}
          onFinishDragOffRack={game.finishDragOffRack}
          onDragOverTrayChange={game.setDragOverTray}
          onProjectedRacks={setProjectedRacks}
          transitionSample={game.phase === "transition" ? transitionSample : null}
        />
      )}

      {game.phase === "start" && (
        <StartScreen
          onStart={game.goToLevelSelect}
          onOpenSettings={() => game.setSettingsOpen(true)}
        />
      )}

      {game.phase === "levelSelect" && (
        <LevelSelect
          progress={game.progress}
          onSelectLevel={game.startLevel}
          onBack={game.goToStart}
          onOpenSettings={() => game.setSettingsOpen(true)}
        />
      )}

      {game.phase === "transition" && (
        <KitchenTransition
          levelIndex={game.level.index}
          levelName={game.level.name}
          onSample={setTransitionSample}
          onComplete={handleCompleteTransition}
          onSkip={handleSkipTransition}
        />
      )}

      {game.phase === "inventory" && (
        <InventoryIntroScreen
          levelIndex={game.level.index}
          levelName={game.level.name}
          items={game.level.items}
          onStartLoading={game.dismissInventoryIntro}
          onOpenSettings={() => game.setSettingsOpen(true)}
        />
      )}

      <div
        style={
          hudArriveVisible && transitionSample
            ? {
                opacity: transitionSample.hudOpacity,
                transform: `translateY(${transitionSample.hudTranslateY.toFixed(1)}px)`,
                pointerEvents: "none",
              }
            : undefined
        }
      >
        <GameHud
          phase={hudArriveVisible ? "front" : game.phase}
          levelIndex={game.level.index}
          levelName={game.level.name}
          totalItems={game.level.items.length}
          placedCount={game.placements.length}
          unplacedItems={game.unplacedItems}
          activeRack={game.activeRack}
          overheadAngle={game.settings.overheadAngle}
          selectedItem={game.selectedItem}
          validAnchors={game.validAnchors}
          canUndo={game.undoStack.length > 0}
          blockedFeedback={game.blockedFeedback}
          draggingItemId={game.draggingItemId}
          dragSource={game.dragOrigin?.source ?? null}
          hoverCell={game.hoverCell}
          liveDragReason={game.liveDragReason}
          liveMatchingSets={game.liveMatchingSets}
          liveNestCount={game.liveNestCount}
          liveCreviceIds={game.liveCreviceIds}
          earlyWashConfirmOpen={game.earlyWashConfirmOpen}
          projectedRacks={projectedRacks}
          onBack={game.goToLevelSelect}
          onUndo={game.undo}
          onOpenSettings={() => game.setSettingsOpen(true)}
          onOpenRack={game.openRackOverhead}
          onSwapRack={game.swapRack}
          onCycleOrientation={game.cycleSelectedOrientation}
          onRequestStartWash={game.requestStartWash}
          onCancelEarlyWash={game.cancelEarlyWash}
          onConfirmStartWash={game.confirmStartWash}
        />
      </div>

      {showPinnedTray && (
        <div
          style={
            hudArriveVisible && transitionSample
              ? {
                  opacity: transitionSample.hudOpacity,
                  transform: `translateY(${transitionSample.hudTranslateY.toFixed(1)}px)`,
                  pointerEvents: "none",
                }
              : undefined
          }
        >
          <PinnedDishTray
            items={game.level.items}
            unplacedItems={game.unplacedItems}
            placements={game.placements}
            activeRack={game.activeRack}
            draggingItemId={game.draggingItemId}
            dragSource={game.dragOrigin?.source ?? null}
            dragOverTray={game.dragOverTray}
            hoverCell={game.hoverCell}
            onTapPlaceItem={game.tapPlaceFromTray}
            onStartDrag={game.beginDragInventoryItem}
            swappingRack={game.swappingRack}
            onSwapRack={game.swapRack}
            onRequestStartWash={game.requestStartWash}
          />
        </div>
      )}

      {game.phase === "score" && game.lastScore && (
        <ScoreScreen
          levelIndex={game.level.index}
          levelName={game.level.name}
          score={game.lastScore}
          itemMap={game.itemMap}
          onKeepTweaking={game.keepTweaking}
          onPlayAgain={game.resetLevel}
          onLevelSelect={game.goToLevelSelect}
        />
      )}

      {game.settingsOpen && (
        <SettingsModal
          settings={game.settings}
          onUpdate={game.updateSettings}
          onClose={() => game.setSettingsOpen(false)}
        />
      )}
    </main>
  );
}
