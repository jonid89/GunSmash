import "./styles/main.css";
import { applyPaletteToDocument } from "./render/palette";
import { loadAtlas, drawAtlasFrame } from "./render/visualRegistry";
import { DEFAULT_SKIN_COLOR, skinTint } from "@zombs/shared";
import {
  clearPartyFromUrl,
  colyseusHost,
  colyseusUrl,
  connectGameRoom,
  inviteLinkForRoom,
  partyRoomIdFromUrl,
  rawPartyParam,
  setPartyInUrl,
  waitForInitialState,
} from "./net/colyseus";
import { bindWorld } from "./net/bindWorld";
import { bindRoomMessages } from "./net/roomMessages";
import { createPixiApp } from "./render/app";
import { createWorldLayers } from "./render/layers";
import { createMinimap, layoutMinimap } from "./render/minimap";
import { createNightOverlay, resizeNightOverlay } from "./render/nightOverlay";
import { startSessionLoop } from "./render/sessionLoop";
import { setStatus } from "./ui/hud";
import { startControlsHint, startSpawnBanner } from "./ui/tips";
import { addLog, startEventLog } from "./ui/eventLog";
import { startSessionUi } from "./ui/session";
import { startAudio } from "./audio";
import { startAudioControls } from "./ui/audioControls";
import { startMenu, type PlayMode } from "./ui/startMenu";

applyPaletteToDocument();
startEventLog();
startMenu(bootSession);

async function bootSession(playerName: string, mode: PlayMode): Promise<void> {
  const rawParty = rawPartyParam();
  const partyId = mode === "party" ? partyRoomIdFromUrl() : undefined;
  addLog(`server, ${colyseusUrl()}`);
  addLog(`play, mode: ${mode}, name: ${playerName.trim() || "(blank)"}, partyParam: ${rawParty ?? "none"}`);
  if (mode === "party" && !partyId) {
    addLog(`play, party param ignored, raw: ${rawParty ?? ""}`);
  }
  const room = await connectGameRoom(playerName, partyId);
  await waitForInitialState(room);
  if (mode === "party") {
    setPartyInUrl(room.roomId);
  } else {
    clearPartyFromUrl();
  }
  const players = room.state.players as { size?: number } | undefined;
  addLog(`connect, ready, room: ${room.roomId}, players: ${players?.size ?? "?"}`);
  addLog(`invite, link: ${inviteLinkForRoom(room.roomId)}`);
  addLog(`page, ${window.location.href}`);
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

  setStatus(`Connected · ${colyseusHost()} · session ${room.sessionId}`);
  startAudio();
  startAudioControls();
  startSpawnBanner();

  bindWorld(room, { entities, decorations, fx });
  startSessionUi(room, app, world);
  bindRoomMessages(room, fx, ui, () => ({
    width: app.renderer.width,
    height: app.renderer.height,
  }));
  startSessionLoop(room, app, world, nightOverlay, minimap, grid);
}
