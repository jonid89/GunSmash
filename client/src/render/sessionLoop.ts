import { BuildingType, GAME_CONFIG, boostedMoveSpeed, clampToMap, heldVisualId, mechMoveSpeed, playerHalfLen, playerOccupiesCell, playerRadius, resolveCapsuleCapsule, separateCapsuleFromMap } from "@gunsmash/shared";
import type { Room } from "@colyseus/sdk";
import { Graphics, type Application, type Container } from "pixi.js";
import { followLocalPlayer } from "./camera";
import { paintCollisionDebug } from "./collisionDebug";
import { tickTutorialCues } from "./tutorialCues";
import { tickTowerShooters } from "./views/BuildingView";
import { findPlayerView, setLocalHeldVisual, setPlayerMatchFighting, syncPlayerRig, tickPlayerRigs, type PlayerView } from "./views/PlayerView";
import { tickTankRigs } from "./views/TankView";
import { getMoveAxes, getPointerAim } from "../input/sample";
import { setZombieAnimFocus, tickZombieRigs } from "./views/ZombieView";
import { startBuildPreview } from "./buildPreview";
import { tickConsumableViews } from "./consumableView";
import { startMinimapLoop } from "./minimap";
import { playLocal, setListenerPosition, SFX } from "../audio";
import { localPartyId } from "../net/party";
import { iterateMap, forEachMap } from "../net/schemaMaps";
import { activeToolWeaponId } from "../ui/buildHotbar";

export function startSessionLoop(
  room: Room,
  app: Application,
  world: Container,
  nightOverlay: { alpha: number },
  minimap: Graphics,
  grid: Graphics,
  fx: Container,
): void {
  nightOverlay.alpha = 0;
  const updatePreview = startBuildPreview(world, grid, room);
  const collisionOverlay = new Graphics();
  collisionOverlay.eventMode = "none";
  world.addChild(collisionOverlay);
  let onDoor = false;

  app.ticker.add(() => {
    const now = performance.now();
    setPlayerMatchFighting(
      (room.state.matchPhase ?? GAME_CONFIG.MATCH.PHASE_FIGHTING) === GAME_CONFIG.MATCH.PHASE_FIGHTING,
    );
    tickPlayerRigs(now, app.ticker.deltaMS);
    tickConsumableViews(now);
    tickTowerShooters(now);
    tickTutorialCues(now);
    setLocalHeldVisual(heldVisualId(activeToolWeaponId()));
    tickZombieRigs(now, app.ticker.deltaMS);
    tickTankRigs(now);
    const local = room.state.players.get(room.sessionId) as
      | { x: number; y: number; hp?: number; isDead?: boolean; isConnected?: boolean; aim?: number; mech?: string }
      | undefined;
    const view = findPlayerView(room.sessionId);
    if (local && view) {
      tickLocalPrediction(room, world, view, local, app.ticker.deltaMS);
      const axes = getMoveAxes();
      const fighting = (room.state.matchPhase ?? GAME_CONFIG.MATCH.PHASE_FIGHTING) === GAME_CONFIG.MATCH.PHASE_FIGHTING;
      view.thrusting =
        fighting &&
        !local.isDead &&
        local.isConnected !== false &&
        (local.hp ?? 1) > 0 &&
        (axes.moveX !== 0 || axes.moveY !== 0);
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
      tanks: iterateMap(room.state.tanks),
      revealOpponents:
        ((room.state.buffs?.get(room.sessionId) as { radarUntil?: number } | undefined)?.radarUntil ?? 0) > Date.now(),
    };
  });
}

function tickLocalPrediction(
  room: Room,
  world: Container,
  view: PlayerView,
  local: { x: number; y: number; hp?: number; isDead?: boolean; isConnected?: boolean; aim?: number; mech?: string },
  deltaMS: number,
): void {
  const aim = getPointerAim(room, world);
  const fighting = (room.state.matchPhase ?? GAME_CONFIG.MATCH.PHASE_FIGHTING) === GAME_CONFIG.MATCH.PHASE_FIGHTING;
  if (!fighting || local.isDead || local.isConnected === false || (local.hp ?? 1) <= 0) {
    syncPlayerRig(view, local.x, local.y, local.aim ?? aim);
    return;
  }
  const { moveX, moveY } = getMoveAxes();
  const dt = deltaMS / 1000;
  const buff = room.state.buffs?.get(room.sessionId) as { speedUntil?: number } | undefined;
  const speed = boostedMoveSpeed(mechMoveSpeed(local.mech), buff?.speedUntil ?? 0);
  let x = view.x + moveX * speed * dt;
  let y = view.y + moveY * speed * dt;
  const separated = separateLocalFromPlayers(room, x, y);
  x = separated.x;
  y = separated.y;
  const fromMap = separateCapsuleFromMap({ x, y, radius: playerRadius(), halfLen: playerHalfLen() });
  x = fromMap.x;
  y = fromMap.y;
  const clamped = clampToMap(x, y);
  x = clamped.x;
  y = clamped.y;
  const errX = view.serverX - x;
  const errY = view.serverY - y;
  const err = Math.hypot(errX, errY);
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

function separateLocalFromPlayers(
  room: Room,
  x: number,
  y: number,
): { x: number; y: number } {
  const radius = playerRadius();
  const halfLen = playerHalfLen();
  let nextX = x;
  let nextY = y;
  for (let pass = 0; pass < 3; pass += 1) {
    for (const [id, other] of iterateMap<{ x?: number; y?: number; hp?: number; isDead?: boolean; isConnected?: boolean }>(room.state.players)) {
      if (id === room.sessionId || other.isDead || other.isConnected === false || (other.hp ?? 1) <= 0) {
        continue;
      }
      if (typeof other.x !== "number" || typeof other.y !== "number") {
        continue;
      }
      const resolved = resolveCapsuleCapsule(
        { x: nextX, y: nextY, radius, halfLen },
        { x: other.x, y: other.y, radius, halfLen },
      );
      nextX = resolved.x;
      nextY = resolved.y;
    }
    for (const [, tank] of iterateMap<{ x?: number; y?: number; hp?: number }>(room.state.tanks)) {
      if ((tank.hp ?? 1) <= 0 || typeof tank.x !== "number" || typeof tank.y !== "number") {
        continue;
      }
      const resolved = resolveCapsuleCapsule(
        { x: nextX, y: nextY, radius, halfLen },
        { x: tank.x, y: tank.y, radius: GAME_CONFIG.TANKS.RADIUS, halfLen: 0 },
      );
      nextX = resolved.x;
      nextY = resolved.y;
    }
  }
  return { x: nextX, y: nextY };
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

