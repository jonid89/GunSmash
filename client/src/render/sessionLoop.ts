import { BuildingType, GAME_CONFIG, heldVisualId, isBossWave, playerOccupiesCell } from "@zombs/shared";
import type { Room } from "@colyseus/sdk";
import { Graphics, type Application, type Container } from "pixi.js";
import { followLocalPlayer } from "./camera";
import { paintCollisionDebug } from "./collisionDebug";
import { tickTutorialCues } from "./tutorialCues";
import { setLocalHeldVisual, tickPlayerRigs } from "./views/PlayerView";
import { setZombieAnimFocus, tickZombieRigs } from "./views/ZombieView";
import { startBuildPreview } from "./buildPreview";
import { startMinimapLoop } from "./minimap";
import { playLocal, setListenerPosition, SFX } from "../audio";
import { localPartyWave, paintCycleBar, startWaveHud } from "../ui/hud";
import { localPartyId } from "../net/party";
import { iterateMap, forEachMap } from "../net/schemaMaps";
import { getActiveTool } from "../ui/buildHotbar";

export function startSessionLoop(
  room: Room,
  app: Application,
  world: Container,
  nightOverlay: { alpha: number },
  minimap: Graphics,
  grid: Graphics,
): void {
  startWaveHud(room, (wavePhase) => {
    nightOverlay.alpha = wavePhase === GAME_CONFIG.WAVES.PHASE_NIGHT ? 0.4 : 0;
  });
  const updatePreview = startBuildPreview(world, grid, room);
  const collisionOverlay = new Graphics();
  collisionOverlay.eventMode = "none";
  world.addChild(collisionOverlay);
  let lastWavePhase: number | undefined;
  let joinCyclePlayed = false;
  let onDoor = false;

  app.ticker.add(() => {
    const now = performance.now();
    tickPlayerRigs(now, app.ticker.deltaMS);
    tickTutorialCues(now);
    setLocalHeldVisual(heldVisualId(getActiveTool().toLowerCase()));
    tickZombieRigs(now, app.ticker.deltaMS);
    const local = room.state.players.get(room.sessionId) as
      | { x: number; y: number; hp?: number; isDead?: boolean }
      | undefined;
    if (local) {
      followLocalPlayer(app, world, local.x, local.y);
      setListenerPosition(local.x, local.y);
      setZombieAnimFocus(local.x, local.y);
      const steppedOnDoor = !local.isDead && (local.hp ?? 1) > 0 && playerOnDoor(room, local);
      if (steppedOnDoor && !onDoor) {
        playLocal(SFX.walkOnDoor);
      }
      onDoor = steppedOnDoor;
    }
    const wave = localPartyWave(room);
    if (!joinCyclePlayed) {
      lastWavePhase = wave.wavePhase;
      joinCyclePlayed = playLocal(
        wave.wavePhase === GAME_CONFIG.WAVES.PHASE_NIGHT ? SFX.nightStart : SFX.dayStart,
      );
    } else if (wave.wavePhase !== lastWavePhase) {
      lastWavePhase = wave.wavePhase;
      playLocal(cycleSfx(wave.wavePhase, wave.waveIndex));
    }
    paintCycleBar(wave.wavePhase, wave.phaseEndTime);
    updatePreview();
    paintCollisionDebug(collisionOverlay, room);
  });
  startMinimapLoop(minimap, () => {
    const partyId = localPartyId(room);
    return {
      localId: room.sessionId,
      ...(partyId ? { partyId } : {}),
      players: iterateMap(room.state.players),
      buildings: iterateMap(room.state.buildings),
    };
  });
}

function cycleSfx(wavePhase: number, waveIndex: number) {
  if (wavePhase === GAME_CONFIG.WAVES.PHASE_NIGHT) {
    return isBossWave(waveIndex) ? SFX.bossWaveStart : SFX.nightStart;
  }
  return SFX.dayStart;
}

function playerOnDoor(
  room: Room,
  player: { x: number; y: number; hp?: number },
): boolean {
  let onDoor = false;
  forEachMap(
    room.state.buildings,
    (building: { type?: string; x?: number; y?: number }) => {
      if (building.type !== BuildingType.DOOR) {
        return;
      }
      if (playerOccupiesCell(building.x ?? 0, building.y ?? 0, player)) {
        onDoor = true;
      }
    },
  );
  return onDoor;
}

