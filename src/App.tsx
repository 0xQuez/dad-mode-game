import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { GridDishwasherScene } from "./scene/GridDishwasherScene.tsx";
import { StartLobby } from "./ui/StartLobby.tsx";
import * as music from "./audio/music.ts";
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
import { StartFlash } from "./ui/StartFlash.tsx";
import { OrientationPanel } from "./ui/OrientationPanel.tsx";
import { OrientationThumbBaker } from "./ui/OrientationThumbs.tsx";
import { orientationOptionsFor, pickIdleGhostPreview, previewAtAnchor } from "./state/orientationOptions.ts";
import { FOOTPRINTS } from "./engine/grid/index.ts";
import { loadTutorialSeen, saveTutorialSeen, shouldOpenTutorialOnLevelStart } from "./ui/tutorial/tutorialStorage.ts";

const TutorialOverlay = lazy(() => import("./ui/tutorial/TutorialOverlay.tsx"));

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
  const [startFlash, setStartFlash] = useState(false);
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const [pendingLevelId, setPendingLevelId] = useState<string | null>(null);

  const { completeTransition, skipTransition } = game;
  const handleCompleteTransition = useCallback(() => {
    setTransitionSample(null);
    completeTransition();
  }, [completeTransition]);

  const handleSkipTransition = useCallback(() => {
    setTransitionSample(null);
    skipTransition();
  }, [skipTransition]);

  const orientationActive =
    game.phase === "overhead" &&
    Boolean(game.selectedItem) &&
    Boolean(game.selectedOrientationId) &&
    !game.draggingItemId &&
    !game.swappingRack &&
    Boolean(game.selectedItem && !game.placedIds.has(game.selectedItem.id));

  const orientationOptions = useMemo(() => {
    if (!orientationActive || !game.selectedItem) return [];
    return orientationOptionsFor(game.selectedItem, game.racks[game.activeRack], game.placements, game.itemMap);
  }, [orientationActive, game.selectedItem, game.racks, game.activeRack, game.placements, game.itemMap]);

  const idlePreview = useMemo(() => {
    if (!orientationActive || !game.selectedItem || !game.selectedOrientationId) return null;
    const anchor = game.editAnchor;
    if (anchor && anchor.itemId === game.selectedItem.id) {
      // Editing: stay at the dish's current spot, red if this orientation doesn't fit there.
      return previewAtAnchor(
        game.selectedItem,
        game.selectedOrientationId,
        game.racks[game.activeRack],
        anchor,
        game.placements,
        game.itemMap,
      );
    }
    return pickIdleGhostPreview(
      game.selectedItem,
      game.selectedOrientationId,
      game.racks[game.activeRack],
      game.placements,
      game.itemMap,
    );
  }, [orientationActive, game.selectedItem, game.selectedOrientationId, game.racks, game.activeRack, game.placements, game.itemMap, game.editAnchor]);

  const { cycleSelectedOrientation, setSelectedOrientation, clearSelection, commitEditPlacement, selectedItem, selectedOrientationId } = game;
  const canSetOrientation = Boolean(idlePreview && idlePreview.kind !== "invalid");
  useEffect(() => {
    if (!orientationActive || !selectedItem) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;
      if (e.key === "r" || e.key === "R") {
        e.preventDefault();
        cycleSelectedOrientation();
        return;
      }
      if (e.key === "Escape") {
        clearSelection();
        return;
      }
      if (e.key === "Enter") {
        // A focused button (Set or ✕) handles its own Enter; otherwise Enter means Set.
        if (target && target.closest("button, a, [role=button]")) return;
        e.preventDefault();
        commitEditPlacement();
        return;
      }
      if (/^[1-6]$/.test(e.key)) {
        const fp = FOOTPRINTS[selectedItem.archetype][Number(e.key) - 1];
        if (fp) {
          e.preventDefault();
          setSelectedOrientation(fp.orientationId);
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [orientationActive, selectedItem, selectedOrientationId, cycleSelectedOrientation, setSelectedOrientation, clearSelection, commitEditPlacement]);

  const showKitchen = game.phase === "start" || startFlash;
  const show3D =
    game.phase === "transition" ||
    game.phase === "inventory" ||
    game.phase === "pullout" ||
    game.phase === "front" ||
    game.phase === "overhead" ||
    game.phase === "washing" ||
    game.phase === "score";

  const hudArriveVisible = false;
  const showPinnedTray = game.phase === "overhead";

  useEffect(() => {
    const unlock = () => {
      music.unlockMusic();
    };
    window.addEventListener("pointerdown", unlock, { once: true });
    window.addEventListener("keydown", unlock, { once: true });
    window.addEventListener("touchstart", unlock, { once: true });
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
      window.removeEventListener("touchstart", unlock);
    };
  }, []);

  useEffect(() => {
    const menuPhase = game.phase === "start" || game.phase === "levelSelect";
    if (menuPhase && game.settings.musicEnabled) music.startMusic();
    else music.stopMusic();
  }, [game.phase, game.settings.musicEnabled]);

  const { goToLevelSelect } = game;
  const handleStart = useCallback(() => {
    music.unlockMusic();
    setStartFlash(true);
  }, []);

  const handleFlashPeak = useCallback(() => {
    goToLevelSelect();
  }, [goToLevelSelect]);

  const handleFlashDone = useCallback(() => {
    setStartFlash(false);
  }, []);

  const { startLevel } = game;
  const handleSelectLevel = useCallback(
    (levelId: string) => {
      if (shouldOpenTutorialOnLevelStart(loadTutorialSeen())) {
        setPendingLevelId(levelId);
        setTutorialOpen(true);
        return;
      }
      startLevel(levelId);
    },
    [startLevel],
  );

  const handleOpenHowToPlay = useCallback(() => {
    setPendingLevelId(null);
    setTutorialOpen(true);
  }, []);

  const handleCloseTutorial = useCallback(() => {
    saveTutorialSeen();
    setTutorialOpen(false);
    const nextLevelId = pendingLevelId;
    setPendingLevelId(null);
    if (nextLevelId) startLevel(nextLevelId);
  }, [pendingLevelId, startLevel]);

  return (
    <main style={{ width: "100%", height: viewportH ? `${viewportH}px` : "100svh", maxHeight: "100svh", position: "relative", overflow: "hidden", touchAction: "none" }}>
      {showKitchen && <StartLobby />}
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
          idlePreview={idlePreview}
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
          onMoveEditAnchor={game.setEditAnchor}
          onProjectedRacks={setProjectedRacks}
          transitionSample={game.phase === "transition" ? transitionSample : null}
        />
      )}

      {game.phase === "start" && (
        <StartScreen
          onStart={handleStart}
          onOpenSettings={() => game.setSettingsOpen(true)}
        />
      )}

      <StartFlash active={startFlash} onPeak={handleFlashPeak} onDone={handleFlashDone} />

      {game.phase === "levelSelect" && (
        <LevelSelect
          progress={game.progress}
          onSelectLevel={handleSelectLevel}
          onBack={game.goToStart}
          onOpenSettings={() => game.setSettingsOpen(true)}
          onOpenHowToPlay={handleOpenHowToPlay}
        />
      )}

      {tutorialOpen && (
        <Suspense fallback={null}>
          <TutorialOverlay onClose={handleCloseTutorial} />
        </Suspense>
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
          hideRotate={orientationActive}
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
            onLongPressItem={game.selectInventoryItem}
            swappingRack={game.swappingRack}
            onSwapRack={game.swapRack}
            onRequestStartWash={game.requestStartWash}
            orientationOpen={orientationActive}
          />
        </div>
      )}


      {orientationActive && game.selectedItem && game.selectedOrientationId && (
        <OrientationPanel
          item={game.selectedItem}
          options={orientationOptions}
          currentOrientationId={game.selectedOrientationId}
          onPick={game.setSelectedOrientation}
          onSnap={game.tickOrientationSnap}
          onClose={game.clearSelection}
          onSet={game.commitEditPlacement}
          canSet={canSetOrientation}
        />
      )}
      {orientationActive && idlePreview && (
        <span
          hidden
          data-ghost-anchor={`${idlePreview.x},${idlePreview.z}`}
          data-ghost-kind={idlePreview.kind}
        />
      )}
      {orientationActive && idlePreview?.kind === "invalid" && idlePreview.reason && !game.hoverCell && !game.blockedFeedback && (
        <div className="orient-ghost-reason" role="status" data-orient-ghost-reason="true">
          ✕ {idlePreview.reason}
        </div>
      )}
      <OrientationThumbBaker prebake={game.phase === "overhead" ? game.level.items : undefined} />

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
