import { type Sprite } from "pixi.js";
import { BuildingType, GAME_CONFIG, MESSAGE } from "@zombs/shared";
import { loadAtlas } from "./render/visualRegistry";
import { startInputDispatch } from "./input/sample";
import { connectGameRoom, getStateCallbacks, waitForInitialState } from "./net/colyseus";
import { createPixiApp } from "./render/app";
import { followLocalPlayer } from "./render/camera";
import { listenForBaseDestroyed } from "./render/baseDestroyed";
import { createWorldLayers } from "./render/layers";
import { createMinimap, layoutMinimap, redrawMinimap } from "./render/minimap";
import { createNightOverlay, resizeNightOverlay } from "./render/nightOverlay";
import { createPlayerView, setPlayerHealthBar, type PlayerView } from "./render/views/PlayerView";
import { createZombieView, setZombieAppearance, setZombieRotation } from "./render/views/ZombieView";
import { createBuildingView, setBuildingAppearance, setBuildingHealthBar, type BuildingView } from "./render/views/BuildingView";
import { createResourceView } from "./render/views/ResourceView";
import { listenForShots } from "./render/shotVfx";
import { setInventory, setKills, setLocalHp, setStatus, setWaveHud, setZombieCounts, countZombies } from "./ui/hud";
import { setSwordUnlocked, startBuildHotbar } from "./ui/buildHotbar";
import { startDebugOverlay } from "./ui/debug";
import { startCheatPanel } from "./ui/cheatPanel";
import { startAudioControls } from "./ui/audioControls";
import { startLibrary } from "./ui/library";
import { startShop } from "./ui/shop";
import { addLog, startEventLog } from "./ui/eventLog";
import {
  playBuild,
  playBuildingDestroyed,
  playDamage,
  playPlayerDead,
  playSell,
  playUpgrade,
  startAudio,
} from "./audio";

