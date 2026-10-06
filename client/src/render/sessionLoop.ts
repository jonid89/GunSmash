import { GAME_CONFIG, isWeaponType, weaponVisualId } from "@zombs/shared";
import type { Room } from "@colyseus/sdk";
import { Graphics, type Application, type Container } from "pixi.js";
import { followLocalPlayer } from "./camera";
import { paintCollisionDebug } from "./collisionDebug";
import { setLocalHeldVisual, tickPlayerRigs } from "./views/PlayerView";
import { tickZombieRigs } from "./views/ZombieView";
import { startBuildPreview } from "./buildPreview";
import { startMinimapLoop } from "./minimap";
import { paintCycleBar, startWaveHud } from "../ui/hud";
import { iterateMap } from "../net/schemaMaps";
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
  const updatePreview = startBuildPreview(world, grid);
  const collisionOverlay = new Graphics();
  collisionOverlay.eventMode = "none";
  world.addChild(collisionOverlay);

  app.ticker.add(() => {
    const now = performance.now();
    tickPlayerRigs(now, app.ticker.deltaMS);
    setLocalHeldVisual(heldVisualId());
    tickZombieRigs(now, app.ticker.deltaMS);
    const local = room.state.players.get(room.sessionId) as
      | { x: number; y: number }
      | undefined;
    if (local) {
      followLocalPlayer(app, world, local.x, local.y);
    }
    paintCycleBar(room.state.wavePhase ?? 0, room.state.phaseEndTime ?? Date.now());
    updatePreview();
    paintCollisionDebug(collisionOverlay, room);
  });
  startMinimapLoop(minimap, () => ({
    localId: room.sessionId,
    players: iterateMap(room.state.players),
    buildings: iterateMap(room.state.buildings),
  }));
}

function heldVisualId(): string {
  const tool = getActiveTool().toLowerCase();
  if (tool === "potion") {
    return GAME_CONFIG.ITEMS.potion.visualId;
  }
  if (isWeaponType(tool)) {
    return weaponVisualId(tool);
  }
  return GAME_CONFIG.WEAPONS.pickaxe.visualId;
}
