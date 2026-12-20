import "./styles/main.css";
import { applyPaletteToDocument } from "./render/palette";
import { startUiScale } from "./ui/scale";
import { loadAtlas, loadMechTop, drawPilotPortrait } from "./render/visualRegistry";
import { DEFAULT_MECH } from "@gunsmash/shared";
import {
  clearInviteFromUrl,
  colyseusHost,
  colyseusRegions,
  connectGameRoom,
  inviteFromUrl,
  inviteLinkForRoom,
  rawPartyParam,
  rawRoomParam,
  setInviteInUrl,
  tryReconnect,
  waitForInitialState,
} from "./net/colyseus";
import type { PlayerLike } from "./net/schemaMaps";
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
import { startMobileControls } from "./ui/mobileControls";
import { hideStartMenu, setStartMenuReconnecting, startMenu, type PlayMode } from "./ui/startMenu";
import { startMenuBackdrop } from "./ui/startBackdrop";
import { loadClerk } from "./auth/clerk";
import type { Room } from "@colyseus/sdk";

applyPaletteToDocument();
startUiScale();
startEventLog();
startAudio();
startAudioControls();
startMobileControls();
void loadClerk();
startMenuBackdrop();
startMenu(bootSession, resumeSession);

async function resumeSession(): Promise<void> {
  addLog(`server, ${colyseusRegions().map((region) => `${region.id} ${region.url}`).join(" | ")}`);
  await loadClerk();
  const room = await tryReconnect();
  if (!room) {
    setStartMenuReconnecting(false);
    return;
  }
  hideStartMenu();
  await enterWorld(room, true);
}

async function bootSession(playerName: string, mode: PlayMode, mech: string): Promise<void> {
  const invite = mode === "party" ? inviteFromUrl() : undefined;
  addLog(`server, ${colyseusRegions().map((region) => `${region.id} ${region.url}`).join(" | ")}`);
  addLog(
    `play, mode: ${mode}, name: ${playerName.trim() || "(blank)"}, mech: ${mech}, roomParam: ${rawRoomParam() ?? "none"}, partyParam: ${rawPartyParam() ?? "none"}`,
  );
  if (mode === "party" && !invite) {
    addLog(`play, invite ignored, room: ${rawRoomParam() ?? ""}, party: ${rawPartyParam() ?? ""}`);
  }
  const joined = await connectGameRoom(playerName, invite, mech);
  await enterWorld(joined.room, joined.resumed);
}

async function enterWorld(room: Room, resumed: boolean): Promise<void> {
  await waitForInitialState(room);
  const partyId = localPartyId(room);
  const cameFromInvite = Boolean(inviteFromUrl());
  if (resumed || !cameFromInvite || !partyId) {
    clearInviteFromUrl();
  } else {
    setInviteInUrl(room.roomId, partyId);
  }
  const players = room.state.players as { size?: number } | undefined;
  addLog(
    `connect, ready, room: ${room.roomId}, party: ${partyId ?? "none"}, players: ${players?.size ?? "?"}`,
  );
  if (partyId) {
    addLog(`invite, link: ${inviteLinkForRoom(room.roomId, partyId)}`);
  }
  addLog(`page, ${window.location.href}`);
  startControlsHint();
  const app = await createPixiApp();
  await loadAtlas();
  await loadMechTop();
  const portrait = document.getElementById("hp-portrait");
  if (portrait instanceof HTMLCanvasElement) {
    drawPilotPortrait(portrait, 36, DEFAULT_MECH);
  }
  const { world, ui, stars, earth, obstacles, decorations, entities, fx, grid } = createWorldLayers();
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
  if (!resumed) {
    startSpawnBanner();
  }

  bindWorld(room, { entities, decorations, fx, stars, earth, obstacles });
  startSessionUi(room, app, world, fx);
  bindRoomMessages(room, fx, ui, () => ({
    width: app.renderer.width,
    height: app.renderer.height,
  }));
  startSessionLoop(room, app, world, nightOverlay, minimap, grid, fx);
}

function localPartyId(room: Room): string | undefined {
  const local = room.state.players?.get(room.sessionId) as PlayerLike | undefined;
  const partyId = local?.partyId?.trim() ?? "";
  return partyId.length > 0 ? partyId : undefined;
}
