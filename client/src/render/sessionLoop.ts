import { BuildingType, GAME_CONFIG, clampToMap, heldVisualId, isBossWave, playerOccupiesCell } from "@zombs/shared";
import type { Room } from "@colyseus/sdk";
import { Graphics, type Application, type Container } from "pixi.js";
import { followLocalPlayer } from "./camera";
import { paintCollisionDebug } from "./collisionDebug";
import { tickTutorialCues } from "./tutorialCues";
import { tickTowerShooters } from "./views/BuildingView";
import { findPlayerView, playPlayerKnockDust, setLocalHeldVisual, syncPlayerRig, tickPlayerRigs, type PlayerView } from "./views/PlayerView";
import { getMoveAxes, getPointerAim } from "../input/sample";
import { setZombieAnimFocus, tickZombieRigs } from "./views/ZombieView";
import { KNOCK_DIST } from "./knockVfx";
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
  fx: Container,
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
    tickTowerShooters(now);
    tickTutorialCues(now);
    setLocalHeldVisual(heldVisualId(getActiveTool().toLowerCase()));
    tickZombieRigs(now, app.ticker.deltaMS);
    const local = room.state.players.get(room.sessionId) as
      | { x: number; y: number; hp?: number; isDead?: boolean; isConnected?: boolean; aim?: number }
      | undefined;
    const view = findPlayerView(room.sessionId);
    if (local && view) {
      tickLocalPrediction(room, world, view, local, app.ticker.deltaMS, fx);
      followLocalPlayer(app, world, view.x, view.y);
      setListenerPosition(view.x, view.y);
      setZombieAnimFocus(view.x, view.y);
      const steppedOnDoor =
        !local.isDead && (local.hp ?? 1) > 0 && playerOnDoor(room, { x: view.x, y: view.y, hp: local.hp ?? 1 });
      if (steppedOnDoor && !onDoor) {
        playLocal(SFX.walkOnDoor);
      }
      onDoor = steppedOnDoor;
    } else if (local) {
      followLocalPlayer(app, world, local.x, local.y);
      setListenerPosition(local.x, local.y);
      setZombieAnimFocus(local.x, local.y);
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

function tickLocalPrediction(
  room: Room,
  world: Container,
  view: PlayerView,
  local: { x: number; y: number; hp?: number; isDead?: boolean; isConnected?: boolean; aim?: number },
  deltaMS: number,
  fx: Container,
): void {
  const aim = getPointerAim(room, world);
  if (local.isDead || local.isConnected === false || (local.hp ?? 1) <= 0) {
    syncPlayerRig(view, local.x, local.y, local.aim ?? aim);
    return;
  }
  const { moveX, moveY } = getMoveAxes();
  const dt = deltaMS / 1000;
  let x = view.x + moveX * GAME_CONFIG.PLAYER.SPEED * dt;
  let y = view.y + moveY * GAME_CONFIG.PLAYER.SPEED * dt;
  const clamped = clampToMap(x, y);
  x = clamped.x;
  y = clamped.y;
  const errX = view.serverX - x;
  const errY = view.serverY - y;
  const err = Math.hypot(errX, errY);
  if (err > KNOCK_DIST) {
    playPlayerKnockDust(view, view.serverX, view.serverY, fx);
  }
  if (err > 120) {
    x = view.serverX;
    y = view.serverY;
  } else if (err > 1) {
    const k = Math.min(1, dt * 10);
    x += errX * k;
    y += errY * k;
  }
  syncPlayerRig(view, x, y, aim);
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

