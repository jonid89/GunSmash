import type { Graphics } from "pixi.js";
import { startInputDispatch } from "./input/sample";
import { connectGameRoom, getStateCallbacks } from "./net/colyseus";
import { createPixiApp } from "./render/app";
import { fitWorldToView } from "./render/camera";
import { createWorldLayers } from "./render/layers";
import { createPlayerView } from "./render/views/PlayerView";
import { setStatus } from "./ui/hud";

async function boot(): Promise<void> {
  const app = await createPixiApp();
  const { world, actors } = createWorldLayers();
  app.stage.addChild(world);
  fitWorldToView(app, world);
  app.renderer.on("resize", () => fitWorldToView(app, world));

  setStatus("Connecting…");
  const room = await connectGameRoom();
  setStatus(`Connected · session ${room.sessionId}`);

  const views = new Map<string, Graphics>();
  const callbacks = getStateCallbacks(room);
  const players = callbacks(room.state).players;
  if (!players) {
    throw new Error("GameState.players is missing");
  }

  players.onAdd((player, sessionId) => {
    const view = createPlayerView(sessionId);
    view.position.set(player.x, player.y);
    actors.addChild(view);
    views.set(sessionId, view);

    callbacks(player).onChange(() => {
      view.position.set(player.x, player.y);
    });
  });

  players.onRemove((_player, sessionId) => {
    const view = views.get(sessionId);
    if (!view) {
      return;
    }
    view.destroy();
    views.delete(sessionId);
  });

  startInputDispatch(room);
}

boot().catch((error: unknown) => {
  console.error(error);
  setStatus(
    error instanceof Error ? `Failed: ${error.message}` : "Failed to start",
  );
});