async function boot(): Promise<void> {
  const app = await createPixiApp();
  await loadAtlas();
  const { world, ui, resources: resourceLayer, buildings: buildingLayer, actors, fx } =
    createWorldLayers();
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

  setStatus("Connecting…");
  startAudio();
  startAudioControls();
  startEventLog();
  const room = await connectGameRoom();
  await waitForInitialState(room);
  setStatus(`Connected · session ${room.sessionId}`);

  const playerViews = new Map<string, PlayerView>();
  const zombieViews = new Map<string, Sprite>();
  const resourceViews = new Map<string, Sprite>();
  const buildingViews = new Map<string, BuildingView>();
  const callbacks = getStateCallbacks(room);
  const players = callbacks(room.state).players;
  const zombies = callbacks(room.state).zombies;
  const resources = callbacks(room.state).resources;
  const buildings = callbacks(room.state).buildings;
  if (!players || !zombies || !resources || !buildings) {
    throw new Error("GameState maps are missing");
  }

  const refreshZombieCounts = (): void => {
    const list: { type?: number }[] = [];
    forEachMap(room.state.zombies, (zombie: { type?: number }) => {
      list.push(zombie);
    });
    setZombieCounts(countZombies(list));
  };

  const addPlayer = (player: PlayerLike, sessionId: string): void => {
    if (playerViews.has(sessionId)) {
      return;
    }
    const view = createPlayerView(sessionId);
    view.root.position.set(player.x, player.y);
    view.body.rotation = player.aim ?? 0;
    setPlayerHealthBar(view.hpFill, player.hp ?? 0, player.maxHp ?? GAME_CONFIG.PLAYER.MAX_HP);
    let lastHp = player.hp ?? 0;
    let lastSword = Boolean(player.swordUnlocked);
    let lastArmor = Boolean(player.armorUnlocked);
    if (sessionId === room.sessionId) {
      setInventory(player.wood ?? 0, player.stone ?? 0, player.gold ?? 0);
      setKills(player.zombiesKilled ?? 0);
      setSwordUnlocked(Boolean(player.swordUnlocked));
      setLocalHp(player.hp ?? 0, player.maxHp ?? GAME_CONFIG.PLAYER.MAX_HP);
    }
    actors.addChild(view.root);
    playerViews.set(sessionId, view);
    addLog(`join, PlayerId: ${sessionId}, Local: ${sessionId === room.sessionId}`);

    callbacks(player).onChange(() => {
      view.root.position.set(player.x, player.y);
      view.body.rotation = player.aim ?? 0;
      setPlayerHealthBar(view.hpFill, player.hp ?? 0, player.maxHp ?? GAME_CONFIG.PLAYER.MAX_HP);
      const hp = player.hp ?? 0;
      if (sessionId === room.sessionId && hp < lastHp && hp > 0) {
        playDamage();
      }
      lastHp = hp;
      if (sessionId === room.sessionId) {
        setInventory(player.wood ?? 0, player.stone ?? 0, player.gold ?? 0);
        setKills(player.zombiesKilled ?? 0);
        setSwordUnlocked(Boolean(player.swordUnlocked));
        setLocalHp(hp, player.maxHp ?? GAME_CONFIG.PLAYER.MAX_HP);
        if (!lastSword && player.swordUnlocked) {
          addLog(`shop_buy, Item: sword, PlayerId: ${sessionId}`);
        }
        if (!lastArmor && player.armorUnlocked) {
          addLog(`shop_buy, Item: armor, PlayerId: ${sessionId}`);
        }
        lastSword = Boolean(player.swordUnlocked);
        lastArmor = Boolean(player.armorUnlocked);
      }
    });
  };

  players.onAdd(addPlayer);
  players.onRemove((_player, sessionId) => {
    const view = playerViews.get(sessionId);
    if (!view) {
      return;
    }
    view.root.destroy();
    playerViews.delete(sessionId);
  });

  const addZombie = (zombie: PosLike & { type?: number }, id: string): void => {
    if (zombieViews.has(id)) {
      return;
    }
    const view = createZombieView(zombie.type ?? 0);
    view.position.set(zombie.x, zombie.y);
    let lastX = zombie.x;
    let lastY = zombie.y;
    actors.addChild(view);
    zombieViews.set(id, view);
    refreshZombieCounts();

    callbacks(zombie).onChange(() => {
      setZombieAppearance(view, zombie.type ?? 0);
      setZombieRotation(view, lastX, lastY, zombie.x, zombie.y);
      lastX = zombie.x;
      lastY = zombie.y;
      view.position.set(zombie.x, zombie.y);
      refreshZombieCounts();
    });
  };

  zombies.onAdd(addZombie);
  zombies.onRemove((_zombie, id) => {
    const view = zombieViews.get(id);
    if (!view) {
      return;
    }
    view.destroy();
    zombieViews.delete(id);
    refreshZombieCounts();
  });

  const addResource = (node: { type: string; x: number; y: number }, id: string): void => {
    if (resourceViews.has(id)) {
      return;
    }
    const view = createResourceView(node.type);
    view.position.set(node.x, node.y);
    resourceLayer.addChild(view);
    resourceViews.set(id, view);
  };

  resources.onAdd(addResource);
  resources.onRemove((_node, id) => {
    const view = resourceViews.get(id);
    if (!view) {
      return;
    }
    view.destroy();
    resourceViews.delete(id);
  });

  let buildingsReady = false;
  const addBuilding = (
    building: { type: string; x: number; y: number; hp?: number; level?: number; ownerId?: string },
    id: string,
  ): void => {
    if (buildingViews.has(id)) {
      return;
    }
    const level = building.level ?? 1;
    const view = createBuildingView(building.type, building.hp ?? 0, level);
    view.root.position.set(building.x, building.y);
    buildingLayer.addChild(view.root);
    buildingViews.set(id, view);
    view.lastHp = building.hp ?? 0;
    view.lastLevel = level;
    if (buildingsReady) {
      playBuild();
      if (building.type === BuildingType.STASH) {
        addLog(
          `stash_place, PlayerId: ${building.ownerId ?? ""}, Local: ${building.ownerId === room.sessionId}`,
        );
      }
    }

    callbacks(building).onChange(() => {
      const nextLevel = building.level ?? 1;
      view.root.position.set(building.x, building.y);
      setBuildingAppearance(view.body, building.type, nextLevel);
      setBuildingHealthBar(
        view.hpFill,
        building.type,
        building.hp ?? 0,
        view.barY,
        nextLevel,
      );
      if (buildingsReady && nextLevel > view.lastLevel) {
        playUpgrade();
      }
      view.lastHp = building.hp ?? 0;
      view.lastLevel = nextLevel;
    });
  };

  buildings.onAdd(addBuilding);
  buildings.onRemove((building: { type?: string; ownerId?: string }, id) => {
    if (buildingsReady && building.type === BuildingType.STASH) {
      addLog(
        `stash_destroy, PlayerId: ${building.ownerId ?? ""}, Local: ${building.ownerId === room.sessionId}`,
      );
    }
    const view = buildingViews.get(id);
    if (!view) {
      return;
    }
    view.root.destroy();
    buildingViews.delete(id);
  });

  forEachMap(room.state.players, addPlayer);
  forEachMap(room.state.zombies, addZombie);
  forEachMap(room.state.resources, addResource);
  forEachMap(room.state.buildings, addBuilding);
  refreshZombieCounts();
  buildingsReady = true;
  startLibrary(room);
  startShop(room);

  const syncWaveUi = (): void => {
    const waveIndex = room.state.waveIndex ?? 1;
    const wavePhase = room.state.wavePhase ?? 0;
    const remaining = room.state.phaseTimeRemaining ?? 0;
    setWaveHud(waveIndex, wavePhase, remaining);
    nightOverlay.alpha = wavePhase === GAME_CONFIG.WAVES.PHASE_NIGHT ? 0.4 : 0;
  };
  callbacks(room.state).onChange(syncWaveUi);
  room.onStateChange(syncWaveUi);
  syncWaveUi();

  startInputDispatch(room, world);
  startBuildHotbar();
  startCheatPanel(room);
  startDebugOverlay(room, app.ticker, () => {
    const local = room.state.players.get(room.sessionId) as
      | { x: number; y: number }
      | undefined;
    return local ? { x: local.x, y: local.y } : undefined;
  });
  listenForShots(room, fx);
  room.onMessage(MESSAGE.BUILDING_REMOVED, (payload: { reason?: string }) => {
    if (payload?.reason === "sold") {
      playSell();
      return;
    }
    if (payload?.reason === "destroyed") {
      playBuildingDestroyed();
    }
  });
  room.onMessage(MESSAGE.PLAYER_DEAD, (payload: { sessionId?: string }) => {
    const sessionId = payload?.sessionId;
    if (!sessionId) {
      return;
    }
    if (sessionId === room.sessionId) {
      playPlayerDead();
    }
    const player = room.state.players.get(sessionId) as PlayerLike | undefined;
    addLog(
      `death, PlayerId: ${sessionId}, Local: ${sessionId === room.sessionId}, ${formatDeathStats(player)}`,
    );
  });
  listenForBaseDestroyed(room, ui, () => ({
    width: app.renderer.width,
    height: app.renderer.height,
  }));

  app.ticker.add(() => {
    const local = room.state.players.get(room.sessionId) as
      | { x: number; y: number }
      | undefined;
    if (local) {
      followLocalPlayer(app, world, local.x, local.y);
    }
    redrawMinimap(
      minimap,
      room.sessionId,
      iterateMap(room.state.players),
      iterateMap(room.state.buildings),
    );
  });
}

