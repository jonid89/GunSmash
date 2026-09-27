import { GAME_CONFIG } from "@zombs/shared";
import type { Room } from "@colyseus/sdk";
import type { Application, Container, Graphics } from "pixi.js";
import { followLocalPlayer } from "./camera";
import { tickPlayerRigs } from "./views/PlayerView";
import { startBuildPreview } from "./buildPreview";
import { startMinimapLoop } from "./minimap";
import { paintCycleBar, startWaveHud } from "../ui/hud";
import { iterateMap } from "../net/schemaMaps";

export function startSessionLoop(
  room: Room,
  app: Application,
  world: Container,
  nightOverlay: { alpha: number },
  minimap: Graphics,
): void {
  startWaveHud(room, (wavePhase) => {
    nightOverlay.alpha = wavePhase === GAME_CONFIG.WAVES.PHASE_NIGHT ? 0.4 : 0;
  });
  const updatePreview = startBuildPreview(world);

  app.ticker.add(() => {
    tickPlayerRigs(performance.now(), app.ticker.deltaMS);
    const local = room.state.players.get(room.sessionId) as
      | { x: number; y: number }
      | undefined;
    if (local) {
      followLocalPlayer(app, world, local.x, local.y);
    }
    paintCycleBar(room.state.wavePhase ?? 0, room.state.phaseEndTime ?? Date.now());
    updatePreview();
  });
  startMinimapLoop(minimap, () => ({
    localId: room.sessionId,
    players: iterateMap(room.state.players),
    buildings: iterateMap(room.state.buildings),
  }));
}
