import "./styles/main.css";
import { applyPaletteToDocument } from "./render/palette";
import { loadAtlas, drawAtlasFrame } from "./render/visualRegistry";
import { DEFAULT_SKIN_COLOR, skinTint } from "@zombs/shared";
import { colyseusHost, colyseusUrl, connectGameRoom, waitForInitialState } from "./net/colyseus";
import { bindWorld } from "./net/bindWorld";
import { bindRoomMessages } from "./net/roomMessages";
import { createPixiApp } from "./render/app";
import { createWorldLayers } from "./render/layers";
import { createMinimap, layoutMinimap } from "./render/minimap";
import { createNightOverlay, resizeNightOverlay } from "./render/nightOverlay";
import { startSessionLoop } from "./render/sessionLoop";
import { setStatus } from "./ui/hud";
import { startControlsHint, startSpawnBanner } from "./ui/tips";
import { addErrorLog, addLog, startEventLog } from "./ui/eventLog";
import { startSessionUi } from "./ui/session";
import { startAudio } from "./audio";
import { startAudioControls } from "./ui/audioControls";

applyPaletteToDocument();

async function boot(): Promise<void> {
  startEventLog();
  startControlsHint();
  const app = await createPixiApp();
  await loadAtlas();
  const portrait = document.getElementById("hp-portrait");
  if (portrait instanceof HTMLCanvasElement) {
    drawAtlasFrame(portrait, "hero_head.png", 36, skinTint(DEFAULT_SKIN_COLOR));
  }
  const { world, ui, decorations, entities, fx, grid } = createWorldLayers();
  const nightOverlay = createNightOverlay(app.renderer.width, app.renderer.height);
  const minimap = createMinimap(ui);
  layoutMinimap(minimap, app.renderer.width, app.renderer.height);
  app.stage.addChild(world);
  app.stage.addChild(nightOverlay);
  app.stage.addChild(ui);
  app.renderer.on("resize", () => {
    resizeNightOverlay(nightOverlay, app.renderer.width, app.renderer.height);
    layoutMinimap(minimap, app.renderer.width, app.renderer.height);
  });

  setStatus(`Connecting · ${colyseusHost()}`);
  addLog(`server, ${colyseusUrl()}`);
  startAudio();
  startAudioControls();
  const room = await connectGameRoom();
  await waitForInitialState(room);
  setStatus(`Connected · ${colyseusHost()} · session ${room.sessionId}`);
  startSpawnBanner();

  bindWorld(room, { entities, decorations, fx });
  startSessionUi(room, app, world);
  bindRoomMessages(room, fx, ui, () => ({
    width: app.renderer.width,
    height: app.renderer.height,
  }));
  startSessionLoop(room, app, world, nightOverlay, minimap, grid);
}

boot().catch((error: unknown) => {
  console.error(error);
  const message = error instanceof Error ? error.message : "Failed to start";
  addErrorLog(error instanceof Error ? error.stack ?? error.message : String(error));
  setStatus(`Failed: ${message}`);
});
