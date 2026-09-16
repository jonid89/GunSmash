import type { Graphics } from "pixi.js";
import { startInputDispatch } from "./input/sample";
import { connectGameRoom, getStateCallbacks } from "./net/colyseus";
import { createPixiApp } from "./render/app";
import { fitWorldToView } from "./render/camera";
import { createWorldLayers } from "./render/layers";
import { createPlayerView, setPlayerHealthBar, type PlayerView } from "./render/views/PlayerView";
import { createZombieView } from "./render/views/ZombieView";
import { createBuildingView, setBuildingHealthBar, type BuildingView } from "./render/views/BuildingView";
import { createResourceView } from "./render/views/ResourceView";
import { listenForShots } from "./render/shotVfx";
import { setInventory, setStatus } from "./ui/hud";

async function boot(): Promise<void> {
  const app = await createPixiApp();
  const { world, resources: resourceLayer, buildings: buildingLayer, actors, fx } =
    createWorldLayers();
  app.stage.addChild(world);
  fitWorldToView(app, world);
  app.renderer.on("resize", () => fitWorldToView(app, world));

  setStatus("Connecting…");
  const room = await connectGameRoom();
  setStatus(`Connected · session ${room.sessionId}`);

  const playerViews = new Map<string, PlayerView>();
  const zombieViews = new Map<string, Graphics>();
  const resourceViews = new Map<string, Graphics>();
  const buildingViews = new Map<string, BuildingView>();
  const callbacks = getStateCallbacks(room);
  const players = callbacks(room.state).players;
  const zombies = callbacks(room.state).zombies;
  const resources = callbacks(room.state).resources;
  const buildings = callbacks(room.state).buildings;
  if (!players || !zombies || !resources || !buildings) {
    throw new Error("GameState maps are missing");
  }

  players.onAdd((player, sessionId) => {
    const view = createPlayerView(sessionId);
    view.root.position.set(player.x, player.y);
    view.body.rotation = player.aim ?? 0;
    setPlayerHealthBar(view.hpFill, player.hp ?? 0);
    if (sessionId === room.sessionId) {
      setInventory(player.wood ?? 0, player.stone ?? 0);
    }
    actors.addChild(view.root);
    playerViews.set(sessionId, view);

    callbacks(player).onChange(() => {
      view.root.position.set(player.x, player.y);
      view.body.rotation = player.aim ?? 0;
      setPlayerHealthBar(view.hpFill, player.hp ?? 0);
      if (sessionId === room.sessionId) {
        setInventory(player.wood ?? 0, player.stone ?? 0);
      }
    });
  });

  players.onRemove((_player, sessionId) => {
    const view = playerViews.get(sessionId);
    if (!view) {
      return;
    }
    view.root.destroy();
    playerViews.delete(sessionId);
  });

  zombies.onAdd((zombie, id) => {
    const view = createZombieView();
    view.position.set(zombie.x, zombie.y);
    actors.addChild(view);
    zombieViews.set(id, view);

    callbacks(zombie).onChange(() => {
      view.position.set(zombie.x, zombie.y);
    });
  });

  zombies.onRemove((_zombie, id) => {
    const view = zombieViews.get(id);
    if (!view) {
      return;
    }
    view.destroy();
    zombieViews.delete(id);
  });

  resources.onAdd((node, id) => {
    const view = createResourceView(node.type);
    view.position.set(node.x, node.y);
    resourceLayer.addChild(view);
    resourceViews.set(id, view);
  });

  resources.onRemove((_node, id) => {
    const view = resourceViews.get(id);
    if (!view) {
      return;
    }
    view.destroy();
    resourceViews.delete(id);
  });

  buildings.onAdd((building, id) => {
    const view = createBuildingView(building.type, building.hp ?? 0);
    view.root.position.set(building.x, building.y);
    buildingLayer.addChild(view.root);
    buildingViews.set(id, view);

    callbacks(building).onChange(() => {
      view.root.position.set(building.x, building.y);
      setBuildingHealthBar(view.hpFill, building.type, building.hp ?? 0, view.barY);
    });
  });

  buildings.onRemove((_building, id) => {
    const view = buildingViews.get(id);
    if (!view) {
      return;
    }
    view.root.destroy();
    buildingViews.delete(id);
  });

  startInputDispatch(room, world);
  listenForShots(room, fx);
}

boot().catch((error: unknown) => {
  console.error(error);
  setStatus(
    error instanceof Error ? `Failed: ${error.message}` : "Failed to start",
  );
});
