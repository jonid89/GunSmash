import { GAME_CONFIG, heldVisualId } from "@zombs/shared";
import type { Room } from "@colyseus/sdk";
import { Graphics, type Application, type Container } from "pixi.js";
import { followLocalPlayer } from "./camera";
import { paintCollisionDebug } from "./collisionDebug";
import { tickTutorialCues } from "./tutorialCues";
import { setLocalHeldVisual, tickPlayerRigs } from "./views/PlayerView";
import { tickZombieRigs } from "./views/ZombieView";
import { startBuildPreview } from "./buildPreview";
import { startMinimapLoop } from "./minimap";
import { setListenerPosition } from "../audio";
import { localPartyWave, paintCycleBar, startWaveHud } from "../ui/hud";
import { localPartyId } from "../net/party";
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
  const updatePreview = startBuildPreview(world, grid, room);
  const collisionOverlay = new Graphics();
  collisionOverlay.eventMode = "none";
  world.addChild(collisionOverlay);

  app.ticker.add(() => {
    const now = performance.now();
    tickPlayerRigs(now, app.ticker.deltaMS);
    tickTutorialCues(now);
    setLocalHeldVisual(heldVisualId(getActiveTool().toLowerCase()));
    tickZombieRigs(now, app.ticker.deltaMS);
    const local = room.state.players.get(room.sessionId) as
      | { x: number; y: number }
      | undefined;
    if (local) {
      followLocalPlayer(app, world, local.x, local.y);
      setListenerPosition(local.x, local.y);
    }
    const wave = localPartyWave(room);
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