boot().catch((error: unknown) => {
  console.error(error);
  setStatus(
    error instanceof Error ? `Failed: ${error.message}` : "Failed to start",
  );
});

type PosLike = { x: number; y: number; onChange?: unknown };
type PlayerLike = PosLike & {
  aim?: number;
  hp?: number;
  maxHp?: number;
  wood?: number;
  stone?: number;
  gold?: number;
  zombiesKilled?: number;
  swordUnlocked?: boolean;
  armorUnlocked?: boolean;
};

function formatDeathStats(player: PlayerLike | undefined): string {
  const wood = player?.wood ?? 0;
  const stone = player?.stone ?? 0;
  const gold = player?.gold ?? 0;
  const kills = player?.zombiesKilled ?? 0;
  const maxHp = player?.maxHp ?? 0;
  const sword = Boolean(player?.swordUnlocked);
  const armor = Boolean(player?.armorUnlocked);
  return `Wood: ${wood}, Stone: ${stone}, Gold: ${gold}, Kills: ${kills}, MaxHp: ${maxHp}, Sword: ${sword}, Armor: ${armor}`;
}

function forEachMap<T>(
  map: { forEach: (fn: (value: T, key: string) => void) => void } | undefined,
  fn: (value: T, key: string) => void,
): void {
  map?.forEach((value, key) => {
    fn(value, key);
  });
}

function iterateMap<T>(
  map: { forEach: (fn: (value: T, key: string) => void) => void } | undefined,
): [string, T][] {
  const entries: [string, T][] = [];
  map?.forEach((value, key) => {
    entries.push([key, value]);
  });
  return entries;
}
