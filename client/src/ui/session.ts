import type { Room } from "@colyseus/sdk";
import type { Application, Container } from "pixi.js";
import { startInputDispatch } from "../input/sample";
import { startBuildHotbar } from "./buildHotbar";
import { startCheatPanel } from "./cheatPanel";
import { startDebugOverlay } from "./debug";
import { startLibrary } from "./library";
import { startAuth } from "./auth";
import { startLooks } from "./looks";
import { startQuests } from "./quests";
import { startShop } from "./shop";
import { startBuildingContext } from "./buildingContext";
import { startEmojiChat } from "./emojiChat";
import { startOnboarding } from "./tutorial";
import { startInviteButton } from "./invite";
import { startRankings } from "./rankings";
import { startTeamHud } from "./teamHud";

export function startSessionUi(
  room: Room,
  app: Application,
  world: Container,
  fx: Container,
): void {
  startInviteButton(room);
  startRankings(room);
  startTeamHud(room);
  startAuth(room);
  startLooks(room);
  startLibrary(room);
  startShop(room);
  startQuests(room);
  startInputDispatch(room, world, fx);
  startBuildingContext(room, world);
  startEmojiChat(room);
  startOnboarding(room);
  startBuildHotbar(room);
  startCheatPanel(room);
  startDebugOverlay(room, app.ticker, () => {
    const local = room.state.players.get(room.sessionId) as
      | { x: number; y: number }
      | undefined;
    return local ? { x: local.x, y: local.y } : undefined;
  });
}
